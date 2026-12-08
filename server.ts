import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  BackendConfig,
  PatientAssessment,
  PatientInputPayload,
  PatientRecord,
  PatientStatus,
} from './src/types/patient.ts';
import {
  readBackendConfig,
  readInsights,
  readPatients,
  writeBackendConfig,
  writeInsights,
  writePatients,
} from './server/store.ts';
import { generateCohortInsights, generatePatientPrediction } from './server/ai.ts';

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '1mb' }));

// SSE Real-time Subscribers
type SseClient = { id: string; res: Response };
const sseClients = new Set<SseClient>();

function broadcastEvent(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try {
      client.res.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function validateAssessment(raw: unknown): PatientAssessment {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Assessment measurements are required.');
  }
  const a = raw as Record<string, unknown>;
  const num = (key: string, label: string, min: number, max: number): number => {
    const val = Number(a[key]);
    if (!Number.isFinite(val) || val < min || val > max) {
      throw new Error(`${label} must be a valid number between ${min} and ${max}.`);
    }
    return Math.round(val * 10) / 10;
  };

  return {
    age: Math.round(num('age', 'Age', 0, 120)),
    systolicBp: Math.round(num('systolicBp', 'Systolic Blood Pressure', 50, 280)),
    diastolicBp: Math.round(num('diastolicBp', 'Diastolic Blood Pressure', 30, 180)),
    heartRate: Math.round(num('heartRate', 'Heart Rate', 25, 240)),
    bloodGlucose: num('bloodGlucose', 'Blood Glucose', 20, 800),
    cholesterol: num('cholesterol', 'Total Cholesterol', 60, 600),
    bmi: num('bmi', 'BMI', 10, 80),
    oxygenSaturation: num('oxygenSaturation', 'Oxygen Saturation (SpO2)', 40, 100),
  };
}

function generateMrn(existing: PatientRecord[]): string {
  const year = new Date().getFullYear();
  let seq = existing.length + 1;
  let candidate = `MRN-${year}-${String(seq).padStart(4, '0')}`;
  const existingSet = new Set(existing.map((p) => p.mrn));
  while (existingSet.has(candidate)) {
    seq += 1;
    candidate = `MRN-${year}-${String(seq).padStart(4, '0')}`;
  }
  return candidate;
}

function statusFromRisk(riskLevel: string): PatientStatus {
  if (riskLevel === 'Critical' || riskLevel === 'High') return 'Follow-Up Required';
  if (riskLevel === 'Moderate') return 'Active Monitoring';
  return 'Stable';
}

async function proxyToFastApi(
  fastapiUrl: string,
  endpoint: string,
  init?: RequestInit
): Promise<globalThis.Response> {
  const base = fastapiUrl.replace(/\/+$/, '');
  const url = `${base}${endpoint}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  return response;
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// SSE endpoint for real-time patient status & cohort updates
app.get('/api/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const client: SseClient = { id: crypto.randomUUID(), res };
  sseClients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ connectedAt: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
});

// Backend connection config (Integrated vs External FastAPI)
app.get('/api/config/backend', async (_req: Request, res: Response) => {
  const config = readBackendConfig();
  let fastapiReachable = false;
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const check = await proxyToFastApi(config.fastapiUrl, '/health', {
        signal: AbortSignal.timeout(2500),
      });
      fastapiReachable = check.ok;
    } catch {
      fastapiReachable = false;
    }
  }
  res.json({ ...config, fastapiReachable });
});

app.post('/api/config/backend', async (req: Request, res: Response) => {
  const { mode, fastapiUrl } = req.body as Partial<BackendConfig>;
  const cleanedUrl = typeof fastapiUrl === 'string' ? fastapiUrl.trim().replace(/\/+$/, '') : '';
  if (mode === 'fastapi' && !cleanedUrl) {
    res.status(400).json({ error: 'FastAPI Base URL is required when FastAPI mode is selected.' });
    return;
  }

  let fastapiReachable = false;
  if (mode === 'fastapi' && cleanedUrl) {
    try {
      const parsed = new URL(cleanedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'FastAPI URL must begin with http:// or https://' });
        return;
      }
      const check = await proxyToFastApi(cleanedUrl, '/health', {
        signal: AbortSignal.timeout(3000),
      }).catch(() => proxyToFastApi(cleanedUrl, '/patients', { signal: AbortSignal.timeout(3000) }));
      fastapiReachable = check.ok;
    } catch (err) {
      res.status(502).json({
        error: `Unable to reach FastAPI backend at ${cleanedUrl}: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
      return;
    }
  }

  const nextConfig: BackendConfig = {
    mode: mode === 'fastapi' ? 'fastapi' : 'integrated',
    fastapiUrl: cleanedUrl,
  };
  writeBackendConfig(nextConfig);
  broadcastEvent('config_updated', { ...nextConfig, fastapiReachable });
  res.json({ ...nextConfig, fastapiReachable });
});

// List patients
app.get('/api/patients', async (_req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(config.fastapiUrl, '/patients');
      const data = await upstream.json();
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  const patients = readPatients().sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  res.json(patients);
});

// Get single patient
app.get('/api/patients/:id', async (req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(config.fastapiUrl, `/patients/${encodeURIComponent(req.params.id)}`);
      const data = await upstream.json();
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  const patients = readPatients();
  const found = patients.find((p) => p.id === req.params.id);
  if (!found) {
    res.status(404).json({ error: 'Patient record not found.' });
    return;
  }
  res.json(found);
});

// Create patient (and optionally auto-run AI prediction)
app.post('/api/patients', async (req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(config.fastapiUrl, '/patients', {
        method: 'POST',
        body: JSON.stringify(req.body),
      });
      const data = await upstream.json();
      if (upstream.ok) {
        broadcastEvent('patient_created', data);
      }
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  try {
    const body = req.body as Partial<PatientInputPayload> & { runPrediction?: boolean };
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    if (!fullName) {
      res.status(400).json({ error: 'Patient full name is required.' });
      return;
    }

    const gender = body.gender === 'Male' || body.gender === 'Other' ? body.gender : 'Female';
    const assessment = validateAssessment(body.assessment);
    const patients = readPatients();
    const now = new Date().toISOString();

    const newPatient: PatientRecord = {
      id: crypto.randomUUID(),
      mrn: body.mrn?.trim() || generateMrn(patients),
      fullName,
      gender,
      status: body.runPrediction ? 'Analyzing' : body.status || 'Pending Assessment',
      clinicalNotes: typeof body.clinicalNotes === 'string' ? body.clinicalNotes.trim() : '',
      assessment,
      prediction: null,
      createdAt: now,
      updatedAt: now,
    };

    const nextPatients = [newPatient, ...patients];
    writePatients(nextPatients);
    broadcastEvent('patient_created', newPatient);

    if (body.runPrediction) {
      try {
        const prediction = await generatePatientPrediction(newPatient);
        const updated: PatientRecord = {
          ...newPatient,
          prediction,
          status: statusFromRisk(prediction.riskLevel),
          updatedAt: new Date().toISOString(),
        };
        const latest = readPatients().map((p) => (p.id === updated.id ? updated : p));
        writePatients(latest);
        broadcastEvent('patient_updated', updated);
        res.status(201).json(updated);
        return;
      } catch (aiErr) {
        // Revert Analyzing status to Pending Assessment and propagate AI error cleanly
        const reverted: PatientRecord = {
          ...newPatient,
          status: 'Pending Assessment',
          updatedAt: new Date().toISOString(),
        };
        const latest = readPatients().map((p) => (p.id === reverted.id ? reverted : p));
        writePatients(latest);
        broadcastEvent('patient_updated', reverted);
        res.status(201).json({
          ...reverted,
          aiError: aiErr instanceof Error ? aiErr.message : 'AI evaluation failed.',
        });
        return;
      }
    }

    res.status(201).json(newPatient);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid patient payload.',
    });
  }
});

// Update patient (assessment, demographics, notes, or real-time status)
app.put('/api/patients/:id', async (req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(
        config.fastapiUrl,
        `/patients/${encodeURIComponent(req.params.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify(req.body),
        }
      );
      const data = await upstream.json();
      if (upstream.ok) {
        broadcastEvent('patient_updated', data);
      }
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  try {
    const patients = readPatients();
    const index = patients.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const existing = patients[index];
    const body = req.body as Partial<PatientInputPayload>;

    const fullName =
      typeof body.fullName === 'string' ? body.fullName.trim() : existing.fullName;
    if (!fullName) {
      res.status(400).json({ error: 'Patient full name cannot be empty.' });
      return;
    }

    const assessment = body.assessment
      ? validateAssessment(body.assessment)
      : existing.assessment;

    const updated: PatientRecord = {
      ...existing,
      fullName,
      mrn: typeof body.mrn === 'string' && body.mrn.trim() ? body.mrn.trim() : existing.mrn,
      gender: body.gender ?? existing.gender,
      status: body.status ?? existing.status,
      clinicalNotes:
        typeof body.clinicalNotes === 'string' ? body.clinicalNotes.trim() : existing.clinicalNotes,
      assessment,
      updatedAt: new Date().toISOString(),
    };

    patients[index] = updated;
    writePatients(patients);
    broadcastEvent('patient_updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to update patient record.',
    });
  }
});

// Delete patient
app.delete('/api/patients/:id', async (req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(
        config.fastapiUrl,
        `/patients/${encodeURIComponent(req.params.id)}`,
        { method: 'DELETE' }
      );
      if (upstream.ok) {
        broadcastEvent('patient_deleted', { id: req.params.id });
      }
      const data = await upstream.json().catch(() => ({ ok: upstream.ok }));
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  const patients = readPatients();
  const exists = patients.some((p) => p.id === req.params.id);
  if (!exists) {
    res.status(404).json({ error: 'Patient record not found.' });
    return;
  }

  const filtered = patients.filter((p) => p.id !== req.params.id);
  writePatients(filtered);
  if (filtered.length === 0) {
    writeInsights(null);
  }
  broadcastEvent('patient_deleted', { id: req.params.id });
  res.json({ deleted: true, id: req.params.id });
});

// Run AI Prediction & Health Remarks for a patient
app.post('/api/patients/:id/predict', async (req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(
        config.fastapiUrl,
        `/patients/${encodeURIComponent(req.params.id)}/predict`,
        { method: 'POST', body: JSON.stringify(req.body ?? {}) }
      );
      const data = await upstream.json();
      if (upstream.ok) {
        broadcastEvent('patient_updated', data);
      }
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  const patients = readPatients();
  const index = patients.findIndex((p) => p.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: 'Patient record not found.' });
    return;
  }

  const target = patients[index];
  const previousStatus = target.status;

  // Broadcast live "Analyzing" status
  const analyzingRecord: PatientRecord = {
    ...target,
    status: 'Analyzing',
    updatedAt: new Date().toISOString(),
  };
  patients[index] = analyzingRecord;
  writePatients(patients);
  broadcastEvent('patient_updated', analyzingRecord);

  try {
    const prediction = await generatePatientPrediction(analyzingRecord);
    const completed: PatientRecord = {
      ...analyzingRecord,
      prediction,
      status: statusFromRisk(prediction.riskLevel),
      updatedAt: new Date().toISOString(),
    };
    const latest = readPatients();
    const latestIdx = latest.findIndex((p) => p.id === target.id);
    if (latestIdx !== -1) {
      latest[latestIdx] = completed;
      writePatients(latest);
    }
    broadcastEvent('patient_updated', completed);
    res.json(completed);
  } catch (err) {
    const reverted: PatientRecord = {
      ...analyzingRecord,
      status: previousStatus === 'Analyzing' ? 'Pending Assessment' : previousStatus,
      updatedAt: new Date().toISOString(),
    };
    const latest = readPatients();
    const latestIdx = latest.findIndex((p) => p.id === target.id);
    if (latestIdx !== -1) {
      latest[latestIdx] = reverted;
      writePatients(latest);
    }
    broadcastEvent('patient_updated', reverted);

    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to generate AI health prediction.',
    });
  }
});

// Get cached cohort insights
app.get('/api/insights', async (_req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(config.fastapiUrl, '/insights');
      const data = await upstream.json();
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  const cached = readInsights();
  res.json(cached);
});

// Generate fresh cohort AI insights
app.post('/api/insights/generate', async (_req: Request, res: Response) => {
  const config = readBackendConfig();
  if (config.mode === 'fastapi' && config.fastapiUrl) {
    try {
      const upstream = await proxyToFastApi(config.fastapiUrl, '/insights/generate', {
        method: 'POST',
      });
      const data = await upstream.json();
      if (upstream.ok) {
        broadcastEvent('insights_updated', data);
      }
      res.status(upstream.status).json(data);
      return;
    } catch (err) {
      res.status(502).json({
        error: `FastAPI backend unavailable: ${err instanceof Error ? err.message : 'Request failed'}`,
      });
      return;
    }
  }

  try {
    const patients = readPatients();
    const insights = await generateCohortInsights(patients);
    writeInsights(insights);
    broadcastEvent('insights_updated', insights);
    res.json(insights);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to generate cohort AI insights.',
    });
  }
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CliniPulse AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

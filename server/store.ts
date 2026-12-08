import fs from 'fs';
import path from 'path';
import type { BackendConfig, CohortInsights, PatientRecord } from '../src/types/patient.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const PATIENTS_FILE = path.join(DATA_DIR, 'patients.json');
const INSIGHTS_FILE = path.join(DATA_DIR, 'insights.json');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readPatients(): PatientRecord[] {
  ensureDataDir();
  if (!fs.existsSync(PATIENTS_FILE)) {
    fs.writeFileSync(PATIENTS_FILE, '[]', 'utf-8');
    return [];
  }
  try {
    const raw = fs.readFileSync(PATIENTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writePatients(patients: PatientRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(PATIENTS_FILE, JSON.stringify(patients, null, 2), 'utf-8');
}

export function readInsights(): CohortInsights | null {
  ensureDataDir();
  if (!fs.existsSync(INSIGHTS_FILE)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(INSIGHTS_FILE, 'utf-8');
    return JSON.parse(raw) as CohortInsights;
  } catch {
    return null;
  }
}

export function writeInsights(insights: CohortInsights | null): void {
  ensureDataDir();
  if (insights === null) {
    if (fs.existsSync(INSIGHTS_FILE)) {
      fs.unlinkSync(INSIGHTS_FILE);
    }
    return;
  }
  fs.writeFileSync(INSIGHTS_FILE, JSON.stringify(insights, null, 2), 'utf-8');
}

export function readBackendConfig(): BackendConfig {
  ensureDataDir();
  const envUrl = (process.env.FASTAPI_BACKEND_URL ?? '').trim();
  if (!fs.existsSync(CONFIG_FILE)) {
    return {
      mode: envUrl ? 'fastapi' : 'integrated',
      fastapiUrl: envUrl,
    };
  }
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<BackendConfig>;
    const fastapiUrl = typeof parsed.fastapiUrl === 'string' ? parsed.fastapiUrl.trim() : envUrl;
    const mode = parsed.mode === 'fastapi' && fastapiUrl ? 'fastapi' : 'integrated';
    return { mode, fastapiUrl };
  } catch {
    return {
      mode: envUrl ? 'fastapi' : 'integrated',
      fastapiUrl: envUrl,
    };
  }
}

export function writeBackendConfig(config: BackendConfig): void {
  ensureDataDir();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

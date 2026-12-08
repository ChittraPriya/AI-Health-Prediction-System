import type {
  BackendConfig,
  CohortInsights,
  PatientInputPayload,
  PatientRecord,
} from '../types/patient.ts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload !== null && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export const api = {
  listPatients(): Promise<PatientRecord[]> {
    return requestJson<PatientRecord[]>('/api/patients');
  },

  getPatient(id: string): Promise<PatientRecord> {
    return requestJson<PatientRecord>(`/api/patients/${encodeURIComponent(id)}`);
  },

  createPatient(
    payload: PatientInputPayload & { runPrediction?: boolean }
  ): Promise<PatientRecord & { aiError?: string }> {
    return requestJson<PatientRecord & { aiError?: string }>('/api/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updatePatient(id: string, payload: Partial<PatientInputPayload>): Promise<PatientRecord> {
    return requestJson<PatientRecord>(`/api/patients/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deletePatient(id: string): Promise<{ deleted: boolean; id: string }> {
    return requestJson<{ deleted: boolean; id: string }>(
      `/api/patients/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  runPrediction(id: string): Promise<PatientRecord> {
    return requestJson<PatientRecord>(`/api/patients/${encodeURIComponent(id)}/predict`, {
      method: 'POST',
    });
  },

  getInsights(): Promise<CohortInsights | null> {
    return requestJson<CohortInsights | null>('/api/insights');
  },

  generateInsights(): Promise<CohortInsights> {
    return requestJson<CohortInsights>('/api/insights/generate', {
      method: 'POST',
    });
  },

  getBackendConfig(): Promise<BackendConfig> {
    return requestJson<BackendConfig>('/api/config/backend');
  },

  updateBackendConfig(config: BackendConfig): Promise<BackendConfig> {
    return requestJson<BackendConfig>('/api/config/backend', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },
};

import React, { useState } from 'react';
import { CheckCircle2, Server, X } from 'lucide-react';
import type { BackendConfig } from '../types/patient.ts';

interface BackendSettingsModalProps {
  config: BackendConfig;
  onSave: (next: BackendConfig) => Promise<void>;
  onClose: () => void;
}

export const BackendSettingsModal: React.FC<BackendSettingsModalProps> = ({
  config,
  onSave,
  onClose,
}) => {
  const [mode, setMode] = useState<'integrated' | 'fastapi'>(config.mode);
  const [fastapiUrl, setFastapiUrl] = useState(config.fastapiUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave({ mode, fastapiUrl: fastapiUrl.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update backend configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backend-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-md w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-navy-900" />
            <h2 id="backend-modal-title" className="text-sm font-semibold text-navy-900">
              Backend Endpoint Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="radio"
                name="backendMode"
                checked={mode === 'integrated'}
                onChange={() => setMode('integrated')}
                className="mt-0.5 accent-teal-600"
              />
              <div>
                <div className="text-xs font-semibold text-navy-900">
                  Integrated Full-Stack Clinical Server
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Persistent storage with real-time SSE status updates and Gemini clinical risk prediction.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input
                type="radio"
                name="backendMode"
                checked={mode === 'fastapi'}
                onChange={() => setMode('fastapi')}
                className="mt-0.5 accent-teal-600"
              />
              <div>
                <div className="text-xs font-semibold text-navy-900">
                  External FastAPI Backend
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Proxy all patient CRUD, prediction, and insights routes to an existing FastAPI server.
                </p>
              </div>
            </label>
          </div>

          {mode === 'fastapi' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                FastAPI Base URL
              </label>
              <input
                type="url"
                required
                value={fastapiUrl}
                onChange={(e) => setFastapiUrl(e.target.value)}
                placeholder="http://127.0.0.1:8000"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Expects standard endpoints: /patients, /patients/&#123;id&#125;/predict, and /insights.
              </p>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? 'Verifying...' : 'Apply Configuration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

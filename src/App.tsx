import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ClipboardList,
  FileHeart,
  LayoutDashboard,
  Menu,
  Server,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  BackendConfig,
  CohortInsights,
  PatientInputPayload,
  PatientRecord,
  PatientStatus,
} from './types/patient.ts';
import { api } from './lib/api.ts';
import { DashboardView } from './components/DashboardView.tsx';
import { PatientFormView } from './components/PatientFormView.tsx';
import { PatientRecordsView } from './components/PatientRecordsView.tsx';
import { AiRemarksView } from './components/AiRemarksView.tsx';
import { PatientDetailView } from './components/PatientDetailView.tsx';
import { BackendSettingsModal } from './components/BackendSettingsModal.tsx';

type Screen = 'dashboard' | 'add' | 'records' | 'remarks' | 'detail';

const SCREEN_TITLES: Record<Screen, string> = {
  dashboard: 'Dashboard',
  add: 'Add Patient Assessment',
  records: 'Patient Records',
  remarks: 'AI Health Remarks',
  detail: 'Patient Detail',
};

export default function App() {
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [deletingPatient, setDeletingPatient] = useState<PatientRecord | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [predictingIds, setPredictingIds] = useState<Set<string>>(new Set());

  const [insights, setInsights] = useState<CohortInsights | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const [sseConnected, setSseConnected] = useState(false);
  const [backendConfig, setBackendConfig] = useState<BackendConfig>({
    mode: 'integrated',
    fastapiUrl: '',
  });
  const [showBackendModal, setShowBackendModal] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setGlobalError(null);
    try {
      const [patientList, cachedInsights, config] = await Promise.all([
        api.listPatients(),
        api.getInsights().catch(() => null),
        api.getBackendConfig().catch(() => ({ mode: 'integrated' as const, fastapiUrl: '' })),
      ]);
      setPatients(patientList);
      setInsights(cachedInsights);
      setBackendConfig(config);
      if (patientList.length > 0) {
        setSelectedPatientId((prev) => prev ?? patientList[0].id);
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to load patient records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  // Real-time Server-Sent Events subscription for instant patient status updates
  useEffect(() => {
    const source = new EventSource('/api/events');

    source.addEventListener('connected', () => {
      setSseConnected(true);
    });

    source.addEventListener('patient_created', (event) => {
      const record = JSON.parse((event as MessageEvent).data) as PatientRecord;
      setPatients((prev) => {
        if (prev.some((p) => p.id === record.id)) {
          return prev.map((p) => (p.id === record.id ? record : p));
        }
        return [record, ...prev];
      });
    });

    source.addEventListener('patient_updated', (event) => {
      const record = JSON.parse((event as MessageEvent).data) as PatientRecord;
      setPatients((prev) => {
        const exists = prev.some((p) => p.id === record.id);
        return exists
          ? prev.map((p) => (p.id === record.id ? record : p))
          : [record, ...prev];
      });
    });

    source.addEventListener('patient_deleted', (event) => {
      const { id } = JSON.parse((event as MessageEvent).data) as { id: string };
      setPatients((prev) => prev.filter((p) => p.id !== id));
      setSelectedPatientId((prev) => (prev === id ? null : prev));
    });

    source.addEventListener('insights_updated', (event) => {
      const data = JSON.parse((event as MessageEvent).data) as CohortInsights;
      setInsights(data);
    });

    source.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      source.close();
      setSseConnected(false);
    };
  }, []);

  const handleCreatePatient = async (payload: PatientInputPayload, runPrediction: boolean) => {
    setFormSubmitting(true);
    setFormError(null);
    setGlobalError(null);
    try {
      const created = await api.createPatient({ ...payload, runPrediction });
      setPatients((prev) => {
        const filtered = prev.filter((p) => p.id !== created.id);
        return [created, ...filtered];
      });
      setSelectedPatientId(created.id);
      if (created.aiError) {
        setGlobalError(`Patient saved, but AI prediction failed: ${created.aiError}`);
      }
      setScreen('detail');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create patient record.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleUpdatePatient = async (payload: PatientInputPayload, runPrediction: boolean) => {
    if (!editingPatient) return;
    setFormSubmitting(true);
    setFormError(null);
    setGlobalError(null);
    try {
      let updated = await api.updatePatient(editingPatient.id, payload);
      setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditingPatient(null);

      if (runPrediction) {
        await handleRunPrediction(updated.id);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update patient record.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleRunPrediction = async (patientId: string) => {
    setGlobalError(null);
    setPredictingIds((prev) => new Set(prev).add(patientId));
    try {
      const updated = await api.runPrediction(patientId);
      setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Failed to execute AI health prediction.'
      );
    } finally {
      setPredictingIds((prev) => {
        const next = new Set(prev);
        next.delete(patientId);
        return next;
      });
    }
  };

  const handleStatusChange = async (patientId: string, status: PatientStatus) => {
    setGlobalError(null);
    try {
      const updated = await api.updatePatient(patientId, { status });
      setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to update patient status.');
    }
  };

  const confirmDeletePatient = async () => {
    if (!deletingPatient) return;
    const targetId = deletingPatient.id;
    setGlobalError(null);
    try {
      await api.deletePatient(targetId);
      setPatients((prev) => prev.filter((p) => p.id !== targetId));
      if (selectedPatientId === targetId) {
        setSelectedPatientId(null);
        if (screen === 'detail') {
          setScreen('records');
        }
      }
      setDeletingPatient(null);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to delete patient record.');
      setDeletingPatient(null);
    }
  };

  const handleRefreshInsights = async () => {
    setInsightsLoading(true);
    setInsightsError(null);
    try {
      const next = await api.generateInsights();
      setInsights(next);
    } catch (err) {
      setInsightsError(err instanceof Error ? err.message : 'Failed to generate AI insights.');
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleSaveBackendConfig = async (next: BackendConfig) => {
    const saved = await api.updateBackendConfig(next);
    setBackendConfig(saved);
    await loadInitialData();
  };

  const openPatientDetail = (patientId: string) => {
    setSelectedPatientId(patientId);
    setScreen('detail');
    setMobileNavOpen(false);
  };

  const selectedPatient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  const navItems: Array<{ id: Screen; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'add', label: 'Add Patient', icon: UserPlus },
    { id: 'records', label: 'Patient Records', icon: ClipboardList },
    { id: 'remarks', label: 'AI Health Remarks', icon: FileHeart },
    { id: 'detail', label: 'Patient Detail', icon: UserCheck },
  ];

  const navigateTo = (target: Screen) => {
    setFormError(null);
    setScreen(target);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-navy-800 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
            <span className="text-base font-semibold tracking-tight text-white">
              CliniPulse
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-navy-800">
          <button
            type="button"
            onClick={() => setShowBackendModal(true)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-navy-800/80 hover:bg-navy-800 text-xs text-slate-200 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Server className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span className="truncate">
                {backendConfig.mode === 'fastapi' ? 'FastAPI Proxy' : 'Backend API'}
              </span>
            </span>
            <span className="text-[11px] text-teal-300 font-medium shrink-0">Configure</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Clinical Portal
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-navy-900 truncate">
                {SCREEN_TITLES[screen]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
              <span
                className={`w-2 h-2 rounded-full ${
                  sseConnected ? 'bg-teal-500' : 'bg-slate-300'
                }`}
              />
              {sseConnected ? 'Live Sync Active' : 'Connecting Sync'}
            </span>

            {screen !== 'add' && (
              <button
                type="button"
                onClick={() => navigateTo('add')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                New Assessment
              </button>
            )}
          </div>
        </header>

        {/* Global Error Banner */}
        {globalError && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{globalError}</span>
              </div>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="p-1 rounded hover:bg-red-100 text-red-600 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Screen Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {screen === 'dashboard' && (
            <DashboardView
              patients={patients}
              insights={insights}
              insightsLoading={insightsLoading}
              insightsError={insightsError}
              predictingIds={predictingIds}
              onRefreshInsights={() => void handleRefreshInsights()}
              onSelectPatient={openPatientDetail}
              onRunPrediction={(id) => void handleRunPrediction(id)}
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
              onNavigateAdd={() => navigateTo('add')}
              onNavigateRecords={() => navigateTo('records')}
            />
          )}

          {screen === 'add' && (
            <PatientFormView
              submitting={formSubmitting}
              error={formError}
              onSubmit={handleCreatePatient}
              onCancel={() => navigateTo('dashboard')}
            />
          )}

          {screen === 'records' && (
            <PatientRecordsView
              patients={patients}
              loading={loading}
              predictingIds={predictingIds}
              onSelectPatient={openPatientDetail}
              onEditPatient={(p) => {
                setFormError(null);
                setEditingPatient(p);
              }}
              onDeletePatient={(p) => setDeletingPatient(p)}
              onRunPrediction={(id) => void handleRunPrediction(id)}
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
              onNavigateAdd={() => navigateTo('add')}
            />
          )}

          {screen === 'remarks' && (
            <AiRemarksView
              patients={patients}
              selectedPatientId={selectedPatientId}
              predictingIds={predictingIds}
              onSelectPatientId={setSelectedPatientId}
              onOpenDetail={openPatientDetail}
              onRunPrediction={(id) => void handleRunPrediction(id)}
              onNavigateAdd={() => navigateTo('add')}
            />
          )}

          {screen === 'detail' && (
            <PatientDetailView
              patient={selectedPatient}
              isPredicting={
                selectedPatient !== null && predictingIds.has(selectedPatient.id)
              }
              onBack={() => navigateTo('records')}
              onEdit={(p) => {
                setFormError(null);
                setEditingPatient(p);
              }}
              onDelete={(p) => setDeletingPatient(p)}
              onRunPrediction={(id) => void handleRunPrediction(id)}
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
            />
          )}
        </main>
      </div>

      {/* Edit Patient Modal */}
      {editingPatient && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 overflow-y-auto p-4 sm:p-6 flex items-start justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl my-6">
            <PatientFormView
              initialPatient={editingPatient}
              submitting={formSubmitting}
              error={formError}
              onSubmit={handleUpdatePatient}
              onCancel={() => setEditingPatient(null)}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingPatient && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-md w-full p-6">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-navy-900">
                  Delete Patient Record
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  <span className="font-semibold text-navy-900">
                    {deletingPatient.fullName}
                  </span>{' '}
                  ({deletingPatient.mrn}) and their clinical assessment history?
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingPatient(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeletePatient()}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Backend Configuration Modal */}
      {showBackendModal && (
        <BackendSettingsModal
          config={backendConfig}
          onSave={handleSaveBackendConfig}
          onClose={() => setShowBackendModal(false)}
        />
      )}
    </div>
  );
}

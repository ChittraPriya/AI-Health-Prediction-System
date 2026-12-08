import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type { CohortInsights, PatientRecord, PatientStatus } from '../types/patient.ts';
import { formatRelativeTime, getRiskStyles, getStatusStyles } from '../lib/clinical.ts';

interface DashboardViewProps {
  patients: PatientRecord[];
  insights: CohortInsights | null;
  insightsLoading: boolean;
  insightsError: string | null;
  predictingIds: Set<string>;
  onRefreshInsights: () => void;
  onSelectPatient: (patientId: string) => void;
  onRunPrediction: (patientId: string) => void;
  onStatusChange: (patientId: string, status: PatientStatus) => void;
  onNavigateAdd: () => void;
  onNavigateRecords: () => void;
}

const STATUS_OPTIONS: PatientStatus[] = [
  'Pending Assessment',
  'Active Monitoring',
  'Follow-Up Required',
  'Stable',
  'Discharged',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  patients,
  insights,
  insightsLoading,
  insightsError,
  predictingIds,
  onRefreshInsights,
  onSelectPatient,
  onRunPrediction,
  onStatusChange,
  onNavigateAdd,
  onNavigateRecords,
}) => {
  const totalPatients = patients.length;
  const evaluatedPatients = patients.filter((p) => p.prediction !== null);
  const highCriticalCount = evaluatedPatients.filter(
    (p) => p.prediction?.riskLevel === 'High' || p.prediction?.riskLevel === 'Critical'
  ).length;
  const followUpCount = patients.filter(
    (p) => p.status === 'Pending Assessment' || p.status === 'Follow-Up Required'
  ).length;

  const avgRiskScore =
    evaluatedPatients.length > 0
      ? Math.round(
          evaluatedPatients.reduce((acc, p) => acc + (p.prediction?.riskScore ?? 0), 0) /
            evaluatedPatients.length
        )
      : null;

  const riskCounts = {
    Low: evaluatedPatients.filter((p) => p.prediction?.riskLevel === 'Low').length,
    Moderate: evaluatedPatients.filter((p) => p.prediction?.riskLevel === 'Moderate').length,
    High: evaluatedPatients.filter((p) => p.prediction?.riskLevel === 'High').length,
    Critical: evaluatedPatients.filter((p) => p.prediction?.riskLevel === 'Critical').length,
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section aria-label="Patient Statistics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Patients</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-navy-900 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="text-2xl font-semibold text-navy-900 tabular-nums">{totalPatients}</p>
            <span className="text-xs text-slate-500 tabular-nums">
              {evaluatedPatients.length} AI evaluated
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">High &amp; Critical Risk</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-700 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="text-2xl font-semibold text-navy-900 tabular-nums">{highCriticalCount}</p>
            <span className="text-xs text-slate-500 tabular-nums">
              {totalPatients > 0
                ? `${Math.round((highCriticalCount / totalPatients) * 100)}% of roster`
                : 'No active cases'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Mean AI Risk Score</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="text-2xl font-semibold text-navy-900 tabular-nums">
              {avgRiskScore !== null ? `${avgRiskScore}/100` : '—'}
            </p>
            <span className="text-xs text-slate-500">Composite index</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Needs Attention</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="text-2xl font-semibold text-navy-900 tabular-nums">{followUpCount}</p>
            <span className="text-xs text-slate-500">Pending / Follow-up</span>
          </div>
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Risk Stratification + Real-time Patient Status */}
        <div className="lg:col-span-7 space-y-6">
          {/* Risk Distribution */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-navy-900">
                  Risk Stratification Overview
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live distribution across AI-evaluated clinical assessments
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateRecords}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View All Records
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {evaluatedPatients.length === 0 ? (
              <div className="mt-5 py-6 border-t border-slate-100 text-sm text-slate-500">
                No AI predictions have been run yet. Add a patient assessment and run AI analysis to populate cohort risk distribution.
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="h-3 w-full rounded-md bg-slate-100 overflow-hidden flex">
                  {(['Low', 'Moderate', 'High', 'Critical'] as const).map((tier) => {
                    const count = riskCounts[tier];
                    if (count === 0) return null;
                    const pct = (count / evaluatedPatients.length) * 100;
                    const style = getRiskStyles(tier);
                    return (
                      <div
                        key={tier}
                        style={{ width: `${pct}%` }}
                        className={`${style.bar} transition-all duration-300`}
                        title={`${tier}: ${count}`}
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {(['Low', 'Moderate', 'High', 'Critical'] as const).map((tier) => {
                    const style = getRiskStyles(tier);
                    const count = riskCounts[tier];
                    return (
                      <div key={tier} className="border border-slate-200 rounded-lg px-3 py-2.5">
                        <div className="text-xs font-medium text-slate-500">{tier} Risk</div>
                        <div className={`mt-1 text-lg font-semibold tabular-nums ${style.text}`}>
                          {count}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Real-Time Patient Status Monitor */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-navy-900">
                  Real-Time Patient Status
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Updates automatically when assessments or clinical statuses change
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateAdd}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Patient
              </button>
            </div>

            {patients.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="w-11 h-11 rounded-xl bg-slate-100 text-navy-800 flex items-center justify-center mx-auto">
                  <Activity className="w-5 h-5" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-navy-900">
                  No patient records yet
                </h3>
                <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                  Enter a patient&apos;s seven clinical assessment fields to record vitals and generate real-time AI health predictions.
                </p>
                <button
                  type="button"
                  onClick={onNavigateAdd}
                  className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Add First Patient
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {patients.slice(0, 6).map((patient) => {
                  const isPredicting = predictingIds.has(patient.id) || patient.status === 'Analyzing';
                  const riskStyle = getRiskStyles(patient.prediction?.riskLevel);
                  const statusStyle = getStatusStyles(patient.status);

                  return (
                    <div
                      key={patient.id}
                      className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectPatient(patient.id)}
                            className="text-sm font-semibold text-navy-900 hover:text-teal-700 truncate cursor-pointer text-left"
                          >
                            {patient.fullName}
                          </button>
                          <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                            {patient.mrn}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                          <span>{patient.assessment.age} yrs</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            BP {patient.assessment.systolicBp}/{patient.assessment.diastolicBp}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Glu {patient.assessment.bloodGlucose} mg/dL</span>
                          <span aria-hidden="true">·</span>
                          <span>Updated {formatRelativeTime(patient.updatedAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {patient.prediction ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-medium tabular-nums ${riskStyle.bg} ${riskStyle.text} ${riskStyle.border}`}
                          >
                            {patient.prediction.riskLevel === 'Low' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            {patient.prediction.riskLevel} ({patient.prediction.riskScore})
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isPredicting}
                            onClick={() => onRunPrediction(patient.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            <BrainCircuit className="w-3.5 h-3.5" />
                            {isPredicting ? 'Analyzing...' : 'Run AI'}
                          </button>
                        )}

                        <select
                          aria-label={`Status for ${patient.fullName}`}
                          value={patient.status}
                          disabled={isPredicting}
                          onChange={(e) =>
                            onStatusChange(patient.id, e.target.value as PatientStatus)
                          }
                          className={`text-xs font-medium rounded-md border px-2 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                        >
                          {patient.status === 'Analyzing' && (
                            <option value="Analyzing">Analyzing...</option>
                          )}
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="bg-white text-slate-900">
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: AI Insights Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center">
                <BrainCircuit className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold">AI Clinical Insights</h2>
                <p className="text-xs text-slate-300">
                  Live cohort analysis from backend AI
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={insightsLoading || patients.length === 0}
              onClick={onRefreshInsights}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${insightsLoading ? 'animate-spin' : ''}`} />
              {insightsLoading ? 'Analyzing...' : insights ? 'Refresh' : 'Generate'}
            </button>
          </div>

          <div className="p-6 space-y-5">
            {insightsError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{insightsError}</span>
              </div>
            )}

            {insightsLoading ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-4 bg-slate-100 rounded w-full" />
                <div className="h-4 bg-slate-100 rounded w-5/6" />
                <div className="h-20 bg-slate-100 rounded-lg mt-4" />
              </div>
            ) : !insights || insights.patientCount === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm font-medium text-navy-900">
                  {patients.length === 0
                    ? 'Awaiting patient cohort data'
                    : 'Ready to synthesize cohort insights'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {patients.length === 0
                    ? 'Add patient assessments first, then generate AI clinical insights across your active roster.'
                    : `Click Generate to analyze all ${patients.length} active patient record${patients.length === 1 ? '' : 's'}.`}
                </p>
                {patients.length > 0 && (
                  <button
                    type="button"
                    onClick={onRefreshInsights}
                    className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 transition-colors cursor-pointer"
                  >
                    <BrainCircuit className="w-3.5 h-3.5" />
                    Generate AI Insights
                  </button>
                )}
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                    <span>Executive Summary</span>
                    <span>
                      {insights.patientCount} patients · {formatRelativeTime(insights.generatedAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {insights.executiveSummary}
                  </p>
                </div>

                {insights.priorityAlerts.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-navy-900 mb-2.5">
                      Priority Triage Alerts
                    </h3>
                    <div className="space-y-2">
                      {insights.priorityAlerts.map((alert, idx) => (
                        <button
                          key={`${alert.patientId}-${idx}`}
                          type="button"
                          onClick={() => onSelectPatient(alert.patientId)}
                          className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-navy-900">
                              {alert.patientName} · <span className="font-mono text-slate-500">{alert.mrn}</span>
                            </span>
                            <span
                              className={`text-xs font-medium px-2 py-0.5 rounded border ${
                                alert.urgency === 'Critical'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : alert.urgency === 'High'
                                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {alert.urgency}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{alert.reason}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {insights.keyTrends.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-navy-900 mb-2">
                      Observed Biomarker Trends
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {insights.keyTrends.map((trend, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-teal-600 font-semibold mt-0.5">•</span>
                          <span>{trend}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {insights.clinicalRecommendations.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-navy-900 mb-2">
                      Operational Recommendations
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {insights.clinicalRecommendations.map((rec, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-navy-800 font-semibold mt-0.5">→</span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

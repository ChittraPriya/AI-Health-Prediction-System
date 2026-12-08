import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Pencil,
  RefreshCw,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type { PatientRecord, PatientStatus } from '../types/patient.ts';
import {
  evaluateVitals,
  formatDateTime,
  getRiskStyles,
  getStatusStyles,
} from '../lib/clinical.ts';

interface PatientDetailViewProps {
  patient: PatientRecord | null;
  isPredicting: boolean;
  onBack: () => void;
  onEdit: (patient: PatientRecord) => void;
  onDelete: (patient: PatientRecord) => void;
  onRunPrediction: (patientId: string) => void;
  onStatusChange: (patientId: string, status: PatientStatus) => void;
}

const STATUS_OPTIONS: PatientStatus[] = [
  'Pending Assessment',
  'Active Monitoring',
  'Follow-Up Required',
  'Stable',
  'Discharged',
];

export const PatientDetailView: React.FC<PatientDetailViewProps> = ({
  patient,
  isPredicting,
  onBack,
  onEdit,
  onDelete,
  onRunPrediction,
  onStatusChange,
}) => {
  if (!patient) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center shadow-xs">
        <p className="text-sm font-semibold text-navy-900">No patient selected</p>
        <p className="text-xs text-slate-500 mt-1">
          Select a patient from the Dashboard or Patient Records table to inspect their seven-point assessment and AI remarks.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Patient Records
        </button>
      </div>
    );
  }

  const vitals = evaluateVitals(patient.assessment);
  const pred = patient.prediction;
  const riskStyle = getRiskStyles(pred?.riskLevel);
  const statusStyle = getStatusStyles(patient.status);
  const analyzing = isPredicting || patient.status === 'Analyzing';

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-navy-900 cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Patient Records
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(patient)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Assessment
          </button>
          <button
            type="button"
            disabled={analyzing}
            onClick={() => onRunPrediction(patient.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Running AI...' : pred ? 'Re-run AI Prediction' : 'Run AI Prediction'}
          </button>
          <button
            type="button"
            onClick={() => onDelete(patient)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Patient Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-semibold text-navy-900">{patient.fullName}</h2>
            {pred && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold tabular-nums ${riskStyle.bg} ${riskStyle.text} ${riskStyle.border}`}
              >
                {pred.riskLevel === 'Low' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {pred.riskLevel} Risk ({pred.riskScore}/100)
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span className="font-mono text-slate-700">{patient.mrn}</span>
            <span aria-hidden="true">·</span>
            <span>{patient.gender}</span>
            <span aria-hidden="true">·</span>
            <span>{patient.assessment.age} years</span>
            <span aria-hidden="true">·</span>
            <span>Created {formatDateTime(patient.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatDateTime(patient.updatedAt)}</span>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
          <span className="text-xs font-medium text-slate-500">Live Workflow Status</span>
          <select
            aria-label="Update patient clinical status"
            value={patient.status}
            disabled={analyzing}
            onChange={(e) => onStatusChange(patient.id, e.target.value as PatientStatus)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
          >
            {patient.status === 'Analyzing' && <option value="Analyzing">Analyzing...</option>}
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt} className="bg-white text-slate-900">
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Seven Clinical Assessment Fields Grid */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-navy-900">
              Seven-Field Clinical Assessment
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Measured physiological and metabolic parameters compared against standard clinical thresholds
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {vitals.map((v) => {
            const gradeColor =
              v.grade === 'critical'
                ? 'text-red-700 bg-red-50 border-red-200'
                : v.grade === 'elevated'
                  ? 'text-amber-700 bg-amber-50 border-amber-200'
                  : 'text-emerald-700 bg-emerald-50 border-emerald-200';

            return (
              <div
                key={v.key}
                className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    {v.number}. {v.label}
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold font-mono tabular-nums text-navy-900">
                    {v.valueDisplay}
                  </span>
                  <span className="text-xs text-slate-500">{v.unit}</span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">{v.referenceRange}</span>
                  <span
                    className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${gradeColor}`}
                  >
                    {v.gradeLabel}
                  </span>
                </div>
              </div>
            );
          })}

          {patient.clinicalNotes && (
            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <FileText className="w-3.5 h-3.5 text-navy-800" />
                Intake Notes
              </div>
              <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                {patient.clinicalNotes}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* AI Risk Prediction & Health Remarks */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="w-4 h-4 text-teal-400" />
            <h3 className="text-sm font-semibold">AI Health Prediction &amp; Clinical Remarks</h3>
          </div>
          {pred && (
            <span className="text-xs text-slate-300 tabular-nums">
              Confidence {pred.confidence}% · {formatDateTime(pred.evaluatedAt)}
            </span>
          )}
        </div>

        {analyzing ? (
          <div className="p-6 space-y-4 animate-pulse">
            <div className="h-6 bg-slate-100 rounded w-1/3" />
            <div className="h-20 bg-slate-100 rounded" />
            <div className="h-28 bg-slate-100 rounded" />
          </div>
        ) : !pred ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-navy-900">
              AI prediction pending for this patient
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Trigger AI evaluation to compute a composite risk score, identify contributing biomarkers, and generate clinical remarks.
            </p>
            <button
              type="button"
              onClick={() => onRunPrediction(patient.id)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer"
            >
              <BrainCircuit className="w-4 h-4" />
              Run AI Health Prediction
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {/* Risk Score Gauge */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center pb-6 border-b border-slate-100">
              <div className="md:col-span-4">
                <div className="text-xs text-slate-500">Composite Risk Score</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-navy-900">
                    {pred.riskScore}
                  </span>
                  <span className="text-sm text-slate-400">/ 100</span>
                </div>
                <div className="mt-2.5 h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${riskStyle.bar} transition-all duration-300`}
                    style={{ width: `${pred.riskScore}%` }}
                  />
                </div>
              </div>

              <div className="md:col-span-8">
                <div className="text-xs font-medium text-teal-700">
                  {pred.primaryConditionFocus}
                </div>
                <p className="mt-1 text-sm text-slate-700 leading-relaxed">{pred.summary}</p>
              </div>
            </div>

            {/* Remarks & Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <h4 className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                  AI Health Remarks
                </h4>
                <div className="space-y-2.5">
                  {pred.remarks.map((remark, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-sm text-slate-700 leading-relaxed flex gap-3"
                    >
                      <span className="text-xs font-mono font-semibold text-teal-700 mt-0.5">
                        0{i + 1}
                      </span>
                      <span>{remark}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div>
                  <h4 className="text-xs font-semibold text-navy-900 mb-2.5">
                    Key Risk Factors
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {pred.keyRiskFactors.map((factor, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>{factor}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-semibold text-navy-900 mb-2.5">
                    Recommended Follow-Up Actions
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {pred.recommendedActions.map((action, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <ClipboardCheck className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

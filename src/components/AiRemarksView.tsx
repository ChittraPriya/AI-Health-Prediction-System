import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  RefreshCw,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import type { PatientRecord } from '../types/patient.ts';
import { formatDateTime, getRiskStyles } from '../lib/clinical.ts';

interface AiRemarksViewProps {
  patients: PatientRecord[];
  selectedPatientId: string | null;
  predictingIds: Set<string>;
  onSelectPatientId: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onRunPrediction: (id: string) => void;
  onNavigateAdd: () => void;
}

export const AiRemarksView: React.FC<AiRemarksViewProps> = ({
  patients,
  selectedPatientId,
  predictingIds,
  onSelectPatientId,
  onOpenDetail,
  onRunPrediction,
  onNavigateAdd,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      onSelectPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId, onSelectPatientId]);

  const activePatient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  const handleCopyRemarks = async () => {
    if (!activePatient?.prediction) return;
    const pred = activePatient.prediction;
    const text = [
      `Patient: ${activePatient.fullName} (${activePatient.mrn})`,
      `Risk Tier: ${pred.riskLevel} (${pred.riskScore}/100) · Focus: ${pred.primaryConditionFocus}`,
      `Summary: ${pred.summary}`,
      '',
      'AI Health Remarks:',
      ...pred.remarks.map((r, i) => `${i + 1}. ${r}`),
      '',
      'Recommended Actions:',
      ...pred.recommendedActions.map((a, i) => `${i + 1}. ${a}`),
    ].join('\n');

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (patients.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-xs">
        <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
          <Stethoscope className="w-6 h-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-navy-900">
          AI Health Remarks Panel
        </h2>
        <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
          No patient assessments are currently stored. Add a patient record to generate clinician-facing AI health remarks and follow-up recommendations.
        </p>
        <button
          type="button"
          onClick={onNavigateAdd}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Add Patient Assessment
        </button>
      </div>
    );
  }

  const isPredicting =
    activePatient !== null &&
    (predictingIds.has(activePatient.id) || activePatient.status === 'Analyzing');
  const pred = activePatient?.prediction ?? null;
  const riskStyle = getRiskStyles(pred?.riskLevel);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Patient Roster */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-navy-900">Patient Remarks Roster</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {patients.filter((p) => p.prediction !== null).length} of {patients.length} evaluated
          </p>
        </div>
        <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
          {patients.map((p) => {
            const selected = activePatient?.id === p.id;
            const style = getRiskStyles(p.prediction?.riskLevel);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPatientId(p.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  selected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold truncate ${
                      selected ? 'text-teal-700' : 'text-navy-900'
                    }`}
                  >
                    {p.fullName}
                  </span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded border shrink-0 tabular-nums ${style.bg} ${style.text} ${style.border}`}
                  >
                    {p.prediction ? `${p.prediction.riskLevel} · ${p.prediction.riskScore}` : 'Pending'}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-mono">{p.mrn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    {p.prediction?.primaryConditionFocus ?? 'Awaiting AI assessment'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right AI Health Remarks Panel */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {activePatient && (
          <>
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-semibold text-navy-900">
                    {activePatient.fullName}
                  </h2>
                  <span className="text-xs font-mono text-slate-500">
                    {activePatient.mrn}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {activePatient.gender} · {activePatient.assessment.age} yrs · BP{' '}
                  {activePatient.assessment.systolicBp}/{activePatient.assessment.diastolicBp} mmHg ·
                  Glu {activePatient.assessment.bloodGlucose} mg/dL · SpO₂{' '}
                  {activePatient.assessment.oxygenSaturation}%
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {pred && (
                  <button
                    type="button"
                    onClick={() => void handleCopyRemarks()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy Remarks'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={isPredicting}
                  onClick={() => onRunPrediction(activePatient.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isPredicting ? 'animate-spin' : ''}`} />
                  {isPredicting ? 'Generating...' : pred ? 'Regenerate AI Remarks' : 'Generate AI Remarks'}
                </button>
              </div>
            </div>

            {isPredicting ? (
              <div className="p-6 space-y-4 animate-pulse">
                <div className="h-16 bg-slate-100 rounded-lg" />
                <div className="h-24 bg-slate-100 rounded-lg" />
                <div className="h-32 bg-slate-100 rounded-lg" />
              </div>
            ) : !pred ? (
              <div className="p-10 text-center">
                <BrainCircuit className="w-8 h-8 text-teal-600 mx-auto" />
                <h3 className="mt-3 text-sm font-semibold text-navy-900">
                  No AI Health Remarks Generated Yet
                </h3>
                <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                  Run the backend AI clinical risk assessment to synthesize biomarker observations, risk score, and actionable health remarks for {activePatient.fullName}.
                </p>
                <button
                  type="button"
                  onClick={() => onRunPrediction(activePatient.id)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 cursor-pointer"
                >
                  <BrainCircuit className="w-4 h-4" />
                  Run AI Assessment Now
                </button>
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {/* Summary Header Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-slate-100">
                  <div>
                    <div className="text-xs text-slate-500">Risk Stratification</div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold tabular-nums ${riskStyle.bg} ${riskStyle.text} ${riskStyle.border}`}
                      >
                        {pred.riskLevel === 'Low' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {pred.riskLevel} Risk · {pred.riskScore}/100
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500">Primary Clinical Focus</div>
                    <div className="mt-1.5 text-sm font-semibold text-navy-900">
                      {pred.primaryConditionFocus}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-500">Evaluated</div>
                    <div className="mt-1.5 text-xs font-medium text-slate-700 tabular-nums">
                      {formatDateTime(pred.evaluatedAt)} · Confidence {pred.confidence}%
                    </div>
                  </div>
                </div>

                {/* Clinical Summary */}
                <div>
                  <h3 className="text-xs font-semibold text-navy-900 mb-2">
                    Clinical Assessment Summary
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{pred.summary}</p>
                </div>

                {/* AI Health Remarks */}
                <div className="pt-5 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-navy-900 mb-3 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-teal-600" />
                    AI Health Remarks
                  </h3>
                  <div className="space-y-2.5">
                    {pred.remarks.map((remark, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80"
                      >
                        <span className="text-xs font-mono font-semibold text-teal-700 mt-0.5">
                          0{idx + 1}
                        </span>
                        <p className="text-sm text-slate-700 leading-relaxed">{remark}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Key Risk Factors & Recommended Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-slate-100">
                  <div>
                    <h3 className="text-xs font-semibold text-navy-900 mb-2.5">
                      Flagged Biomarkers &amp; Risk Factors
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {pred.keyRiskFactors.map((factor, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>{factor}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-navy-900 mb-2.5">
                      Recommended Care Actions
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {pred.recommendedActions.map((action, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <ClipboardCheck className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    Model: {pred.modelUsed}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(activePatient.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    Open Full Patient Detail
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

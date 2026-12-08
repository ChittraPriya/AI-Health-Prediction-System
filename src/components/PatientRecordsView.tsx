import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BrainCircuit,
  CheckCircle2,
  Download,
  Eye,
  Pencil,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { PatientRecord, PatientStatus, RiskLevel } from '../types/patient.ts';
import { formatRelativeTime, getRiskStyles, getStatusStyles } from '../lib/clinical.ts';

interface PatientRecordsViewProps {
  patients: PatientRecord[];
  loading: boolean;
  predictingIds: Set<string>;
  onSelectPatient: (patientId: string) => void;
  onEditPatient: (patient: PatientRecord) => void;
  onDeletePatient: (patient: PatientRecord) => void;
  onRunPrediction: (patientId: string) => void;
  onStatusChange: (patientId: string, status: PatientStatus) => void;
  onNavigateAdd: () => void;
}

type RiskFilter = 'All' | RiskLevel | 'Unassessed';
type SortField = 'updatedAt' | 'fullName' | 'age' | 'riskScore';

const STATUS_OPTIONS: PatientStatus[] = [
  'Pending Assessment',
  'Active Monitoring',
  'Follow-Up Required',
  'Stable',
  'Discharged',
];

export const PatientRecordsView: React.FC<PatientRecordsViewProps> = ({
  patients,
  loading,
  predictingIds,
  onSelectPatient,
  onEditPatient,
  onDeletePatient,
  onRunPrediction,
  onStatusChange,
  onNavigateAdd,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('All');
  const [sortField, setSortField] = useState<SortField>('updatedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'fullName' ? 'asc' : 'desc');
    }
  };

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patients
      .filter((p) => {
        if (riskFilter === 'Unassessed') {
          if (p.prediction !== null) return false;
        } else if (riskFilter !== 'All') {
          if (p.prediction?.riskLevel !== riskFilter) return false;
        }

        if (!q) return true;
        return (
          p.fullName.toLowerCase().includes(q) ||
          p.mrn.toLowerCase().includes(q) ||
          p.status.toLowerCase().includes(q) ||
          (p.prediction?.primaryConditionFocus.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'fullName') {
          cmp = a.fullName.localeCompare(b.fullName);
        } else if (sortField === 'age') {
          cmp = a.assessment.age - b.assessment.age;
        } else if (sortField === 'riskScore') {
          cmp = (a.prediction?.riskScore ?? -1) - (b.prediction?.riskScore ?? -1);
        } else {
          cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [patients, searchQuery, riskFilter, sortField, sortDir]);

  const exportCsv = () => {
    const headers = [
      'MRN',
      'Full Name',
      'Sex',
      'Status',
      'Age',
      'Systolic BP',
      'Diastolic BP',
      'Heart Rate',
      'Blood Glucose',
      'Cholesterol',
      'BMI',
      'SpO2',
      'AI Risk Level',
      'AI Risk Score',
      'Updated At',
    ];
    const rows = filteredPatients.map((p) => [
      p.mrn,
      `"${p.fullName.replace(/"/g, '""')}"`,
      p.gender,
      p.status,
      p.assessment.age,
      p.assessment.systolicBp,
      p.assessment.diastolicBp,
      p.assessment.heartRate,
      p.assessment.bloodGlucose,
      p.assessment.cholesterol,
      p.assessment.bmi,
      p.assessment.oxygenSaturation,
      p.prediction?.riskLevel ?? 'Unassessed',
      p.prediction?.riskScore ?? '',
      p.updatedAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `clinipulse-patients-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filterTabs: RiskFilter[] = ['All', 'Critical', 'High', 'Moderate', 'Low', 'Unassessed'];

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-5 border-b border-slate-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-navy-900">Patient Records</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {filteredPatients.length} of {patients.length} registered clinical assessments
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={exportCsv}
              disabled={filteredPatients.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onNavigateAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-white text-xs font-medium hover:bg-navy-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Patient
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient name, MRN, status, or clinical focus..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {filterTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRiskFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  riskFilter === tab
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="p-6 space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-11 bg-slate-100 rounded-md" />
          ))}
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-semibold text-navy-900">
            {patients.length === 0 ? 'No patient records found' : 'No matching records'}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {patients.length === 0
              ? 'Add a patient with their seven clinical assessment metrics to populate the records table.'
              : 'Adjust your search query or risk tier filter to view patient records.'}
          </p>
          {patients.length === 0 && (
            <button
              type="button"
              onClick={onNavigateAdd}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Add First Patient
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('fullName')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                  >
                    Patient
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('age')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                  >
                    Age
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">BP (mmHg)</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Glucose</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">BMI / SpO₂</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('riskScore')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                  >
                    AI Risk
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('updatedAt')}
                    className="inline-flex items-center gap-1 hover:text-navy-900 cursor-pointer"
                  >
                    Updated
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredPatients.map((patient) => {
                const isPredicting =
                  predictingIds.has(patient.id) || patient.status === 'Analyzing';
                const riskStyle = getRiskStyles(patient.prediction?.riskLevel);
                const statusStyle = getStatusStyles(patient.status);

                return (
                  <tr key={patient.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectPatient(patient.id)}
                        className="font-semibold text-navy-900 hover:text-teal-700 text-left block cursor-pointer"
                      >
                        {patient.fullName}
                      </button>
                      <div className="text-slate-500 font-mono text-[11px] mt-0.5">
                        {patient.mrn} · {patient.gender}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {patient.assessment.age}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {patient.assessment.systolicBp}/{patient.assessment.diastolicBp}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {patient.assessment.bloodGlucose} mg/dL
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {patient.assessment.bmi} · {patient.assessment.oxygenSaturation}%
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {patient.prediction ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border font-medium tabular-nums ${riskStyle.bg} ${riskStyle.text} ${riskStyle.border}`}
                        >
                          {patient.prediction.riskLevel === 'Low' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {patient.prediction.riskLevel} · {patient.prediction.riskScore}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isPredicting}
                          onClick={() => onRunPrediction(patient.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-600 text-white font-medium hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                        >
                          <BrainCircuit className="w-3.5 h-3.5" />
                          {isPredicting ? 'Analyzing...' : 'Evaluate'}
                        </button>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Status for ${patient.fullName}`}
                        value={patient.status}
                        disabled={isPredicting}
                        onChange={(e) =>
                          onStatusChange(patient.id, e.target.value as PatientStatus)
                        }
                        className={`rounded-md border px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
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
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-slate-500 tabular-nums">
                      {formatRelativeTime(patient.updatedAt)}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectPatient(patient.id)}
                          title="View Details"
                          aria-label={`View ${patient.fullName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-navy-900 hover:bg-slate-100 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditPatient(patient)}
                          title="Edit Patient"
                          aria-label={`Edit ${patient.fullName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isPredicting}
                          onClick={() => onRunPrediction(patient.id)}
                          title="Run AI Prediction"
                          aria-label={`Run AI Prediction for ${patient.fullName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50 disabled:opacity-40 cursor-pointer"
                        >
                          <BrainCircuit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePatient(patient)}
                          title="Delete Patient"
                          aria-label={`Delete ${patient.fullName}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

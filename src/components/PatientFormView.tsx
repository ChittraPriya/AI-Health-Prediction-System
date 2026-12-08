import React, { useState } from 'react';
import { AlertCircle, BrainCircuit, Check, Save, X } from 'lucide-react';
import type {
  BiologicalSex,
  PatientInputPayload,
  PatientRecord,
  PatientStatus,
} from '../types/patient.ts';

interface PatientFormViewProps {
  initialPatient?: PatientRecord | null;
  submitting: boolean;
  error: string | null;
  onSubmit: (payload: PatientInputPayload, runPrediction: boolean) => Promise<void>;
  onCancel?: () => void;
}

const DEFAULT_VALUES = {
  fullName: '',
  mrn: '',
  gender: 'Female' as BiologicalSex,
  status: 'Pending Assessment' as PatientStatus,
  clinicalNotes: '',
  age: '',
  systolicBp: '',
  diastolicBp: '',
  heartRate: '',
  bloodGlucose: '',
  cholesterol: '',
  bmi: '',
  oxygenSaturation: '',
};

export const PatientFormView: React.FC<PatientFormViewProps> = ({
  initialPatient,
  submitting,
  error,
  onSubmit,
  onCancel,
}) => {
  const isEditing = Boolean(initialPatient);

  const [fullName, setFullName] = useState(initialPatient?.fullName ?? DEFAULT_VALUES.fullName);
  const [mrn, setMrn] = useState(initialPatient?.mrn ?? DEFAULT_VALUES.mrn);
  const [gender, setGender] = useState<BiologicalSex>(
    initialPatient?.gender ?? DEFAULT_VALUES.gender
  );
  const [status, setStatus] = useState<PatientStatus>(
    initialPatient?.status === 'Analyzing'
      ? 'Pending Assessment'
      : (initialPatient?.status ?? DEFAULT_VALUES.status)
  );
  const [clinicalNotes, setClinicalNotes] = useState(
    initialPatient?.clinicalNotes ?? DEFAULT_VALUES.clinicalNotes
  );

  // Seven Clinical Assessment Fields
  const [age, setAge] = useState(
    initialPatient ? String(initialPatient.assessment.age) : DEFAULT_VALUES.age
  );
  const [systolicBp, setSystolicBp] = useState(
    initialPatient ? String(initialPatient.assessment.systolicBp) : DEFAULT_VALUES.systolicBp
  );
  const [diastolicBp, setDiastolicBp] = useState(
    initialPatient ? String(initialPatient.assessment.diastolicBp) : DEFAULT_VALUES.diastolicBp
  );
  const [heartRate, setHeartRate] = useState(
    initialPatient ? String(initialPatient.assessment.heartRate) : DEFAULT_VALUES.heartRate
  );
  const [bloodGlucose, setBloodGlucose] = useState(
    initialPatient ? String(initialPatient.assessment.bloodGlucose) : DEFAULT_VALUES.bloodGlucose
  );
  const [cholesterol, setCholesterol] = useState(
    initialPatient ? String(initialPatient.assessment.cholesterol) : DEFAULT_VALUES.cholesterol
  );
  const [bmi, setBmi] = useState(
    initialPatient ? String(initialPatient.assessment.bmi) : DEFAULT_VALUES.bmi
  );
  const [oxygenSaturation, setOxygenSaturation] = useState(
    initialPatient
      ? String(initialPatient.assessment.oxygenSaturation)
      : DEFAULT_VALUES.oxygenSaturation
  );

  const [validationError, setValidationError] = useState<string | null>(null);

  const buildPayload = (): PatientInputPayload | null => {
    if (!fullName.trim()) {
      setValidationError('Patient full name is required.');
      return null;
    }

    const parsed = {
      age: Number(age),
      systolicBp: Number(systolicBp),
      diastolicBp: Number(diastolicBp),
      heartRate: Number(heartRate),
      bloodGlucose: Number(bloodGlucose),
      cholesterol: Number(cholesterol),
      bmi: Number(bmi),
      oxygenSaturation: Number(oxygenSaturation),
    };

    const checks: Array<[number, string, number, number]> = [
      [parsed.age, 'Age', 0, 120],
      [parsed.systolicBp, 'Systolic Blood Pressure', 50, 280],
      [parsed.diastolicBp, 'Diastolic Blood Pressure', 30, 180],
      [parsed.heartRate, 'Resting Heart Rate', 25, 240],
      [parsed.bloodGlucose, 'Blood Glucose', 20, 800],
      [parsed.cholesterol, 'Total Cholesterol', 60, 600],
      [parsed.bmi, 'Body Mass Index (BMI)', 10, 80],
      [parsed.oxygenSaturation, 'Oxygen Saturation (SpO2)', 40, 100],
    ];

    for (const [val, label, min, max] of checks) {
      if (Number.isNaN(val) || val < min || val > max) {
        setValidationError(`${label} must be between ${min} and ${max}.`);
        return null;
      }
    }

    setValidationError(null);
    return {
      fullName: fullName.trim(),
      mrn: mrn.trim() || undefined,
      gender,
      status,
      clinicalNotes: clinicalNotes.trim(),
      assessment: parsed,
    };
  };

  const handleSave = async (runPrediction: boolean) => {
    const payload = buildPayload();
    if (!payload) return;
    await onSubmit(payload, runPrediction);
  };

  const displayError = validationError ?? error;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave(true);
      }}
      className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">
            {isEditing ? `Edit Patient Record · ${initialPatient?.mrn}` : 'New Patient Clinical Assessment'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Enter patient demographics and all seven clinical assessment parameters for AI health prediction.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close form"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-6 space-y-8">
        {displayError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{displayError}</span>
          </div>
        )}

        {/* Section 1: Patient Profile */}
        <section>
          <h3 className="text-sm font-semibold text-navy-900 mb-4">
            Patient Identification
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Elena Rostova"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Medical Record No.
              </label>
              <input
                type="text"
                value={mrn}
                onChange={(e) => setMrn(e.target.value)}
                placeholder="Auto-assigned if blank"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Biological Sex
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as BiologicalSex)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Workflow Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PatientStatus)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              >
                <option value="Pending Assessment">Pending Assessment</option>
                <option value="Active Monitoring">Active Monitoring</option>
                <option value="Follow-Up Required">Follow-Up Required</option>
                <option value="Stable">Stable</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Clinical Intake Notes (Optional)
              </label>
              <input
                type="text"
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Presenting symptoms, current medications, or triage notes"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Seven Clinical Assessment Fields */}
        <section className="pt-6 border-t border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-navy-900">
                Seven-Point Clinical Assessment
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                All seven assessment fields are required for backend risk modeling.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Field 1: Age */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="field-age" className="text-xs font-medium text-navy-900">
                  01. Age
                </label>
                <span className="text-xs text-slate-400">years</span>
              </div>
              <input
                id="field-age"
                type="number"
                required
                min={0}
                max={120}
                step={1}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g., 52"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-slate-500 mt-1.5">Range: 0 – 120 yrs</p>
            </div>

            {/* Field 2: Blood Pressure (Systolic / Diastolic) */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-navy-900">
                  02. Blood Pressure
                </span>
                <span className="text-xs text-slate-400">mmHg</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="field-sys"
                  aria-label="Systolic Blood Pressure"
                  type="number"
                  required
                  min={50}
                  max={280}
                  step={1}
                  value={systolicBp}
                  onChange={(e) => setSystolicBp(e.target.value)}
                  placeholder="Sys (120)"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <span className="text-slate-400 font-mono">/</span>
                <input
                  id="field-dia"
                  aria-label="Diastolic Blood Pressure"
                  type="number"
                  required
                  min={30}
                  max={180}
                  step={1}
                  value={diastolicBp}
                  onChange={(e) => setDiastolicBp(e.target.value)}
                  placeholder="Dia (80)"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1.5">Target: &lt; 120/80 mmHg</p>
            </div>

            {/* Field 3: Resting Heart Rate */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="field-hr" className="text-xs font-medium text-navy-900">
                  03. Resting Heart Rate
                </label>
                <span className="text-xs text-slate-400">bpm</span>
              </div>
              <input
                id="field-hr"
                type="number"
                required
                min={25}
                max={240}
                step={1}
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                placeholder="e.g., 74"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-slate-500 mt-1.5">Reference: 60 – 100 bpm</p>
            </div>

            {/* Field 4: Blood Glucose */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="field-glu" className="text-xs font-medium text-navy-900">
                  04. Blood Glucose
                </label>
                <span className="text-xs text-slate-400">mg/dL</span>
              </div>
              <input
                id="field-glu"
                type="number"
                required
                min={20}
                max={800}
                step="0.1"
                value={bloodGlucose}
                onChange={(e) => setBloodGlucose(e.target.value)}
                placeholder="e.g., 98"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-slate-500 mt-1.5">Fasting ref: 70 – 99 mg/dL</p>
            </div>

            {/* Field 5: Total Cholesterol */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="field-chol" className="text-xs font-medium text-navy-900">
                  05. Total Cholesterol
                </label>
                <span className="text-xs text-slate-400">mg/dL</span>
              </div>
              <input
                id="field-chol"
                type="number"
                required
                min={60}
                max={600}
                step="0.1"
                value={cholesterol}
                onChange={(e) => setCholesterol(e.target.value)}
                placeholder="e.g., 185"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-slate-500 mt-1.5">Desirable: &lt; 200 mg/dL</p>
            </div>

            {/* Field 6: Body Mass Index (BMI) */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="field-bmi" className="text-xs font-medium text-navy-900">
                  06. Body Mass Index (BMI)
                </label>
                <span className="text-xs text-slate-400">kg/m²</span>
              </div>
              <input
                id="field-bmi"
                type="number"
                required
                min={10}
                max={80}
                step="0.1"
                value={bmi}
                onChange={(e) => setBmi(e.target.value)}
                placeholder="e.g., 24.2"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-xs text-slate-500 mt-1.5">Normal: 18.5 – 24.9 kg/m²</p>
            </div>

            {/* Field 7: Oxygen Saturation (SpO2) */}
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 sm:col-span-2 lg:col-span-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="sm:max-w-xs w-full">
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="field-spo2" className="text-xs font-medium text-navy-900">
                      07. Oxygen Saturation (SpO₂)
                    </label>
                    <span className="text-xs text-slate-400">%</span>
                  </div>
                  <input
                    id="field-spo2"
                    type="number"
                    required
                    min={40}
                    max={100}
                    step="0.1"
                    value={oxygenSaturation}
                    onChange={(e) => setOxygenSaturation(e.target.value)}
                    placeholder="e.g., 98"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="text-xs text-slate-500">
                  Reference: 95 – 100% SpO₂ on room air. Readings below 90% indicate acute hypoxemia.
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Footer Actions */}
      <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSave(false)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-navy-900 text-navy-900 bg-white text-xs font-medium hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isEditing ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          {isEditing ? 'Save Changes' : 'Save Record Only'}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors cursor-pointer"
        >
          <BrainCircuit className="w-4 h-4" />
          {submitting
            ? 'Processing Assessment...'
            : isEditing
              ? 'Save & Re-run AI Prediction'
              : 'Save & Run AI Prediction'}
        </button>
      </div>
    </form>
  );
};

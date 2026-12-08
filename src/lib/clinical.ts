import type { PatientAssessment, PatientStatus, RiskLevel } from '../types/patient.ts';

export type VitalGrade = 'normal' | 'elevated' | 'critical';

export interface VitalMeta {
  key: string;
  number: string;
  label: string;
  valueDisplay: string;
  unit: string;
  referenceRange: string;
  grade: VitalGrade;
  gradeLabel: string;
}

export function evaluateVitals(assessment: PatientAssessment): VitalMeta[] {
  const {
    age,
    systolicBp,
    diastolicBp,
    heartRate,
    bloodGlucose,
    cholesterol,
    bmi,
    oxygenSaturation,
  } = assessment;

  const bpGrade: VitalGrade =
    systolicBp >= 180 || diastolicBp >= 120 || systolicBp < 85
      ? 'critical'
      : systolicBp >= 130 || diastolicBp >= 80
        ? 'elevated'
        : 'normal';

  const hrGrade: VitalGrade =
    heartRate > 120 || heartRate < 45
      ? 'critical'
      : heartRate > 100 || heartRate < 60
        ? 'elevated'
        : 'normal';

  const glucoseGrade: VitalGrade =
    bloodGlucose >= 240 || bloodGlucose < 55
      ? 'critical'
      : bloodGlucose >= 100 || bloodGlucose < 70
        ? 'elevated'
        : 'normal';

  const cholGrade: VitalGrade =
    cholesterol >= 240 ? 'critical' : cholesterol >= 200 ? 'elevated' : 'normal';

  const bmiGrade: VitalGrade =
    bmi >= 35 || bmi < 16.5
      ? 'critical'
      : bmi >= 25 || bmi < 18.5
        ? 'elevated'
        : 'normal';

  const spo2Grade: VitalGrade =
    oxygenSaturation < 90 ? 'critical' : oxygenSaturation < 95 ? 'elevated' : 'normal';

  const gradeText = (g: VitalGrade, highLabel = 'Elevated'): string =>
    g === 'critical' ? 'Critical Range' : g === 'elevated' ? highLabel : 'Within Range';

  return [
    {
      key: 'age',
      number: '01',
      label: 'Patient Age',
      valueDisplay: `${age}`,
      unit: 'yrs',
      referenceRange: 'Demographic baseline',
      grade: age >= 75 ? 'elevated' : 'normal',
      gradeLabel: age >= 75 ? 'Senior Cohort' : 'Recorded',
    },
    {
      key: 'bloodPressure',
      number: '02',
      label: 'Blood Pressure',
      valueDisplay: `${systolicBp}/${diastolicBp}`,
      unit: 'mmHg',
      referenceRange: '< 120/80 mmHg',
      grade: bpGrade,
      gradeLabel: gradeText(bpGrade),
    },
    {
      key: 'heartRate',
      number: '03',
      label: 'Resting Heart Rate',
      valueDisplay: `${heartRate}`,
      unit: 'bpm',
      referenceRange: '60 – 100 bpm',
      grade: hrGrade,
      gradeLabel: gradeText(hrGrade, 'Out of Range'),
    },
    {
      key: 'bloodGlucose',
      number: '04',
      label: 'Blood Glucose',
      valueDisplay: `${bloodGlucose}`,
      unit: 'mg/dL',
      referenceRange: '70 – 99 mg/dL',
      grade: glucoseGrade,
      gradeLabel: gradeText(glucoseGrade),
    },
    {
      key: 'cholesterol',
      number: '05',
      label: 'Total Cholesterol',
      valueDisplay: `${cholesterol}`,
      unit: 'mg/dL',
      referenceRange: '< 200 mg/dL',
      grade: cholGrade,
      gradeLabel: gradeText(cholGrade, 'Borderline'),
    },
    {
      key: 'bmi',
      number: '06',
      label: 'Body Mass Index',
      valueDisplay: `${bmi}`,
      unit: 'kg/m²',
      referenceRange: '18.5 – 24.9 kg/m²',
      grade: bmiGrade,
      gradeLabel: gradeText(bmiGrade, 'Outside Optimal'),
    },
    {
      key: 'oxygenSaturation',
      number: '07',
      label: 'Oxygen Saturation',
      valueDisplay: `${oxygenSaturation}`,
      unit: '% SpO₂',
      referenceRange: '95 – 100%',
      grade: spo2Grade,
      gradeLabel: gradeText(spo2Grade, 'Mild Hypoxemia'),
    },
  ];
}

export function getRiskStyles(level: RiskLevel | undefined | null): {
  text: string;
  bg: string;
  border: string;
  bar: string;
  label: string;
} {
  switch (level) {
    case 'Critical':
      return {
        text: 'text-red-700',
        bg: 'bg-red-50',
        border: 'border-red-200',
        bar: 'bg-red-600',
        label: 'Critical Risk',
      };
    case 'High':
      return {
        text: 'text-orange-700',
        bg: 'bg-orange-50',
        border: 'border-orange-200',
        bar: 'bg-orange-600',
        label: 'High Risk',
      };
    case 'Moderate':
      return {
        text: 'text-amber-700',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        bar: 'bg-amber-500',
        label: 'Moderate Risk',
      };
    case 'Low':
      return {
        text: 'text-emerald-700',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        bar: 'bg-emerald-600',
        label: 'Low Risk',
      };
    default:
      return {
        text: 'text-slate-600',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
        bar: 'bg-slate-400',
        label: 'Unassessed',
      };
  }
}

export function getStatusStyles(status: PatientStatus): {
  text: string;
  bg: string;
  border: string;
} {
  switch (status) {
    case 'Analyzing':
      return {
        text: 'text-teal-700',
        bg: 'bg-teal-50',
        border: 'border-teal-200',
      };
    case 'Follow-Up Required':
      return {
        text: 'text-red-700',
        bg: 'bg-red-50',
        border: 'border-red-200',
      };
    case 'Active Monitoring':
      return {
        text: 'text-amber-700',
        bg: 'bg-amber-50',
        border: 'border-amber-200',
      };
    case 'Stable':
      return {
        text: 'text-emerald-700',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
      };
    case 'Discharged':
      return {
        text: 'text-slate-600',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
      };
    case 'Pending Assessment':
    default:
      return {
        text: 'text-navy-800',
        bg: 'bg-slate-100',
        border: 'border-slate-200',
      };
  }
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return 'just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

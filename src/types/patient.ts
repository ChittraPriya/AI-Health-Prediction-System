export type BiologicalSex = 'Female' | 'Male' | 'Other';

export type PatientStatus =
  | 'Pending Assessment'
  | 'Analyzing'
  | 'Active Monitoring'
  | 'Follow-Up Required'
  | 'Stable'
  | 'Discharged';

export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';

export interface PatientAssessment {
  age: number;
  systolicBp: number;
  diastolicBp: number;
  heartRate: number;
  bloodGlucose: number;
  cholesterol: number;
  bmi: number;
  oxygenSaturation: number;
}

export interface AIPrediction {
  riskLevel: RiskLevel;
  riskScore: number;
  primaryConditionFocus: string;
  confidence: number;
  summary: string;
  keyRiskFactors: string[];
  remarks: string[];
  recommendedActions: string[];
  evaluatedAt: string;
  modelUsed: string;
}

export interface PatientRecord {
  id: string;
  mrn: string;
  fullName: string;
  gender: BiologicalSex;
  status: PatientStatus;
  clinicalNotes: string;
  assessment: PatientAssessment;
  prediction: AIPrediction | null;
  createdAt: string;
  updatedAt: string;
}

export interface PatientInputPayload {
  fullName: string;
  mrn?: string;
  gender: BiologicalSex;
  status?: PatientStatus;
  clinicalNotes?: string;
  assessment: PatientAssessment;
}

export interface CohortInsightAlert {
  patientId: string;
  patientName: string;
  mrn: string;
  reason: string;
  urgency: 'Moderate' | 'High' | 'Critical';
}

export interface CohortInsights {
  generatedAt: string;
  patientCount: number;
  executiveSummary: string;
  keyTrends: string[];
  priorityAlerts: CohortInsightAlert[];
  clinicalRecommendations: string[];
}

export interface BackendConfig {
  mode: 'integrated' | 'fastapi';
  fastapiUrl: string;
  fastapiReachable?: boolean;
}

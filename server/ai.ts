import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { AIPrediction, CohortInsights, PatientRecord, RiskLevel } from '../src/types/patient.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set a valid GEMINI_API_KEY in Settings > Secrets to run AI clinical predictions.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeRiskLevel(value: string): RiskLevel {
  const normalized = value.trim().toLowerCase();
  if (normalized === 'critical') return 'Critical';
  if (normalized === 'high') return 'High';
  if (normalized === 'moderate') return 'Moderate';
  return 'Low';
}

export async function generatePatientPrediction(patient: PatientRecord): Promise<AIPrediction> {
  const ai = getGeminiClient();
  const { assessment } = patient;

  const prompt = [
    'Perform a structured clinical risk stratification and generate actionable clinician-facing health remarks based strictly on the patient assessment below.',
    '',
    `Patient: ${patient.fullName} (${patient.mrn})`,
    `Biological Sex: ${patient.gender}`,
    `Current Workflow Status: ${patient.status}`,
    patient.clinicalNotes ? `Intake Notes: ${patient.clinicalNotes}` : '',
    '',
    'Seven Clinical Assessment Fields:',
    `1. Age: ${assessment.age} years`,
    `2. Blood Pressure: ${assessment.systolicBp}/${assessment.diastolicBp} mmHg`,
    `3. Resting Heart Rate: ${assessment.heartRate} bpm`,
    `4. Fasting Blood Glucose: ${assessment.bloodGlucose} mg/dL`,
    `5. Total Cholesterol: ${assessment.cholesterol} mg/dL`,
    `6. Body Mass Index (BMI): ${assessment.bmi} kg/m²`,
    `7. Oxygen Saturation (SpO2): ${assessment.oxygenSaturation}%`,
    '',
    'Provide:',
    '- riskLevel: one of Low, Moderate, High, Critical',
    '- riskScore: integer 0-100 representing composite short-term clinical risk',
    '- primaryConditionFocus: concise clinical focus area (3-6 words)',
    '- confidence: integer 60-99 representing assessment certainty given available vitals',
    '- summary: 2-3 sentence objective clinical assessment summary referencing the exact measurements',
    '- keyRiskFactors: 2-4 specific observations citing exact measured values',
    '- remarks: 3-4 detailed clinical AI Health Remarks for the care team',
    '- recommendedActions: 3-4 concrete diagnostic or care follow-up actions',
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a clinical decision-support AI assistant for healthcare administrators and clinicians. Evaluate vital signs and metabolic markers accurately against standard medical reference ranges (AHA/ADA/WHO guidelines). Never fabricate measurements not provided in the prompt. Output strictly valid JSON matching the schema.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: {
            type: Type.STRING,
            description: 'Clinical risk tier: Low, Moderate, High, or Critical',
          },
          riskScore: {
            type: Type.INTEGER,
            description: 'Composite risk score from 0 to 100',
          },
          primaryConditionFocus: {
            type: Type.STRING,
            description: 'Concise clinical focus label',
          },
          confidence: {
            type: Type.INTEGER,
            description: 'Assessment confidence percentage from 0 to 100',
          },
          summary: {
            type: Type.STRING,
            description: '2-3 sentence clinical risk summary',
          },
          keyRiskFactors: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Specific contributing clinical factors',
          },
          remarks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Actionable clinical AI health remarks',
          },
          recommendedActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Recommended follow-up steps for care team',
          },
        },
        required: [
          'riskLevel',
          'riskScore',
          'primaryConditionFocus',
          'confidence',
          'summary',
          'keyRiskFactors',
          'remarks',
          'recommendedActions',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty clinical prediction response.');
  }

  const parsed = JSON.parse(rawText) as {
    riskLevel: string;
    riskScore: number;
    primaryConditionFocus: string;
    confidence: number;
    summary: string;
    keyRiskFactors: string[];
    remarks: string[];
    recommendedActions: string[];
  };

  return {
    riskLevel: normalizeRiskLevel(parsed.riskLevel),
    riskScore: Math.max(0, Math.min(100, Math.round(Number(parsed.riskScore) || 0))),
    primaryConditionFocus: parsed.primaryConditionFocus || 'General Clinical Assessment',
    confidence: Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 85))),
    summary: parsed.summary || '',
    keyRiskFactors: Array.isArray(parsed.keyRiskFactors) ? parsed.keyRiskFactors : [],
    remarks: Array.isArray(parsed.remarks) ? parsed.remarks : [],
    recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions : [],
    evaluatedAt: new Date().toISOString(),
    modelUsed: 'gemini-4-hydrogen',
  };
}

export async function generateCohortInsights(patients: PatientRecord[]): Promise<CohortInsights> {
  if (patients.length === 0) {
    return {
      generatedAt: new Date().toISOString(),
      patientCount: 0,
      executiveSummary: 'No patient records are currently available for cohort analysis.',
      keyTrends: [],
      priorityAlerts: [],
      clinicalRecommendations: [],
    };
  }

  const ai = getGeminiClient();

  const cohortPayload = patients.map((p) => ({
    id: p.id,
    mrn: p.mrn,
    fullName: p.fullName,
    gender: p.gender,
    status: p.status,
    assessment: p.assessment,
    prediction: p.prediction
      ? {
          riskLevel: p.prediction.riskLevel,
          riskScore: p.prediction.riskScore,
          primaryConditionFocus: p.prediction.primaryConditionFocus,
        }
      : null,
  }));

  const prompt = [
    'Analyze this real active patient cohort and generate executive clinical administration insights.',
    'Reference only patients, MRNs, and metrics present in the dataset below.',
    '',
    JSON.stringify(cohortPayload, null, 2),
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a healthcare population analytics engine. Summarize risk stratification trends, identify highest-priority patients needing immediate clinical review, and provide operational recommendations based strictly on the provided patient records.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: {
            type: Type.STRING,
            description: '2-3 sentence summary of cohort risk profile and clinical status',
          },
          keyTrends: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-4 observed clinical biomarker trends across the cohort',
          },
          priorityAlerts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                patientId: { type: Type.STRING },
                patientName: { type: Type.STRING },
                mrn: { type: Type.STRING },
                reason: { type: Type.STRING },
                urgency: { type: Type.STRING, description: 'Moderate, High, or Critical' },
              },
              required: ['patientId', 'patientName', 'mrn', 'reason', 'urgency'],
            },
            description: 'Patients requiring priority clinical attention',
          },
          clinicalRecommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-4 operational or triage workflow recommendations',
          },
        },
        required: [
          'executiveSummary',
          'keyTrends',
          'priorityAlerts',
          'clinicalRecommendations',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty cohort insights response.');
  }

  const parsed = JSON.parse(rawText) as {
    executiveSummary: string;
    keyTrends: string[];
    priorityAlerts: Array<{
      patientId: string;
      patientName: string;
      mrn: string;
      reason: string;
      urgency: string;
    }>;
    clinicalRecommendations: string[];
  };

  return {
    generatedAt: new Date().toISOString(),
    patientCount: patients.length,
    executiveSummary: parsed.executiveSummary || '',
    keyTrends: Array.isArray(parsed.keyTrends) ? parsed.keyTrends : [],
    priorityAlerts: Array.isArray(parsed.priorityAlerts)
      ? parsed.priorityAlerts.map((a) => ({
          patientId: a.patientId,
          patientName: a.patientName,
          mrn: a.mrn,
          reason: a.reason,
          urgency:
            a.urgency?.toLowerCase() === 'critical'
              ? 'Critical'
              : a.urgency?.toLowerCase() === 'high'
                ? 'High'
                : 'Moderate',
        }))
      : [],
    clinicalRecommendations: Array.isArray(parsed.clinicalRecommendations)
      ? parsed.clinicalRecommendations
      : [],
  };
}

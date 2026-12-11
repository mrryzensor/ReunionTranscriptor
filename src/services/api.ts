import type { Meeting, MeetingTranslation, TaskItem, TaskPriority } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function parseJsonOrThrow(response: Response, fallbackError: string) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Esta función requiere el servidor backend conectado. En GitHub Pages (sitio estático), configura la variable VITE_API_BASE_URL apuntando a tu servidor.'
    );
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || fallbackError);
  }
  return data;
}

export interface AnalyzeMeetingResult {
  detectedLanguage: string;
  detectedLanguageCode: string;
  executiveSummary: string;
  keyPoints: { topic: string; summary: string }[];
  decisions: string[];
  tasks: {
    title: string;
    assignee: string;
    priority: TaskPriority;
    dueDate: string;
  }[];
}

export async function analyzeMeetingApi(
  meeting: Meeting,
  outputLanguage = 'Español'
): Promise<AnalyzeMeetingResult> {
  const response = await fetch(apiUrl('/api/analyze-meeting'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: meeting.title,
      agenda: meeting.agenda,
      participants: meeting.participants,
      entries: meeting.entries.map((e) => ({
        timestamp: e.timestamp,
        speaker: e.speaker,
        text: e.text,
      })),
      outputLanguage,
    }),
  });

  return (await parseJsonOrThrow(
    response,
    'No se pudo analizar la reunión.'
  )) as AnalyzeMeetingResult;
}

export async function translateMeetingApi(
  meeting: Meeting,
  meetingTasks: TaskItem[],
  targetLanguage: string,
  targetLanguageLabel: string
): Promise<MeetingTranslation> {
  const response = await fetch(apiUrl('/api/translate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetLanguage,
      targetLanguageLabel,
      title: meeting.title,
      executiveSummary: meeting.executiveSummary,
      entries: meeting.entries.map((e) => ({ id: e.id, text: e.text })),
      keyPoints: meeting.keyPoints.map((k) => ({
        id: k.id,
        topic: k.topic,
        summary: k.summary,
      })),
      decisions: meeting.decisions,
      tasks: meetingTasks.map((t) => ({ id: t.id, title: t.title })),
    }),
  });

  return (await parseJsonOrThrow(
    response,
    'No se pudo traducir la bitácora.'
  )) as MeetingTranslation;
}

export async function transcribeAudioFileApi(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const response = await fetch(apiUrl('/api/transcribe-audio'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
  });

  const data = await parseJsonOrThrow(
    response,
    'No se pudo transcribir el archivo de audio.'
  );
  return data.transcript as string;
}

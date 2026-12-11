import type { Meeting, MeetingTranslation, TaskItem, TaskPriority } from '../types';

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
  const response = await fetch('/api/analyze-meeting', {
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

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'No se pudo analizar la reunión.');
  }
  return data as AnalyzeMeetingResult;
}

export async function translateMeetingApi(
  meeting: Meeting,
  meetingTasks: TaskItem[],
  targetLanguage: string,
  targetLanguageLabel: string
): Promise<MeetingTranslation> {
  const response = await fetch('/api/translate', {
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

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'No se pudo traducir la bitácora.');
  }
  return data as MeetingTranslation;
}

export async function transcribeAudioFileApi(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const response = await fetch('/api/transcribe-audio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'No se pudo transcribir el archivo de audio.');
  }
  return data.transcript as string;
}

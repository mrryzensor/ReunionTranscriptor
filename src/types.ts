export type TaskPriority = 'alta' | 'media' | 'baja';
export type TaskStatus = 'pendiente' | 'en_progreso' | 'completada';
export type MeetingStatus = 'en_vivo' | 'finalizada';

export interface TranscriptEntry {
  id: string;
  timestamp: string; // MM:SS
  speaker: string;
  text: string;
  source: 'voz' | 'manual' | 'archivo';
  createdAt: string;
}

export interface KeyPoint {
  id: string;
  topic: string;
  summary: string;
}

export interface TaskItem {
  id: string;
  meetingId: string;
  title: string;
  assignee: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD or descriptive
  createdAt: string;
}

export interface MeetingTranslation {
  targetLanguage: string;
  targetLanguageLabel: string;
  translatedAt: string;
  title: string;
  executiveSummary: string;
  entries: { id: string; text: string }[];
  keyPoints: { id: string; topic: string; summary: string }[];
  decisions: string[];
  tasks: { id: string; title: string }[];
}

export interface Meeting {
  id: string;
  title: string;
  department: string;
  date: string; // ISO string
  durationSeconds: number;
  status: MeetingStatus;
  language: string; // e.g., 'Español', 'Inglés'
  languageCode: string; // 'es', 'en', etc.
  participants: string[];
  agenda: string;
  entries: TranscriptEntry[];
  executiveSummary: string;
  keyPoints: KeyPoint[];
  decisions: string[];
  translation?: MeetingTranslation;
  lastAnalyzedAt?: string;
}

export type AppView = 'dashboard' | 'live' | 'bitacoras' | 'tareas';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
}

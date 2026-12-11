import type { Meeting, TaskItem, TaskPriority, TaskStatus } from '../types';

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesLabel(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h} h ${m} min` : `${h} h`;
  }
  return `${mins} min`;
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatFullDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function priorityLabel(priority: TaskPriority): string {
  switch (priority) {
    case 'alta':
      return 'Prioridad alta';
    case 'media':
      return 'Prioridad media';
    case 'baja':
      return 'Prioridad baja';
  }
}

export function statusLabel(status: TaskStatus): string {
  switch (status) {
    case 'pendiente':
      return 'Pendiente';
    case 'en_progreso':
      return 'En progreso';
    case 'completada':
      return 'Completada';
  }
}

export function generateBitacoraMarkdown(
  meeting: Meeting,
  tasks: TaskItem[],
  useTranslation = false
): string {
  const tr = useTranslation && meeting.translation ? meeting.translation : null;
  const title = tr ? tr.title : meeting.title;
  const summary = tr ? tr.executiveSummary : meeting.executiveSummary;
  const decisions = tr ? tr.decisions : meeting.decisions;
  const keyPoints = tr ? tr.keyPoints : meeting.keyPoints;

  const lines: string[] = [
    `# Bitácora de Reunión: ${title}`,
    '',
    `- Fecha: ${formatFullDateTime(meeting.date)}`,
    `- Área / Proyecto: ${meeting.department}`,
    `- Duración: ${formatMinutesLabel(meeting.durationSeconds)}`,
    `- Idioma del documento: ${tr ? tr.targetLanguageLabel : meeting.language}`,
    `- Participantes: ${meeting.participants.length > 0 ? meeting.participants.join(', ') : 'No especificados'}`,
    '',
  ];

  if (meeting.agenda) {
    lines.push('## Agenda', '', meeting.agenda, '');
  }

  lines.push(
    '## Resumen Ejecutivo',
    '',
    summary || 'Aún no se ha generado el resumen ejecutivo.',
    ''
  );

  lines.push('## Puntos Clave', '');
  if (keyPoints.length === 0) {
    lines.push('No se han registrado puntos clave.');
  } else {
    keyPoints.forEach((kp, idx) => {
      lines.push(`${idx + 1}. **${kp.topic}**: ${kp.summary}`);
    });
  }
  lines.push('');

  lines.push('## Acuerdos y Decisiones', '');
  if (decisions.length === 0) {
    lines.push('No se han registrado decisiones.');
  } else {
    decisions.forEach((d) => {
      lines.push(`- ${d}`);
    });
  }
  lines.push('');

  lines.push('## Tareas Pendientes y Seguimiento', '');
  if (tasks.length === 0) {
    lines.push('No hay tareas asociadas a esta sesión.');
  } else {
    tasks.forEach((task) => {
      const translatedTitle = tr?.tasks.find((t) => t.id === task.id)?.title;
      const checkbox = task.status === 'completada' ? '[x]' : '[ ]';
      lines.push(
        `- ${checkbox} ${translatedTitle || task.title} — Responsable: ${task.assignee} | ${priorityLabel(task.priority)} | Fecha: ${task.dueDate || 'Sin fecha'}`
      );
    });
  }
  lines.push('');

  lines.push('## Registro Cronológico de Intervenciones', '');
  if (meeting.entries.length === 0) {
    lines.push('Sin intervenciones registradas.');
  } else {
    meeting.entries.forEach((entry) => {
      const translatedEntry = tr?.entries.find((e) => e.id === entry.id)?.text;
      lines.push(`[${entry.timestamp}] **${entry.speaker}**: ${translatedEntry || entry.text}`);
    });
  }

  return lines.join('\n');
}

export const SUPPORTED_LANGUAGES = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'Inglés' },
  { code: 'pt', label: 'Portugués' },
  { code: 'fr', label: 'Francés' },
  { code: 'de', label: 'Alemán' },
  { code: 'it', label: 'Italiano' },
  { code: 'ja', label: 'Japonés' },
  { code: 'zh', label: 'Chino mandarín' },
];

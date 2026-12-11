import { useEffect, useRef, useState } from 'react';
import {
  Languages,
  Copy,
  Download,
  Printer,
  Upload,
  Check,
  FileAudio,
  AlertTriangle,
} from 'lucide-react';
import { Modal } from './Modal';
import type {
  Meeting,
  MeetingTranslation,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types';
import {
  SUPPORTED_LANGUAGES,
  generateBitacoraMarkdown,
} from '../utils/formatters';
import { transcribeAudioFileApi, translateMeetingApi } from '../services/api';

/* ============================================================================
 * 1. NEW MEETING MODAL
 * ========================================================================== */
interface NewMeetingModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    department: string;
    participants: string[];
    agenda: string;
    language: string;
    languageCode: string;
    initialTranscript?: string;
    autoAnalyze?: boolean;
  }) => void;
}

export function NewMeetingModal({ open, onClose, onCreate }: NewMeetingModalProps) {
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Producto e Ingeniería');
  const [participantsText, setParticipantsText] = useState('');
  const [agenda, setAgenda] = useState('');
  const [languageCode, setLanguageCode] = useState('es');
  const [initialTranscript, setInitialTranscript] = useState('');
  const [autoAnalyze, setAutoAnalyze] = useState(true);

  useEffect(() => {
    if (open) {
      setTitle('');
      setDepartment('Producto e Ingeniería');
      setParticipantsText('');
      setAgenda('');
      setLanguageCode('es');
      setInitialTranscript('');
      setAutoAnalyze(true);
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const langObj =
      SUPPORTED_LANGUAGES.find((l) => l.code === languageCode) || SUPPORTED_LANGUAGES[0];
    const participants = participantsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onCreate({
      title: title.trim(),
      department: department.trim() || 'General',
      participants,
      agenda: agenda.trim(),
      language: langObj.label,
      languageCode: langObj.code,
      initialTranscript: initialTranscript.trim() || undefined,
      autoAnalyze: Boolean(initialTranscript.trim()) && autoAnalyze,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva sesión de reunión"
      subtitle="Configura los datos base para iniciar la toma de notas en vivo o pegar una transcripción."
      maxWidthClass="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="new-meeting-form"
            disabled={!title.trim()}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Crear reunión
          </button>
        </>
      }
    >
      <form id="new-meeting-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Título de la reunión
          </label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Revisión trimestral de arquitectura y entregas"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Área o proyecto
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Ej. Operaciones"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Idioma principal
            </label>
            <select
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Participantes (separados por coma)
          </label>
          <input
            type="text"
            value={participantsText}
            onChange={(e) => setParticipantsText(e.target.value)}
            placeholder="Ej. Valeria Mendoza, Carlos Ríos, Andrés Salazar"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Objetivo o agenda (opcional)
          </label>
          <textarea
            rows={2}
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            placeholder="Define los temas centrales que se discutirán en la sesión..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 resize-none"
          />
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Pegar transcripción o notas previas (opcional, en cualquier idioma)
          </label>
          <textarea
            rows={3}
            value={initialTranscript}
            onChange={(e) => setInitialTranscript(e.target.value)}
            placeholder="Pega aquí texto de una llamada existente (por línea) para generar la bitácora al instante..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 resize-y"
          />
          {initialTranscript.trim() && (
            <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAnalyze}
                onChange={(e) => setAutoAnalyze(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Extraer puntos clave y tareas automáticamente al crear
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}

/* ============================================================================
 * 2. TRANSLATE BITÁCORA MODAL
 * ========================================================================== */
interface TranslateModalProps {
  open: boolean;
  onClose: () => void;
  meeting: Meeting | null;
  meetingTasks: TaskItem[];
  onSaveTranslation: (meetingId: string, translation: MeetingTranslation) => void;
  onToast: (title: string, description?: string, variant?: 'success' | 'info' | 'warning' | 'error') => void;
}

export function TranslateModal({
  open,
  onClose,
  meeting,
  meetingTasks,
  onSaveTranslation,
  onToast,
}: TranslateModalProps) {
  const [targetCode, setTargetCode] = useState('es');
  const [isTranslating, setIsTranslating] = useState(false);
  const [preview, setPreview] = useState<MeetingTranslation | null>(null);

  useEffect(() => {
    if (open && meeting) {
      // If meeting is already in Spanish, suggest English by default; otherwise suggest Spanish
      setTargetCode(meeting.languageCode === 'es' ? 'en' : 'es');
      setPreview(meeting.translation ?? null);
    }
  }, [open, meeting?.id]);

  const handleTranslate = async () => {
    if (!meeting) return;
    const langObj =
      SUPPORTED_LANGUAGES.find((l) => l.code === targetCode) || SUPPORTED_LANGUAGES[0];
    setIsTranslating(true);
    try {
      const result = await translateMeetingApi(
        meeting,
        meetingTasks,
        langObj.code,
        langObj.label
      );
      setPreview(result);
      onSaveTranslation(meeting.id, result);
      onToast(
        'Traducción completada',
        `La bitácora fue traducida a ${langObj.label} y está disponible en vista comparativa.`,
        'success'
      );
    } catch (err) {
      onToast(
        'Error al traducir',
        err instanceof Error ? err.message : 'No se pudo completar la traducción.',
        'error'
      );
    } finally {
      setIsTranslating(false);
    }
  };

  if (!meeting) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Traducción multilingüe de bitácora"
      subtitle={`Idioma detectado del documento original: ${meeting.language}. Traduce el resumen, puntos clave, decisiones, tareas y transcripción completa.`}
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={isTranslating}
            onClick={handleTranslate}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Languages className="h-4 w-4" />
            {isTranslating ? 'Traduciendo...' : 'Traducir ahora'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-900 dark:text-slate-100">Origen:</span>{' '}
            {meeting.language}
          </div>
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>Traducir a:</span>
            <select
              value={targetCode}
              onChange={(e) => setTargetCode(e.target.value)}
              disabled={isTranslating}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isTranslating ? (
          <div className="space-y-3 py-6 animate-pulse">
            <div className="h-4 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3 w-5/6 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        ) : preview ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Original ({meeting.language})
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {meeting.title}
                </p>
                {meeting.executiveSummary && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {meeting.executiveSummary}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                  Traducción ({preview.targetLanguageLabel})
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {preview.title}
                </p>
                {preview.executiveSummary && (
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {preview.executiveSummary}
                  </p>
                )}
              </div>
            </div>

            {preview.entries.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                  Vista previa de intervenciones traducidas ({preview.entries.length})
                </h4>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 px-4">
                  {meeting.entries.map((orig) => {
                    const trText = preview.entries.find((e) => e.id === orig.id)?.text;
                    return (
                      <div key={orig.id} className="py-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                          <span className="font-mono mr-1.5">{orig.timestamp}</span>
                          {orig.text}
                        </p>
                        <p className="text-slate-900 dark:text-slate-100 leading-relaxed">
                          {trText || orig.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Selecciona el idioma destino y pulsa «Traducir ahora» para generar la versión traducida sin alterar el registro original.
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ============================================================================
 * 3. TASK CREATE / EDIT MODAL
 * ========================================================================== */
interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  task: TaskItem | null;
  defaultMeetingId: string;
  meetings: Meeting[];
  onSave: (payload: {
    id?: string;
    meetingId: string;
    title: string;
    assignee: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: string;
  }) => void;
}

export function TaskModal({
  open,
  onClose,
  task,
  defaultMeetingId,
  meetings,
  onSave,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('media');
  const [status, setStatus] = useState<TaskStatus>('pendiente');
  const [dueDate, setDueDate] = useState('');
  const [meetingId, setMeetingId] = useState(defaultMeetingId);

  useEffect(() => {
    if (open) {
      if (task) {
        setTitle(task.title);
        setAssignee(task.assignee);
        setPriority(task.priority);
        setStatus(task.status);
        setDueDate(task.dueDate);
        setMeetingId(task.meetingId);
      } else {
        setTitle('');
        setAssignee('');
        setPriority('media');
        setStatus('pendiente');
        setDueDate('');
        setMeetingId(defaultMeetingId || meetings[0]?.id || '');
      }
    }
  }, [open, task, defaultMeetingId, meetings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: task?.id,
      meetingId,
      title: title.trim(),
      assignee: assignee.trim() || 'Por asignar',
      priority,
      status,
      dueDate,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Editar tarea pendiente' : 'Nueva tarea pendiente'}
      subtitle="Asigna responsables, prioridad y fecha límite para seguimiento en el panel de productividad."
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="task-form"
            disabled={!title.trim()}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {task ? 'Guardar cambios' : 'Crear tarea'}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Descripción de la tarea
          </label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Enviar propuesta comercial revisada al comité"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Responsable
            </label>
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="Ej. Lucía Paredes"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Fecha límite
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Prioridad
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <option value="alta">Prioridad alta</option>
              <option value="media">Prioridad media</option>
              <option value="baja">Prioridad baja</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Estado
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <option value="pendiente">Pendiente</option>
              <option value="en_progreso">En progreso</option>
              <option value="completada">Completada</option>
            </select>
          </div>
        </div>

        {meetings.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Reunión asociada
            </label>
            <select
              value={meetingId}
              onChange={(e) => setMeetingId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </form>
    </Modal>
  );
}

/* ============================================================================
 * 4. EXPORT BITÁCORA MODAL
 * ========================================================================== */
interface ExportBitacoraModalProps {
  open: boolean;
  onClose: () => void;
  meeting: Meeting | null;
  meetingTasks: TaskItem[];
  onToast: (title: string, description?: string, variant?: 'success' | 'info' | 'warning' | 'error') => void;
}

export function ExportBitacoraModal({
  open,
  onClose,
  meeting,
  meetingTasks,
  onToast,
}: ExportBitacoraModalProps) {
  const [useTranslation, setUseTranslation] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setUseTranslation(Boolean(meeting?.translation));
      setCopied(false);
    }
  }, [open, meeting?.id]);

  if (!meeting) return null;

  const markdown = generateBitacoraMarkdown(meeting, meetingTasks, useTranslation);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      onToast('Bitácora copiada', 'El documento en formato Markdown está en tu portapapeles.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('No se pudo copiar', 'Selecciona el texto manualmente para copiarlo.', 'warning');
    }
  };

  const handleDownload = (ext: 'md' | 'txt') => {
    const slug = meeting.title
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/(^-|-$)/g, '');
    const blob = new Blob([markdown], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bitacora-${slug || 'reunion'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Archivo descargado', `Se descargó la bitácora en formato .${ext}.`, 'success');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Exportar bitácora ejecutiva"
      subtitle="Copia, descarga o imprime el acta estructurada con puntos clave, acuerdos y tareas."
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex flex-wrap items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copiado' : 'Copiar texto'}
            </button>
            <button
              type="button"
              onClick={() => handleDownload('md')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar .md
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {meeting.translation && (
          <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5">
            <span className="text-xs text-slate-600 dark:text-slate-400">Versión del documento</span>
            <div className="inline-flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setUseTranslation(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  !useTranslation
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Original ({meeting.language})
              </button>
              <button
                type="button"
                onClick={() => setUseTranslation(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  useTranslation
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Traducción ({meeting.translation.targetLanguageLabel})
              </button>
            </div>
          </div>
        )}

        <pre className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">
          {markdown}
        </pre>
      </div>
    </Modal>
  );
}

/* ============================================================================
 * 5. UPLOAD AUDIO FOR TRANSCRIPTION MODAL
 * ========================================================================== */
interface UploadAudioModalProps {
  open: boolean;
  onClose: () => void;
  onInsertTranscript: (transcript: string, speaker: string) => void;
  onToast: (title: string, description?: string, variant?: 'success' | 'info' | 'warning' | 'error') => void;
}

export function UploadAudioModal({
  open,
  onClose,
  onInsertTranscript,
  onToast,
}: UploadAudioModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [speaker, setSpeaker] = useState('Grabación importada');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [resultText, setResultText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setSpeaker('Grabación importada');
      setIsTranscribing(false);
      setResultText('');
    }
  }, [open]);

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      onToast(
        'Archivo demasiado grande',
        'El tamaño máximo permitido para transcripción directa es de 15 MB.',
        'warning'
      );
      return;
    }
    setSelectedFile(file);
    setResultText('');
  };

  const handleTranscribe = async () => {
    if (!selectedFile) return;
    setIsTranscribing(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          const commaIdx = dataUrl.indexOf(',');
          resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
        };
        reader.onerror = () => reject(new Error('No se pudo leer el archivo de audio.'));
        reader.readAsDataURL(selectedFile);
      });

      const mimeType = selectedFile.type || 'audio/mp3';
      const transcript = await transcribeAudioFileApi(base64, mimeType);
      setResultText(transcript);
      onToast(
        'Audio transcrito',
        'Revisa el texto generado e insértalo en tu bitácora.',
        'success'
      );
    } catch (err) {
      onToast(
        'Error al transcribir audio',
        err instanceof Error ? err.message : 'Verifica el formato del archivo e intenta nuevamente.',
        'error'
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleInsert = () => {
    if (!resultText.trim()) return;
    onInsertTranscript(resultText.trim(), speaker.trim() || 'Grabación importada');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transcribir grabación de reunión"
      subtitle="Sube un archivo de audio (MP3, WAV, WEBM, M4A) para convertirlo automáticamente en texto e incorporarlo a la bitácora."
      maxWidthClass="max-w-xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          {!resultText ? (
            <button
              type="button"
              disabled={!selectedFile || isTranscribing}
              onClick={handleTranscribe}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {isTranscribing ? 'Transcribiendo...' : 'Transcribir audio'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleInsert}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer"
            >
              Añadir a la bitácora
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div
          onClick={() => inputRef.current?.click()}
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 px-6 py-8 text-center cursor-pointer hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
        >
          <input
            ref={inputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
          />
          <FileAudio className="h-7 w-7 text-slate-400" />
          {selectedFile ? (
            <div className="mt-2">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {selectedFile.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Selecciona un archivo de audio
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                MP3, WAV, M4A, OGG o WEBM hasta 15 MB
              </p>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Etiqueta de orador o fuente
          </label>
          <input
            type="text"
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        {resultText && (
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Transcripción obtenida (editable antes de insertar)
            </label>
            <textarea
              rows={6}
              value={resultText}
              onChange={(e) => setResultText(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ============================================================================
 * 6. CONFIRM DIALOG MODAL (replaces window.confirm)
 * ========================================================================== */
interface ConfirmDialogModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

export function ConfirmDialogModal({
  open,
  onClose,
  title,
  description,
  confirmLabel = 'Eliminar',
  onConfirm,
}: ConfirmDialogModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors cursor-pointer"
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{description}</p>
      </div>
    </Modal>
  );
}

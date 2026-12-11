import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Mic,
  Square,
  Send,
  Languages,
  Download,
  RefreshCw,
  Upload,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Clock,
  FileText,
  SlidersHorizontal,
  Edit3,
} from 'lucide-react';
import type { Meeting, TaskItem, TranscriptEntry } from '../types';
import { useLiveTranscription } from '../hooks/useLiveTranscription';
import {
  formatDuration,
  formatShortDate,
  priorityLabel,
  SUPPORTED_LANGUAGES,
} from '../utils/formatters';

interface LiveMeetingStudioProps {
  meeting: Meeting | null;
  tasks: TaskItem[];
  isAnalyzing: boolean;
  onCreateNewMeeting: () => void;
  onAddEntry: (meetingId: string, entry: Omit<TranscriptEntry, 'id' | 'createdAt'>) => void;
  onDeleteEntry: (meetingId: string, entryId: string) => void;
  onUpdateDuration: (meetingId: string, durationSeconds: number) => void;
  onAnalyzeMeeting: (meeting: Meeting) => Promise<void>;
  onFinishMeeting: (meetingId: string) => void;
  onOpenTranslateModal: () => void;
  onOpenExportModal: () => void;
  onOpenUploadAudioModal: () => void;
  onOpenTaskModal: (task?: TaskItem) => void;
  onToggleTaskStatus: (taskId: string) => void;
  onUpdateExecutiveSummary: (meetingId: string, summary: string) => void;
  onAddKeyPoint: (meetingId: string, topic: string, summary: string) => void;
  onAddDecision: (meetingId: string, decision: string) => void;
  onDeleteKeyPoint: (meetingId: string, keyPointId: string) => void;
  onDeleteDecision: (meetingId: string, index: number) => void;
  onToast: (title: string, description?: string, variant?: 'success' | 'info' | 'warning' | 'error') => void;
}

type ViewMode = 'original' | 'traduccion' | 'comparada';
type RightPanelTab = 'resumen' | 'puntos' | 'tareas';

export function LiveMeetingStudio({
  meeting,
  tasks,
  isAnalyzing,
  onCreateNewMeeting,
  onAddEntry,
  onDeleteEntry,
  onUpdateDuration,
  onAnalyzeMeeting,
  onFinishMeeting,
  onOpenTranslateModal,
  onOpenExportModal,
  onOpenUploadAudioModal,
  onOpenTaskModal,
  onToggleTaskStatus,
  onUpdateExecutiveSummary,
  onAddKeyPoint,
  onAddDecision,
  onDeleteKeyPoint,
  onDeleteDecision,
  onToast,
}: LiveMeetingStudioProps) {
  const [noteInput, setNoteInput] = useState('');
  const [activeSpeaker, setActiveSpeaker] = useState('');
  const [captureLang, setCaptureLang] = useState('auto');
  const [autoAnalyzeOnStop, setAutoAnalyzeOnStop] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('original');
  const [rightTab, setRightTab] = useState<RightPanelTab>('resumen');
  const [elapsedSeconds, setElapsedSeconds] = useState(meeting?.durationSeconds ?? 0);
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [decisionInput, setDecisionInput] = useState('');
  const [kpTopic, setKpTopic] = useState('');
  const [kpSummary, setKpSummary] = useState('');

  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const elapsedRef = useRef(elapsedSeconds);
  const meetingRef = useRef(meeting);
  const speakerRef = useRef(activeSpeaker);

  useEffect(() => {
    meetingRef.current = meeting;
    if (meeting) {
      setElapsedSeconds(meeting.durationSeconds);
      elapsedRef.current = meeting.durationSeconds;
      if (meeting.participants.length > 0 && !meeting.participants.includes(activeSpeaker)) {
        setActiveSpeaker(meeting.participants[0]);
      } else if (meeting.participants.length === 0) {
        setActiveSpeaker('Participante');
      }
      if (!meeting.translation && viewMode !== 'original') {
        setViewMode('original');
      }
    }
  }, [meeting?.id]);

  useEffect(() => {
    speakerRef.current = activeSpeaker || 'Participante';
  }, [activeSpeaker]);

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  const handleFinalTranscript = useCallback(
    (text: string) => {
      const currentMeeting = meetingRef.current;
      if (!currentMeeting) return;
      onAddEntry(currentMeeting.id, {
        timestamp: formatDuration(elapsedRef.current),
        speaker: speakerRef.current || 'Orador',
        text,
        source: 'voz',
      });
    },
    [onAddEntry]
  );

  const handleTranscriptionError = useCallback(
    (message: string) => {
      onToast('Transcripción interrumpida', message, 'error');
    },
    [onToast]
  );

  const handleTranscriptionReady = useCallback(() => {
    onToast(
      'Captura en vivo activa',
      'Escuchando audio del micrófono y transcribiendo automáticamente en la bitácora.',
      'info'
    );
  }, [onToast]);

  const {
    isRecording,
    isConnecting,
    interimText,
    audioLevel,
    startRecording,
    stopRecording,
  } = useLiveTranscription({
    languageCode: captureLang,
    onFinalTranscript: handleFinalTranscript,
    onError: handleTranscriptionError,
    onReady: handleTranscriptionReady,
  });

  // Increment live session clock while recording
  useEffect(() => {
    if (!isRecording || !meeting) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next % 5 === 0) {
          onUpdateDuration(meeting.id, next);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRecording, meeting, onUpdateDuration]);

  // Scroll ONLY the inner transcript container (never hijack outer page scroll)
  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [meeting?.entries.length, interimText]);

  const handleStopAndSync = async () => {
    stopRecording();
    if (!meeting) return;
    onUpdateDuration(meeting.id, elapsedRef.current);
    onToast('Grabación detenida', 'La duración y las notas fueron guardadas.', 'info');
    if (autoAnalyzeOnStop && meeting.entries.length > 0) {
      await onAnalyzeMeeting(meeting);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!meeting) return;
    const trimmed = noteInput.trim();
    if (!trimmed) return;

    onAddEntry(meeting.id, {
      timestamp: formatDuration(elapsedSeconds),
      speaker: activeSpeaker.trim() || 'Nota manual',
      text: trimmed,
      source: 'manual',
    });
    setNoteInput('');
  };

  const meetingTasks = useMemo(() => {
    if (!meeting) return [];
    return tasks.filter((t) => t.meetingId === meeting.id);
  }, [meeting, tasks]);

  if (!meeting) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-8 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <Mic className="h-6 w-6" />
        </div>
        <h2 className="mt-5 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Inicia tu primera reunión en tiempo real
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          Crea una sesión para transcribir por micrófono, registrar apuntes manuales, extraer automáticamente puntos clave y tareas pendientes o traducir la bitácora a otro idioma.
        </p>
        <button
          type="button"
          onClick={onCreateNewMeeting}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Crear nueva reunión
        </button>
      </div>
    );
  }

  const hasTranslation = Boolean(meeting.translation);
  const activeTranslation = meeting.translation;
  const showTranslated = viewMode === 'traduccion' && hasTranslation;
  const showSideBySide = viewMode === 'comparada' && hasTranslation;

  const displayedTitle = showTranslated && activeTranslation ? activeTranslation.title : meeting.title;
  const displayedSummary =
    showTranslated && activeTranslation ? activeTranslation.executiveSummary : meeting.executiveSummary;
  const displayedKeyPoints =
    showTranslated && activeTranslation ? activeTranslation.keyPoints : meeting.keyPoints;
  const displayedDecisions =
    showTranslated && activeTranslation ? activeTranslation.decisions : meeting.decisions;

  return (
    <div className="space-y-6">
      {/* Meeting Session Header & Live Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-300">{meeting.department}</span>
              <span aria-hidden="true">·</span>
              <span>{formatShortDate(meeting.date)}</span>
              <span aria-hidden="true">·</span>
              <span>Idioma: {meeting.language}</span>
              <span aria-hidden="true">·</span>
              <span>
                {meeting.status === 'en_vivo' ? 'Sesión activa' : 'Bitácora finalizada'}
              </span>
              {hasTranslation && activeTranslation && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-700 dark:text-blue-400 font-medium">
                    Traducción disponible ({activeTranslation.targetLanguageLabel})
                  </span>
                </>
              )}
            </div>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-snug">
              {displayedTitle}
            </h1>

            {meeting.agenda && (
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
                {meeting.agenda}
              </p>
            )}
          </div>

          {/* Primary Real-Time Recording Controls */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2">
              <Clock className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span className="font-mono text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {formatDuration(elapsedSeconds)}
              </span>
              {isRecording && (
                <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-800" aria-label="Nivel de micrófono">
                  {[0.25, 0.5, 0.75, 1].map((threshold, idx) => (
                    <span
                      key={idx}
                      className={`w-1 rounded-full transition-transform duration-75 ${
                        audioLevel >= threshold * 0.6
                          ? 'h-3.5 bg-red-600 dark:bg-red-500'
                          : 'h-1.5 bg-slate-300 dark:bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {!isRecording ? (
              <button
                type="button"
                disabled={isConnecting}
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Mic className="h-4 w-4" />
                {isConnecting ? 'Conectando...' : 'Dictar en vivo'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopAndSync}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Detener captura
              </button>
            )}
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isAnalyzing || meeting.entries.length === 0}
              onClick={() => onAnalyzeMeeting(meeting)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin text-blue-600' : ''}`} />
              {isAnalyzing ? 'Analizando bitácora...' : 'Extraer puntos y tareas'}
            </button>

            <button
              type="button"
              onClick={onOpenTranslateModal}
              disabled={meeting.entries.length === 0 && !meeting.executiveSummary}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Languages className="h-3.5 w-3.5" />
              Traducir idioma
            </button>

            <button
              type="button"
              onClick={onOpenUploadAudioModal}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              Subir audio
            </button>

            <button
              type="button"
              onClick={onOpenExportModal}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar bitácora
            </button>

            {meeting.status === 'en_vivo' && (
              <button
                type="button"
                onClick={() => {
                  if (isRecording) stopRecording();
                  onFinishMeeting(meeting.id);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Finalizar sesión
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Capture Language Hint */}
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Idioma voz:</span>
              <select
                value={captureLang}
                onChange={(e) => setCaptureLang(e.target.value)}
                disabled={isRecording}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              >
                <option value="auto">Detección automática</option>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoAnalyzeOnStop}
                onChange={(e) => setAutoAnalyzeOnStop(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="whitespace-nowrap">Auto-extraer al detener</span>
            </label>

            {/* Translation View Switcher (only shown if translation exists) */}
            {hasTranslation && (
              <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {(['original', 'traduccion', 'comparada'] as ViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      viewMode === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {mode === 'original'
                      ? 'Original'
                      : mode === 'traduccion'
                      ? activeTranslation?.targetLanguageLabel
                      : 'Comparativa'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Live Transcript (left) + Structured Bitácora & Tasks (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Real-Time Transcript & Note Composer */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Registro cronológico en tiempo real
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {meeting.entries.length}{' '}
                {meeting.entries.length === 1 ? 'intervención registrada' : 'intervenciones registradas'}
                {isRecording ? ' · Transcripción por voz activa' : ''}
              </p>
            </div>

            {meeting.participants.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate max-w-xs">
                {meeting.participants.join(', ')}
              </div>
            )}
          </div>

          {/* Scrollable Transcript Feed */}
          <div
            ref={feedContainerRef}
            className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[540px] overflow-y-auto px-6"
          >
            {meeting.entries.length === 0 && !interimText ? (
              <div className="py-16 text-center">
                <FileText className="h-8 w-8 text-slate-300 dark:text-slate-700 mx-auto" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                  La bitácora aún no tiene intervenciones
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Pulsa «Dictar en vivo» para transcribir con tu micrófono, sube un archivo de audio o escribe una nota manual en el campo inferior.
                </p>
              </div>
            ) : (
              meeting.entries.map((entry) => {
                const translatedEntry = activeTranslation?.entries.find((e) => e.id === entry.id)?.text;
                return (
                  <div key={entry.id} className="group py-4 flex items-start gap-4">
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-400 dark:text-slate-500 pt-0.5 shrink-0 w-12">
                      {entry.timestamp}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {entry.speaker}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {entry.source === 'voz'
                            ? 'Transcripción en vivo'
                            : entry.source === 'archivo'
                            ? 'Audio importado'
                            : 'Nota manual'}
                        </span>
                      </div>

                      {showSideBySide && translatedEntry ? (
                        <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                            {entry.text}
                          </p>
                          <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                            {translatedEntry}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          {showTranslated && translatedEntry ? translatedEntry : entry.text}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(meeting.id, entry.id)}
                      aria-label="Eliminar intervención"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 rounded-md p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}

            {/* Live Interim Transcript Preview */}
            {interimText && (
              <div className="py-4 flex items-start gap-4 bg-blue-50/40 dark:bg-blue-950/20 -mx-6 px-6">
                <span className="font-mono text-xs font-medium tabular-nums text-blue-600 dark:text-blue-400 pt-0.5 shrink-0 w-12">
                  {formatDuration(elapsedSeconds)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-blue-800 dark:text-blue-300">
                      {activeSpeaker || 'Orador'}
                    </span>
                    <span aria-hidden="true" className="text-blue-300 dark:text-blue-700">
                      ·
                    </span>
                    <span className="text-blue-600 dark:text-blue-400">Transcribiendo en curso...</span>
                  </div>
                  <p className="mt-1 text-sm italic text-slate-700 dark:text-slate-300 leading-relaxed">
                    {interimText}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Manual Note Composer */}
          <form
            onSubmit={handleManualSubmit}
            className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={activeSpeaker}
                onChange={(e) => setActiveSpeaker(e.target.value)}
                placeholder="Orador"
                aria-label="Nombre del orador"
                list="meeting-participants-list"
                className="sm:w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
              <datalist id="meeting-participants-list">
                {meeting.participants.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>

              <div className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Añade una nota, acuerdo o comentario en tiempo real..."
                  aria-label="Contenido de la nota"
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  Registrar
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Right Column: Structured Intelligence (Summary, Key Points, Decisions, Tasks) */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setRightTab('resumen')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === 'resumen'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Bitácora
              </button>
              <button
                type="button"
                onClick={() => setRightTab('puntos')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === 'puntos'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Puntos clave ({displayedKeyPoints.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('tareas')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === 'tareas'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Tareas ({meetingTasks.length})
              </button>
            </div>
          </div>

          <div className="p-6 max-h-[600px] overflow-y-auto">
            {isAnalyzing ? (
              <div className="space-y-4 animate-pulse py-4">
                <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="space-y-2">
                  <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-3 w-5/6 rounded bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-3 w-4/6 rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
                <div className="pt-4 h-4 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="space-y-2.5">
                  <div className="h-12 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                  <div className="h-12 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                </div>
              </div>
            ) : rightTab === 'resumen' ? (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Resumen ejecutivo
                    </h3>
                    {!showTranslated && !isEditingSummary && (
                      <button
                        type="button"
                        onClick={() => {
                          setSummaryDraft(meeting.executiveSummary);
                          setIsEditingSummary(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        Editar
                      </button>
                    )}
                  </div>

                  {isEditingSummary && !showTranslated ? (
                    <div className="mt-2 space-y-2.5">
                      <textarea
                        rows={4}
                        value={summaryDraft}
                        onChange={(e) => setSummaryDraft(e.target.value)}
                        placeholder="Redacta el resumen ejecutivo de la reunión..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingSummary(false)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateExecutiveSummary(meeting.id, summaryDraft.trim());
                            setIsEditingSummary(false);
                          }}
                          className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
                        >
                          Guardar
                        </button>
                      </div>
                    </div>
                  ) : displayedSummary ? (
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {displayedSummary}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      Registra intervenciones y pulsa «Extraer puntos y tareas» o edita manualmente el resumen ejecutivo.
                    </p>
                  )}
                </div>

                <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Acuerdos y decisiones
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {displayedDecisions.length} registros
                    </span>
                  </div>

                  {displayedDecisions.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Sin decisiones registradas todavía.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {displayedDecisions.map((dec, idx) => (
                        <li
                          key={idx}
                          className="group flex items-start justify-between gap-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                        >
                          <span className="flex items-start gap-2.5">
                            <span className="font-mono text-xs text-slate-400 dark:text-slate-500 pt-0.5 tabular-nums">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span>{dec}</span>
                          </span>
                          {!showTranslated && (
                            <button
                              type="button"
                              onClick={() => onDeleteDecision(meeting.id, idx)}
                              aria-label="Eliminar decisión"
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-opacity cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {!showTranslated && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!decisionInput.trim()) return;
                        onAddDecision(meeting.id, decisionInput);
                        setDecisionInput('');
                      }}
                      className="mt-4 flex gap-2"
                    >
                      <input
                        type="text"
                        value={decisionInput}
                        onChange={(e) => setDecisionInput(e.target.value)}
                        placeholder="Agregar acuerdo o decisión..."
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                      />
                      <button
                        type="submit"
                        disabled={!decisionInput.trim()}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        Añadir
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : rightTab === 'puntos' ? (
              <div className="space-y-5">
                {displayedKeyPoints.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Aún no se han registrado puntos clave
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Extrae los puntos automáticamente o agrégalos de forma manual abajo.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {displayedKeyPoints.map((kp, index) => (
                      <div key={kp.id} className="group py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {String(index + 1).padStart(2, '0')}. {kp.topic}
                          </h4>
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                            {kp.summary}
                          </p>
                        </div>
                        {!showTranslated && (
                          <button
                            type="button"
                            onClick={() => onDeleteKeyPoint(meeting.id, kp.id)}
                            aria-label="Eliminar punto clave"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-opacity cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {!showTranslated && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!kpTopic.trim() || !kpSummary.trim()) return;
                      onAddKeyPoint(meeting.id, kpTopic, kpSummary);
                      setKpTopic('');
                      setKpSummary('');
                    }}
                    className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <input
                      type="text"
                      value={kpTopic}
                      onChange={(e) => setKpTopic(e.target.value)}
                      placeholder="Tema del punto clave"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={kpSummary}
                        onChange={(e) => setKpSummary(e.target.value)}
                        placeholder="Síntesis breve del punto discutido..."
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                      />
                      <button
                        type="submit"
                        disabled={!kpTopic.trim() || !kpSummary.trim()}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        Añadir
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {meetingTasks.filter((t) => t.status === 'completada').length} de{' '}
                    {meetingTasks.length} completadas
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenTaskModal()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Añadir tarea
                  </button>
                </div>

                {meetingTasks.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No hay tareas pendientes asociadas
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Extrae compromisos desde las notas o crea una tarea manual.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {meetingTasks.map((task) => {
                      const translatedTitle =
                        showTranslated && activeTranslation
                          ? activeTranslation.tasks.find((t) => t.id === task.id)?.title
                          : undefined;
                      const isDone = task.status === 'completada';
                      return (
                        <div key={task.id} className="group py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleTaskStatus(task.id)}
                            aria-label={isDone ? 'Marcar como pendiente' : 'Marcar como completada'}
                            className="mt-0.5 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm font-medium leading-snug ${
                                isDone
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {translatedTitle || task.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span>{task.assignee}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  task.priority === 'alta'
                                    ? 'text-red-700 dark:text-red-400 font-medium'
                                    : task.priority === 'media'
                                    ? 'text-amber-700 dark:text-amber-400 font-medium'
                                    : 'text-slate-500 dark:text-slate-400'
                                }
                              >
                                {priorityLabel(task.priority)}
                              </span>
                              {task.dueDate && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{task.dueDate}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenTaskModal(task)}
                            aria-label="Editar tarea"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-opacity cursor-pointer shrink-0"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Floating Stop Recording Bar (always accessible while capturing audio) */}
      <AnimatePresence>
        {(isRecording || isConnecting) && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="region"
            aria-label="Controles flotantes de grabación en vivo"
            className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-40 flex items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-2.5 shadow-xl shadow-slate-950/15 dark:shadow-black/40"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex items-center gap-1"
                aria-label="Nivel de micrófono en vivo"
              >
                {[0.25, 0.5, 0.75, 1].map((threshold, idx) => (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-transform duration-75 ${
                      isRecording && audioLevel >= threshold * 0.6
                        ? 'h-4 bg-red-600 dark:bg-red-500'
                        : 'h-1.5 bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {isConnecting ? 'Conectando micrófono...' : 'Transcribiendo en vivo'}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatDuration(elapsedSeconds)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStopAndSync}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Detener captura
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

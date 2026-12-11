import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Mic,
  FileText,
  CheckSquare,
  Plus,
  Moon,
  Sun,
  Menu,
  X,
} from 'lucide-react';
import type {
  AppView,
  Meeting,
  MeetingTranslation,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ToastItem,
  ToastVariant,
  TranscriptEntry,
} from './types';
import { INITIAL_MEETINGS, INITIAL_TASKS } from './data/seedMeetings';
import { ProductivityDashboard } from './components/ProductivityDashboard';
import { LiveMeetingStudio } from './components/LiveMeetingStudio';
import { BitacorasView } from './components/BitacorasView';
import { TasksView } from './components/TasksView';
import { ToastContainer } from './components/ToastContainer';
import {
  ConfirmDialogModal,
  ExportBitacoraModal,
  NewMeetingModal,
  TaskModal,
  TranslateModal,
  UploadAudioModal,
} from './components/AppModals';
import { analyzeMeetingApi } from './services/api';
import { formatDuration } from './utils/formatters';

const STORAGE_MEETINGS_KEY = 'bitacora_meetings_v1';
const STORAGE_TASKS_KEY = 'bitacora_tasks_v1';
const STORAGE_THEME_KEY = 'bitacora_theme_v1';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [meetings, setMeetings] = useState<Meeting[]>(() =>
    loadFromStorage<Meeting[]>(STORAGE_MEETINGS_KEY, INITIAL_MEETINGS)
  );
  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    loadFromStorage<TaskItem[]>(STORAGE_TASKS_KEY, INITIAL_TASKS)
  );
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(() => {
    const initial = loadFromStorage<Meeting[]>(STORAGE_MEETINGS_KEY, INITIAL_MEETINGS);
    return initial[0]?.id ?? null;
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Async loading states
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Toast state
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modal states
  const [newMeetingModalOpen, setNewMeetingModalOpen] = useState(false);
  const [translateModalMeetingId, setTranslateModalMeetingId] = useState<string | null>(null);
  const [exportModalMeetingId, setExportModalMeetingId] = useState<string | null>(null);
  const [uploadAudioModalOpen, setUploadAudioModalOpen] = useState(false);
  const [taskModalState, setTaskModalState] = useState<{ open: boolean; task: TaskItem | null }>({
    open: false,
    task: null,
  });
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });

  // Sync theme with <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage error
    }
  }, [darkMode]);

  // Persist meetings & tasks
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEETINGS_KEY, JSON.stringify(meetings));
    } catch {
      // ignore
    }
  }, [meetings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (
      title: string,
      description?: string,
      variant: ToastVariant = 'info',
      action?: { label: string; onAction: () => void }
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: ToastItem = {
        id,
        title,
        description,
        variant,
        actionLabel: action?.label,
        onAction: action?.onAction,
      };
      setToasts((prev) => [...prev.slice(-3), item]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const activeMeeting = useMemo(
    () => meetings.find((m) => m.id === activeMeetingId) ?? null,
    [meetings, activeMeetingId]
  );

  const openPendingCount = useMemo(
    () => tasks.filter((t) => t.status !== 'completada').length,
    [tasks]
  );

  // Analyze meeting with Gemini and merge key points, decisions & tasks
  const handleAnalyzeMeeting = useCallback(
    async (meetingToAnalyze: Meeting) => {
      if (meetingToAnalyze.entries.length === 0) {
        addToast(
          'Sin contenido para analizar',
          'Registra al menos una nota o transcripción antes de extraer puntos clave.',
          'warning'
        );
        return;
      }

      setIsAnalyzing(true);
      try {
        const result = await analyzeMeetingApi(meetingToAnalyze, 'Español');

        setMeetings((prev) =>
          prev.map((m) => {
            if (m.id !== meetingToAnalyze.id) return m;
            return {
              ...m,
              language: result.detectedLanguage || m.language,
              languageCode: result.detectedLanguageCode || m.languageCode,
              executiveSummary: result.executiveSummary || m.executiveSummary,
              keyPoints: (result.keyPoints || []).map((kp, i) => ({
                id: `kp-${Date.now()}-${i}`,
                topic: kp.topic,
                summary: kp.summary,
              })),
              decisions: result.decisions || [],
              lastAnalyzedAt: new Date().toISOString(),
            };
          })
        );

        let addedTasksCount = 0;
        if (result.tasks && result.tasks.length > 0) {
          setTasks((prev) => {
            const existingTitles = new Set(
              prev
                .filter((t) => t.meetingId === meetingToAnalyze.id)
                .map((t) => t.title.trim().toLowerCase())
            );
            const newItems: TaskItem[] = [];
            for (const extracted of result.tasks) {
              const normalized = extracted.title.trim().toLowerCase();
              if (!normalized || existingTitles.has(normalized)) continue;
              existingTitles.add(normalized);
              const validPriority: TaskPriority =
                extracted.priority === 'alta' ||
                extracted.priority === 'media' ||
                extracted.priority === 'baja'
                  ? extracted.priority
                  : 'media';

              newItems.push({
                id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                meetingId: meetingToAnalyze.id,
                title: extracted.title.trim(),
                assignee: extracted.assignee?.trim() || 'Por asignar',
                priority: validPriority,
                status: 'pendiente',
                dueDate: extracted.dueDate || '',
                createdAt: new Date().toISOString(),
              });
            }
            addedTasksCount = newItems.length;
            return [...newItems, ...prev];
          });
        }

        addToast(
          'Bitácora actualizada',
          `Se extrajeron ${result.keyPoints?.length ?? 0} puntos clave, ${
            result.decisions?.length ?? 0
          } acuerdos y ${addedTasksCount} tareas nuevas.`,
          'success'
        );
      } catch (err) {
        addToast(
          'No se pudo analizar la reunión',
          err instanceof Error ? err.message : 'Intenta nuevamente en unos segundos.',
          'error'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [addToast]
  );

  // Create new meeting
  const handleCreateMeeting = useCallback(
    (payload: {
      title: string;
      department: string;
      participants: string[];
      agenda: string;
      language: string;
      languageCode: string;
      initialTranscript?: string;
      autoAnalyze?: boolean;
    }) => {
      const id = `mtg-${Date.now()}`;
      const nowIso = new Date().toISOString();

      const parsedEntries: TranscriptEntry[] = payload.initialTranscript
        ? payload.initialTranscript
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line, index) => {
              const colonMatch = line.match(/^([^:]{2,32}):\s+(.+)$/);
              return {
                id: `ent-${Date.now()}-${index}`,
                timestamp: formatDuration(index * 45),
                speaker: colonMatch
                  ? colonMatch[1].trim()
                  : payload.participants[0] || 'Participante',
                text: colonMatch ? colonMatch[2].trim() : line,
                source: 'manual',
                createdAt: nowIso,
              };
            })
        : [];

      const created: Meeting = {
        id,
        title: payload.title,
        department: payload.department,
        date: nowIso,
        durationSeconds: parsedEntries.length > 0 ? parsedEntries.length * 45 : 0,
        status: 'en_vivo',
        language: payload.language,
        languageCode: payload.languageCode,
        participants: payload.participants,
        agenda: payload.agenda,
        entries: parsedEntries,
        executiveSummary: '',
        keyPoints: [],
        decisions: [],
      };

      setMeetings((prev) => [created, ...prev]);
      setActiveMeetingId(id);
      setActiveView('live');
      addToast('Reunión creada', `«${created.title}» está lista para tomar notas.`, 'success');

      if (payload.autoAnalyze && parsedEntries.length > 0) {
        void handleAnalyzeMeeting(created);
      }
    },
    [addToast, handleAnalyzeMeeting]
  );

  const handleAddEntry = useCallback(
    (meetingId: string, entry: Omit<TranscriptEntry, 'id' | 'createdAt'>) => {
      const newEntry: TranscriptEntry = {
        ...entry,
        id: `ent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setMeetings((prev) =>
        prev.map((m) => (m.id === meetingId ? { ...m, entries: [...m.entries, newEntry] } : m))
      );
    },
    []
  );

  const handleDeleteEntry = useCallback(
    (meetingId: string, entryId: string) => {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId ? { ...m, entries: m.entries.filter((e) => e.id !== entryId) } : m
        )
      );
      addToast('Intervención eliminada', undefined, 'info');
    },
    [addToast]
  );

  const handleUpdateDuration = useCallback((meetingId: string, durationSeconds: number) => {
    setMeetings((prev) =>
      prev.map((m) => (m.id === meetingId ? { ...m, durationSeconds } : m))
    );
  }, []);

  const handleFinishMeeting = useCallback(
    (meetingId: string) => {
      setMeetings((prev) =>
        prev.map((m) => (m.id === meetingId ? { ...m, status: 'finalizada' } : m))
      );
      addToast(
        'Reunión finalizada',
        'La sesión se archivó en tu historial de bitácoras.',
        'success'
      );
    },
    [addToast]
  );

  const handleSaveTranslation = useCallback(
    (meetingId: string, translation: MeetingTranslation) => {
      setMeetings((prev) =>
        prev.map((m) => (m.id === meetingId ? { ...m, translation } : m))
      );
    },
    []
  );

  const handleUpdateExecutiveSummary = useCallback(
    (meetingId: string, executiveSummary: string) => {
      setMeetings((prev) =>
        prev.map((m) => (m.id === meetingId ? { ...m, executiveSummary } : m))
      );
      addToast('Resumen actualizado', 'Los cambios se guardaron en la bitácora.', 'success');
    },
    [addToast]
  );

  const handleAddKeyPoint = useCallback(
    (meetingId: string, topic: string, summary: string) => {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId
            ? {
                ...m,
                keyPoints: [
                  ...m.keyPoints,
                  { id: `kp-${Date.now()}`, topic: topic.trim(), summary: summary.trim() },
                ],
              }
            : m
        )
      );
      addToast('Punto clave añadido', topic.trim(), 'success');
    },
    [addToast]
  );

  const handleAddDecision = useCallback(
    (meetingId: string, decision: string) => {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId ? { ...m, decisions: [...m.decisions, decision.trim()] } : m
        )
      );
      addToast('Acuerdo registrado', undefined, 'success');
    },
    [addToast]
  );

  const handleDeleteKeyPoint = useCallback(
    (meetingId: string, keyPointId: string) => {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId
            ? { ...m, keyPoints: m.keyPoints.filter((kp) => kp.id !== keyPointId) }
            : m
        )
      );
      addToast('Punto clave eliminado', undefined, 'info');
    },
    [addToast]
  );

  const handleDeleteDecision = useCallback(
    (meetingId: string, index: number) => {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meetingId
            ? { ...m, decisions: m.decisions.filter((_, idx) => idx !== index) }
            : m
        )
      );
      addToast('Acuerdo eliminado', undefined, 'info');
    },
    [addToast]
  );

  const handleRequestDeleteMeeting = useCallback(
    (meeting: Meeting) => {
      setConfirmState({
        open: true,
        title: 'Eliminar bitácora',
        description: `Se eliminará permanentemente «${meeting.title}» junto con sus puntos clave y tareas asociadas. Esta acción no se puede deshacer.`,
        confirmLabel: 'Eliminar bitácora',
        onConfirm: () => {
          setMeetings((prev) => {
            const next = prev.filter((m) => m.id !== meeting.id);
            if (activeMeetingId === meeting.id) {
              setActiveMeetingId(next[0]?.id ?? null);
            }
            return next;
          });
          setTasks((prev) => prev.filter((t) => t.meetingId !== meeting.id));
          addToast('Bitácora eliminada', `Se eliminó «${meeting.title}».`, 'info');
        },
      });
    },
    [activeMeetingId, addToast]
  );

  // Task operations
  const handleToggleTaskStatus = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const prevStatus = target.status;
      const nextStatus: TaskStatus = prevStatus === 'completada' ? 'pendiente' : 'completada';

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
      );

      addToast(
        nextStatus === 'completada' ? 'Tarea completada' : 'Tarea reabierta',
        target.title,
        nextStatus === 'completada' ? 'success' : 'info',
        {
          label: 'Deshacer',
          onAction: () => {
            setTasks((prev) =>
              prev.map((t) => (t.id === taskId ? { ...t, status: prevStatus } : t))
            );
          },
        }
      );
    },
    [tasks, addToast]
  );

  const handleUpdateTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
      addToast('Estado actualizado', 'El progreso de la tarea se reflejó en el panel.', 'info');
    },
    [addToast]
  );

  const handleSaveTask = useCallback(
    (payload: {
      id?: string;
      meetingId: string;
      title: string;
      assignee: string;
      priority: TaskPriority;
      status: TaskStatus;
      dueDate: string;
    }) => {
      if (payload.id) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === payload.id
              ? {
                  ...t,
                  meetingId: payload.meetingId,
                  title: payload.title,
                  assignee: payload.assignee,
                  priority: payload.priority,
                  status: payload.status,
                  dueDate: payload.dueDate,
                }
              : t
          )
        );
        addToast('Tarea actualizada', payload.title, 'success');
      } else {
        const newTask: TaskItem = {
          id: `tsk-${Date.now()}`,
          meetingId: payload.meetingId,
          title: payload.title,
          assignee: payload.assignee,
          priority: payload.priority,
          status: payload.status,
          dueDate: payload.dueDate,
          createdAt: new Date().toISOString(),
        };
        setTasks((prev) => [newTask, ...prev]);
        addToast('Tarea creada', payload.title, 'success');
      }
    },
    [addToast]
  );

  const handleRequestDeleteTask = useCallback(
    (task: TaskItem) => {
      setConfirmState({
        open: true,
        title: 'Eliminar tarea',
        description: `¿Deseas eliminar el compromiso «${task.title}»?`,
        confirmLabel: 'Eliminar tarea',
        onConfirm: () => {
          setTasks((prev) => prev.filter((t) => t.id !== task.id));
          addToast('Tarea eliminada', task.title, 'info');
        },
      });
    },
    [addToast]
  );

  const handleSelectMeeting = useCallback((meetingId: string) => {
    setActiveMeetingId(meetingId);
    setActiveView('live');
    setMobileMenuOpen(false);
  }, []);

  const handleInsertUploadedAudioTranscript = useCallback(
    (transcript: string, speaker: string) => {
      if (!activeMeeting) return;
      const paragraphs = transcript
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
      const baseSec = activeMeeting.durationSeconds;

      paragraphs.forEach((p, idx) => {
        handleAddEntry(activeMeeting.id, {
          timestamp: formatDuration(baseSec + idx * 20),
          speaker,
          text: p,
          source: 'archivo',
        });
      });

      addToast(
        'Transcripción incorporada',
        `Se añadieron ${paragraphs.length} bloques a la bitácora.`,
        'success'
      );
    },
    [activeMeeting, handleAddEntry, addToast]
  );

  const breadcrumbLabel = useMemo(() => {
    switch (activeView) {
      case 'dashboard':
        return 'Panel de productividad';
      case 'live':
        return activeMeeting ? `Reunión en vivo / ${activeMeeting.title}` : 'Reunión en vivo';
      case 'bitacoras':
        return 'Archivo de bitácoras';
      case 'tareas':
        return 'Tareas pendientes';
    }
  }, [activeView, activeMeeting]);

  const translateModalMeeting = useMemo(
    () => meetings.find((m) => m.id === translateModalMeetingId) ?? null,
    [meetings, translateModalMeetingId]
  );

  const exportModalMeeting = useMemo(
    () => meetings.find((m) => m.id === exportModalMeetingId) ?? null,
    [meetings, exportModalMeetingId]
  );

  const navItems: { id: AppView; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'dashboard', label: 'Panel de control', icon: LayoutDashboard },
    { id: 'live', label: 'Reunión en vivo', icon: Mic },
    { id: 'bitacoras', label: 'Bitácoras', icon: FileText, count: meetings.length },
    { id: 'tareas', label: 'Tareas pendientes', icon: CheckSquare, count: openPendingCount },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Brand Wordmark (single clean element) */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveView('dashboard');
            setMobileMenuOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap cursor-pointer"
        >
          Bitácora
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="p-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Recent Meetings Shortcut List */}
      <div className="mt-4 px-4 flex-1 overflow-y-auto">
        <p className="px-3 text-xs font-medium text-slate-400 dark:text-slate-500 mb-2">
          Sesiones recientes
        </p>
        <div className="space-y-0.5">
          {meetings.slice(0, 5).map((m) => {
            const isSelected = activeView === 'live' && activeMeetingId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMeeting(m.id)}
                className={`w-full text-left rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer truncate block ${
                  isSelected
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme Toggle Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => setDarkMode((prev) => !prev)}
          className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {darkMode ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Contextual Top Bar */}
        <header className="no-print sticky top-0 z-20 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="hidden sm:inline shrink-0">Espacio de trabajo</span>
              <span className="hidden sm:inline shrink-0" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {breadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setNewMeetingModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva reunión
            </button>
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
          {activeView === 'dashboard' && (
            <ProductivityDashboard
              meetings={meetings}
              tasks={tasks}
              onSelectMeeting={handleSelectMeeting}
              onCreateNewMeeting={() => setNewMeetingModalOpen(true)}
              onToggleTaskStatus={handleToggleTaskStatus}
              onNavigateToTasks={() => setActiveView('tareas')}
              onNavigateToBitacoras={() => setActiveView('bitacoras')}
            />
          )}

          {activeView === 'live' && (
            <LiveMeetingStudio
              meeting={activeMeeting}
              tasks={tasks}
              isAnalyzing={isAnalyzing}
              onCreateNewMeeting={() => setNewMeetingModalOpen(true)}
              onAddEntry={handleAddEntry}
              onDeleteEntry={handleDeleteEntry}
              onUpdateDuration={handleUpdateDuration}
              onAnalyzeMeeting={handleAnalyzeMeeting}
              onFinishMeeting={handleFinishMeeting}
              onOpenTranslateModal={() => {
                if (activeMeeting) setTranslateModalMeetingId(activeMeeting.id);
              }}
              onOpenExportModal={() => {
                if (activeMeeting) setExportModalMeetingId(activeMeeting.id);
              }}
              onOpenUploadAudioModal={() => setUploadAudioModalOpen(true)}
              onOpenTaskModal={(task) =>
                setTaskModalState({ open: true, task: task ?? null })
              }
              onToggleTaskStatus={handleToggleTaskStatus}
              onUpdateExecutiveSummary={handleUpdateExecutiveSummary}
              onAddKeyPoint={handleAddKeyPoint}
              onAddDecision={handleAddDecision}
              onDeleteKeyPoint={handleDeleteKeyPoint}
              onDeleteDecision={handleDeleteDecision}
              onToast={addToast}
            />
          )}

          {activeView === 'bitacoras' && (
            <BitacorasView
              meetings={meetings}
              tasks={tasks}
              onSelectMeeting={handleSelectMeeting}
              onCreateNewMeeting={() => setNewMeetingModalOpen(true)}
              onTranslateMeeting={(id) => setTranslateModalMeetingId(id)}
              onExportMeeting={(id) => setExportModalMeetingId(id)}
              onRequestDeleteMeeting={handleRequestDeleteMeeting}
            />
          )}

          {activeView === 'tareas' && (
            <TasksView
              tasks={tasks}
              meetings={meetings}
              onToggleTaskStatus={handleToggleTaskStatus}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onOpenTaskModal={(task) =>
                setTaskModalState({ open: true, task: task ?? null })
              }
              onRequestDeleteTask={handleRequestDeleteTask}
              onSelectMeeting={handleSelectMeeting}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <NewMeetingModal
        open={newMeetingModalOpen}
        onClose={() => setNewMeetingModalOpen(false)}
        onCreate={handleCreateMeeting}
      />

      <TranslateModal
        open={Boolean(translateModalMeetingId)}
        onClose={() => setTranslateModalMeetingId(null)}
        meeting={translateModalMeeting}
        meetingTasks={tasks.filter((t) => t.meetingId === translateModalMeetingId)}
        onSaveTranslation={handleSaveTranslation}
        onToast={addToast}
      />

      <ExportBitacoraModal
        open={Boolean(exportModalMeetingId)}
        onClose={() => setExportModalMeetingId(null)}
        meeting={exportModalMeeting}
        meetingTasks={tasks.filter((t) => t.meetingId === exportModalMeetingId)}
        onToast={addToast}
      />

      <UploadAudioModal
        open={uploadAudioModalOpen}
        onClose={() => setUploadAudioModalOpen(false)}
        onInsertTranscript={handleInsertUploadedAudioTranscript}
        onToast={addToast}
      />

      <TaskModal
        open={taskModalState.open}
        onClose={() => setTaskModalState({ open: false, task: null })}
        task={taskModalState.task}
        defaultMeetingId={activeMeetingId || meetings[0]?.id || ''}
        meetings={meetings}
        onSave={handleSaveTask}
      />

      <ConfirmDialogModal
        open={confirmState.open}
        onClose={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
      />

      {/* Toast Notification Center */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

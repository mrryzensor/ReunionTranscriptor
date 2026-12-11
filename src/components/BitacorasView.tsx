import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Languages,
  Download,
  Trash2,
  ArrowRight,
  FileText,
} from 'lucide-react';
import type { Meeting, TaskItem } from '../types';
import { formatMinutesLabel, formatShortDate } from '../utils/formatters';

interface BitacorasViewProps {
  meetings: Meeting[];
  tasks: TaskItem[];
  onSelectMeeting: (meetingId: string) => void;
  onCreateNewMeeting: () => void;
  onTranslateMeeting: (meetingId: string) => void;
  onExportMeeting: (meetingId: string) => void;
  onRequestDeleteMeeting: (meeting: Meeting) => void;
}

export function BitacorasView({
  meetings,
  tasks,
  onSelectMeeting,
  onCreateNewMeeting,
  onTranslateMeeting,
  onExportMeeting,
  onRequestDeleteMeeting,
}: BitacorasViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | 'en_vivo' | 'finalizada'>('todas');
  const [departmentFilter, setDepartmentFilter] = useState('todas');

  const departments = useMemo(() => {
    return Array.from(new Set(meetings.map((m) => m.department))).sort();
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...meetings]
      .filter((m) => {
        if (statusFilter !== 'todas' && m.status !== statusFilter) return false;
        if (departmentFilter !== 'todas' && m.department !== departmentFilter) return false;
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.department.toLowerCase().includes(q) ||
          m.executiveSummary.toLowerCase().includes(q) ||
          m.participants.some((p) => p.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [meetings, search, statusFilter, departmentFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Archivo de bitácoras
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Consulta, traduce o exporta el historial completo de tus reuniones y acuerdos.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewMeeting}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Nueva bitácora
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, participante o resumen..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {(['todas', 'en_vivo', 'finalizada'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {status === 'todas' ? 'Todas' : status === 'en_vivo' ? 'Activas' : 'Finalizadas'}
              </button>
            ))}
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filtrar por área"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            <option value="todas">Todas las áreas</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bitácoras List */}
      {filteredMeetings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-16 text-center">
          <FileText className="h-8 w-8 text-slate-300 dark:text-slate-700 mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
            No se encontraron bitácoras con estos criterios
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Ajusta los filtros de búsqueda o registra una nueva reunión.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {filteredMeetings.map((meeting) => {
            const meetingTasks = tasks.filter((t) => t.meetingId === meeting.id);
            const completed = meetingTasks.filter((t) => t.status === 'completada').length;
            return (
              <article
                key={meeting.id}
                className="p-6 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {meeting.department}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatShortDate(meeting.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatMinutesLabel(meeting.durationSeconds)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {meeting.language}
                        {meeting.translation
                          ? ` / Traducida a ${meeting.translation.targetLanguageLabel}`
                          : ''}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectMeeting(meeting.id)}
                      className="mt-1.5 text-left text-lg font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      {meeting.title}
                    </button>

                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 max-w-3xl">
                      {meeting.executiveSummary ||
                        meeting.agenda ||
                        'Sesión sin resumen ejecutivo generado todavía.'}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{meeting.entries.length} intervenciones</span>
                      <span aria-hidden="true">·</span>
                      <span>{meeting.keyPoints.length} puntos clave</span>
                      <span aria-hidden="true">·</span>
                      <span>{meeting.decisions.length} decisiones</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {completed}/{meetingTasks.length} tareas completadas
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectMeeting(meeting.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Abrir estudio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onTranslateMeeting(meeting.id)}
                      aria-label="Traducir bitácora"
                      title="Traducir bitácora"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Languages className="h-3.5 w-3.5" />
                      Traducir
                    </button>

                    <button
                      type="button"
                      onClick={() => onExportMeeting(meeting.id)}
                      aria-label="Exportar bitácora"
                      title="Exportar bitácora"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestDeleteMeeting(meeting)}
                      aria-label="Eliminar bitácora"
                      title="Eliminar bitácora"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-500 hover:text-red-600 hover:border-red-200 dark:hover:border-red-900 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

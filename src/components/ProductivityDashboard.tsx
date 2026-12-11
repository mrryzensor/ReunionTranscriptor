import { useMemo } from 'react';
import {
  CheckCircle2,
  Circle,
  ArrowUpRight,
  Plus,
  Mic,
  Languages,
} from 'lucide-react';
import type { Meeting, TaskItem } from '../types';
import { formatMinutesLabel, formatShortDate, priorityLabel } from '../utils/formatters';

interface ProductivityDashboardProps {
  meetings: Meeting[];
  tasks: TaskItem[];
  onSelectMeeting: (meetingId: string) => void;
  onCreateNewMeeting: () => void;
  onToggleTaskStatus: (taskId: string) => void;
  onNavigateToTasks: () => void;
  onNavigateToBitacoras: () => void;
}

export function ProductivityDashboard({
  meetings,
  tasks,
  onSelectMeeting,
  onCreateNewMeeting,
  onToggleTaskStatus,
  onNavigateToTasks,
  onNavigateToBitacoras,
}: ProductivityDashboardProps) {
  const metrics = useMemo(() => {
    const totalMeetings = meetings.length;
    const totalSeconds = meetings.reduce((acc, m) => acc + m.durationSeconds, 0);
    const totalKeyPoints = meetings.reduce((acc, m) => acc + m.keyPoints.length, 0);
    const totalDecisions = meetings.reduce((acc, m) => acc + m.decisions.length, 0);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'completada').length;
    const pendingTasks = totalTasks - completedTasks;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const highPriorityOpen = tasks.filter(
      (t) => t.priority === 'alta' && t.status !== 'completada'
    ).length;
    const mediumPriorityOpen = tasks.filter(
      (t) => t.priority === 'media' && t.status !== 'completada'
    ).length;
    const lowPriorityOpen = tasks.filter(
      (t) => t.priority === 'baja' && t.status !== 'completada'
    ).length;

    const multilingualCount = meetings.filter(
      (m) => m.languageCode !== 'es' || Boolean(m.translation)
    ).length;

    return {
      totalMeetings,
      totalSeconds,
      totalKeyPoints,
      totalDecisions,
      totalTasks,
      completedTasks,
      pendingTasks,
      completionRate,
      highPriorityOpen,
      mediumPriorityOpen,
      lowPriorityOpen,
      multilingualCount,
    };
  }, [meetings, tasks]);

  // Real department breakdown from actual meetings
  const departmentBreakdown = useMemo(() => {
    const map = new Map<string, { minutes: number; meetings: number; tasks: number }>();
    meetings.forEach((m) => {
      const curr = map.get(m.department) || { minutes: 0, meetings: 0, tasks: 0 };
      curr.minutes += Math.max(1, Math.round(m.durationSeconds / 60));
      curr.meetings += 1;
      curr.tasks += tasks.filter((t) => t.meetingId === m.id).length;
      map.set(m.department, curr);
    });
    const list = Array.from(map.entries()).map(([name, data]) => ({ name, ...data }));
    const maxMinutes = Math.max(1, ...list.map((i) => i.minutes));
    return { list, maxMinutes };
  }, [meetings, tasks]);

  const urgentTasks = useMemo(() => {
    const priorityWeight = { alta: 0, media: 1, baja: 2 };
    return [...tasks]
      .filter((t) => t.status !== 'completada')
      .sort((a, b) => priorityWeight[a.priority] - priorityWeight[b.priority])
      .slice(0, 6);
  }, [tasks]);

  const recentMeetings = useMemo(() => {
    return [...meetings]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [meetings]);

  return (
    <div className="space-y-8">
      {/* Executive Welcome & Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Panel de control de productividad
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Resumen operativo de tus reuniones documentadas, decisiones clave y avance de tareas pendientes.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewMeeting}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Mic className="h-4 w-4" />
          Iniciar nueva reunión
        </button>
      </div>

      {/* 4-Column Flat KPI Grid (Single Elevation, Hairline Dividers, Tabular Numerals) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Reuniones documentadas
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.totalMeetings}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatMinutesLabel(metrics.totalSeconds)} acumulados
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tasa de cumplimiento
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.completionRate}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.completedTasks} de {metrics.totalTasks} tareas cerradas
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tareas abiertas
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.pendingTasks}
          </p>
          <p className="mt-1.5 text-xs text-red-700 dark:text-red-400 font-medium tabular-nums">
            {metrics.highPriorityOpen} de prioridad alta
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Conocimiento estructurado
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.totalKeyPoints + metrics.totalDecisions}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.totalKeyPoints} puntos clave · {metrics.totalDecisions} acuerdos
          </p>
        </div>
      </section>

      {/* Main Analytics + Action Queue Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Operational Priority & Time Allocation */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Tiempo de reunión por área
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Distribución real de minutos registrados y tareas generadas por departamento.
            </p>
          </div>

          {departmentBreakdown.list.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
              Aún no hay datos de sesiones para graficar.
            </p>
          ) : (
            <div className="space-y-4">
              {departmentBreakdown.list.map((dept) => {
                const widthPct = Math.max(8, Math.round((dept.minutes / departmentBreakdown.maxMinutes) * 100));
                return (
                  <div key={dept.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate pr-3">
                        {dept.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {dept.minutes} min · {dept.tasks} tareas
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Carga pendiente por prioridad
            </h3>
            <div className="mt-3 grid grid-cols-3 gap-4 text-left">
              <div>
                <p className="text-xs text-red-700 dark:text-red-400 font-medium">Alta</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.highPriorityOpen}
                </p>
              </div>
              <div>
                <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Media</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.mediumPriorityOpen}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Baja</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {metrics.lowPriorityOpen}
                </p>
              </div>
            </div>

            {metrics.multilingualCount > 0 && (
              <p className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Languages className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>
                  {metrics.multilingualCount}{' '}
                  {metrics.multilingualCount === 1
                    ? 'bitácora internacional lista para traducción'
                    : 'bitácoras internacionales listas para traducción'}
                </span>
              </p>
            )}
          </div>
        </section>

        {/* Right: Priority Action Queue */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cola prioritaria de tareas pendientes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Marca compromisos completados directamente desde el panel.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer whitespace-nowrap"
            >
              Ver todas
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 px-6 flex-1">
            {urgentTasks.length === 0 ? (
              <div className="py-14 text-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                  Sin tareas pendientes abiertas
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Todos los compromisos extraídos de tus reuniones se encuentran al día.
                </p>
              </div>
            ) : (
              urgentTasks.map((task) => {
                const parentMeeting = meetings.find((m) => m.id === task.meetingId);
                return (
                  <div key={task.id} className="py-3.5 flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleTaskStatus(task.id)}
                      aria-label="Completar tarea"
                      className="mt-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                    >
                      <Circle className="h-4 w-4" />
                    </button>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                        {task.title}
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
                              : ''
                          }
                        >
                          {priorityLabel(task.priority)}
                        </span>
                        {parentMeeting && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onSelectMeeting(parentMeeting.id)}
                              className="hover:text-slate-900 dark:hover:text-slate-200 underline-offset-2 hover:underline truncate max-w-[200px] cursor-pointer"
                            >
                              {parentMeeting.title}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {task.dueDate && (
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                        {task.dueDate}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Recent Bitácoras High-Density Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Bitácoras recientes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Accede al registro completo, puntos clave o traducción de cada reunión.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToBitacoras}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 cursor-pointer whitespace-nowrap"
          >
            Historial completo
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentMeetings.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No hay bitácoras registradas todavía.
            </p>
            <button
              type="button"
              onClick={onCreateNewMeeting}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar primera reunión
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Reunión</th>
                  <th className="py-3 px-4">Área</th>
                  <th className="py-3 px-4">Idioma</th>
                  <th className="py-3 px-4 text-right">Puntos</th>
                  <th className="py-3 px-4 text-right">Tareas</th>
                  <th className="py-3 px-4 text-right">Duración</th>
                  <th className="py-3 px-6 text-right">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {recentMeetings.map((m) => {
                  const mTasks = tasks.filter((t) => t.meetingId === m.id);
                  return (
                    <tr
                      key={m.id}
                      onClick={() => onSelectMeeting(m.id)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">
                        {m.title}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {m.department}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {m.language}
                        {m.translation ? ` / ${m.translation.targetLanguageLabel}` : ''}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {m.keyPoints.length}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {mTasks.length}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatMinutesLabel(m.durationSeconds)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(m.date)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  CheckCircle2,
  Circle,
  Edit3,
  Trash2,
  CheckSquare,
} from 'lucide-react';
import type { Meeting, TaskItem, TaskPriority, TaskStatus } from '../types';
import { priorityLabel, statusLabel } from '../utils/formatters';

interface TasksViewProps {
  tasks: TaskItem[];
  meetings: Meeting[];
  onToggleTaskStatus: (taskId: string) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onOpenTaskModal: (task?: TaskItem) => void;
  onRequestDeleteTask: (task: TaskItem) => void;
  onSelectMeeting: (meetingId: string) => void;
}

export function TasksView({
  tasks,
  meetings,
  onToggleTaskStatus,
  onUpdateTaskStatus,
  onOpenTaskModal,
  onRequestDeleteTask,
  onSelectMeeting,
}: TasksViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | TaskStatus>('todas');
  const [priorityFilter, setPriorityFilter] = useState<'todas' | TaskPriority>('todas');

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const priorityOrder: Record<TaskPriority, number> = { alta: 0, media: 1, baja: 2 };
    const statusOrder: Record<TaskStatus, number> = {
      pendiente: 0,
      en_progreso: 1,
      completada: 2,
    };

    return [...tasks]
      .filter((t) => {
        if (statusFilter !== 'todas' && t.status !== statusFilter) return false;
        if (priorityFilter !== 'todas' && t.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.assignee.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const sDiff = statusOrder[a.status] - statusOrder[b.status];
        if (sDiff !== 0) return sDiff;
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
  }, [tasks, search, statusFilter, priorityFilter]);

  const counts = useMemo(() => {
    return {
      total: tasks.length,
      pendiente: tasks.filter((t) => t.status === 'pendiente').length,
      en_progreso: tasks.filter((t) => t.status === 'en_progreso').length,
      completada: tasks.filter((t) => t.status === 'completada').length,
    };
  }, [tasks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Tareas pendientes y compromisos
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {counts.pendiente} pendientes · {counts.en_progreso} en progreso · {counts.completada}{' '}
            completadas
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenTaskModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Nueva tarea
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar tarea o responsable..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {(['todas', 'pendiente', 'en_progreso', 'completada'] as const).map((status) => (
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
                {status === 'todas' ? 'Todas' : statusLabel(status)}
              </button>
            ))}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'todas' | TaskPriority)}
            aria-label="Filtrar por prioridad"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          >
            <option value="todas">Todas las prioridades</option>
            <option value="alta">Prioridad alta</option>
            <option value="media">Prioridad media</option>
            <option value="baja">Prioridad baja</option>
          </select>
        </div>
      </div>

      {/* High-Density Task Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <CheckSquare className="h-8 w-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
              No hay tareas que coincidan con el filtro
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Crea una nueva tarea o extrae automáticamente tareas desde una reunión en vivo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-6 pr-2 w-10" aria-label="Completar" />
                  <th className="py-3 px-3">Compromiso y origen</th>
                  <th className="py-3 px-4">Responsable</th>
                  <th className="py-3 px-4">Prioridad</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Fecha límite</th>
                  <th className="py-3 pl-3 pr-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredTasks.map((task) => {
                  const isDone = task.status === 'completada';
                  const parentMeeting = meetings.find((m) => m.id === task.meetingId);
                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => onToggleTaskStatus(task.id)}
                          aria-label={isDone ? 'Marcar como pendiente' : 'Marcar como completada'}
                          className="mt-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-3 align-top max-w-md">
                        <p
                          className={`font-medium leading-snug ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        {parentMeeting && (
                          <button
                            type="button"
                            onClick={() => onSelectMeeting(parentMeeting.id)}
                            className="mt-1 text-xs text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 truncate max-w-xs block cursor-pointer"
                          >
                            {parentMeeting.title}
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {task.assignee}
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs whitespace-nowrap">
                        <span
                          className={
                            task.priority === 'alta'
                              ? 'font-medium text-red-700 dark:text-red-400'
                              : task.priority === 'media'
                              ? 'font-medium text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {priorityLabel(task.priority)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <select
                          value={task.status}
                          onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                          aria-label={`Estado de ${task.title}`}
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                        >
                          <option value="pendiente">Pendiente</option>
                          <option value="en_progreso">En progreso</option>
                          <option value="completada">Completada</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {task.dueDate || '—'}
                      </td>

                      <td className="py-3.5 pl-3 pr-6 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenTaskModal(task)}
                            aria-label="Editar tarea"
                            className="rounded-md p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteTask(task)}
                            aria-label="Eliminar tarea"
                            className="rounded-md p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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

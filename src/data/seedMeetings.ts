import type { Meeting, TaskItem } from '../types';

const now = new Date();
const daysAgo = (days: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

const daysFromNow = (days: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

export const INITIAL_MEETINGS: Meeting[] = [
  {
    id: 'mtg-q4-product',
    title: 'Planificación de lanzamiento Q1 — Plataforma de Pagos',
    department: 'Producto e Ingeniería',
    date: daysAgo(1),
    durationSeconds: 2640,
    status: 'finalizada',
    language: 'Español',
    languageCode: 'es',
    participants: ['Valeria Mendoza', 'Carlos Ríos', 'Andrés Salazar', 'Lucía Paredes'],
    agenda: 'Revisar hitos de integración bancaria, auditoría de seguridad y cronograma de migración de clientes corporativos.',
    entries: [
      {
        id: 'ent-1',
        timestamp: '00:14',
        speaker: 'Valeria Mendoza',
        text: 'Abrimos la sesión revisando el estado del módulo de conciliación automática. El entorno de pruebas ya procesa lotes de diez mil transacciones sin retrasos.',
        source: 'voz',
        createdAt: daysAgo(1),
      },
      {
        id: 'ent-2',
        timestamp: '06:42',
        speaker: 'Carlos Ríos',
        text: 'El equipo de seguridad completó la evaluación de los webhooks firmados. Necesitamos actualizar la rotación de certificados antes del viernes para cerrar el hallazgo menor.',
        source: 'voz',
        createdAt: daysAgo(1),
      },
      {
        id: 'ent-3',
        timestamp: '14:18',
        speaker: 'Andrés Salazar',
        text: 'Para la migración de cuentas empresariales propongo iniciar con un grupo piloto de quince clientes durante la primera semana y habilitar el resto de manera escalonada.',
        source: 'manual',
        createdAt: daysAgo(1),
      },
      {
        id: 'ent-4',
        timestamp: '22:05',
        speaker: 'Lucía Paredes',
        text: 'De acuerdo con el despliegue escalonado. Prepararé la guía de transición y la comunicación formal para los directores financieros antes del martes.',
        source: 'voz',
        createdAt: daysAgo(1),
      },
    ],
    executiveSummary:
      'El equipo confirmó la estabilidad técnica del módulo de conciliación automática en pruebas de carga y acordó un despliegue escalonado comenzando con un piloto de quince cuentas corporativas. Queda pendiente cerrar la rotación de certificados de webhooks y distribuir la guía operativa de migración.',
    keyPoints: [
      {
        id: 'kp-1',
        topic: 'Rendimiento de conciliación',
        summary: 'El motor de conciliación procesa lotes de 10,000 transacciones en pruebas sin degradación de latencia.',
      },
      {
        id: 'kp-2',
        topic: 'Seguridad de webhooks',
        summary: 'Se requiere automatizar la rotación de certificados antes del lanzamiento general para cumplir la auditoría.',
      },
      {
        id: 'kp-3',
        topic: 'Estrategia de migración',
        summary: 'El despliegue iniciará con 15 clientes corporativos piloto durante siete días antes de la apertura total.',
      },
    ],
    decisions: [
      'Aprobar el despliegue escalonado con un grupo piloto inicial de 15 cuentas empresariales.',
      'Establecer el cierre de rotación de certificados como requisito obligatorio previo a producción.',
    ],
    lastAnalyzedAt: daysAgo(1),
  },
  {
    id: 'mtg-global-sync',
    title: 'Global Partner Architecture Review — APAC & Europe',
    department: 'Alianzas Internacionales',
    date: daysAgo(2),
    durationSeconds: 1920,
    status: 'finalizada',
    language: 'Inglés',
    languageCode: 'en',
    participants: ['Hannah Lindqvist', 'Kenji Takahashi', 'Valeria Mendoza'],
    agenda: 'Align on regional data residency requirements, multi-currency invoicing timelines, and partner onboarding SLAs.',
    entries: [
      {
        id: 'ent-g1',
        timestamp: '01:08',
        speaker: 'Hannah Lindqvist',
        text: 'Our European enterprise partners confirmed that regional data residency in Frankfurt is mandatory before signing annual renewals next quarter.',
        source: 'voz',
        createdAt: daysAgo(2),
      },
      {
        id: 'ent-g2',
        timestamp: '08:30',
        speaker: 'Kenji Takahashi',
        text: 'From the Tokyo office, we also need automated JPY and EUR tax breakdown support in the partner billing portal by the end of the month.',
        source: 'voz',
        createdAt: daysAgo(2),
      },
      {
        id: 'ent-g3',
        timestamp: '16:45',
        speaker: 'Valeria Mendoza',
        text: 'We can prioritize the Frankfurt cluster provisioning next sprint and share the revised multi-currency API specification by Thursday.',
        source: 'voz',
        createdAt: daysAgo(2),
      },
    ],
    executiveSummary:
      'International partners in Europe and APAC outlined mandatory prerequisites for Q2 renewals: Frankfurt data residency for European accounts and automated JPY/EUR tax reporting in the billing portal. Engineering committed to provisioning the European cluster next sprint and delivering the updated API specification.',
    keyPoints: [
      {
        id: 'kp-g1',
        topic: 'EU Data Residency',
        summary: 'Frankfurt regional hosting is a prerequisite for upcoming European annual contract renewals.',
      },
      {
        id: 'kp-g2',
        topic: 'Multi-Currency Billing',
        summary: 'APAC and EU teams require automated JPY and EUR tax breakdowns inside the partner portal.',
      },
    ],
    decisions: [
      'Prioritize Frankfurt cluster provisioning in the upcoming engineering sprint.',
      'Publish the revised multi-currency billing API specification for partner review.',
    ],
    lastAnalyzedAt: daysAgo(2),
  },
  {
    id: 'mtg-ops-weekly',
    title: 'Comité semanal de Operaciones y Atención al Cliente',
    department: 'Operaciones',
    date: daysAgo(4),
    durationSeconds: 1500,
    status: 'finalizada',
    language: 'Español',
    languageCode: 'es',
    participants: ['Diego Morales', 'Sofía Herrera', 'Lucía Paredes'],
    agenda: 'Analizar tiempos medios de respuesta, tickets recurrentes de facturación y capacitación de nuevos analistas.',
    entries: [
      {
        id: 'ent-o1',
        timestamp: '00:45',
        speaker: 'Diego Morales',
        text: 'El tiempo promedio de primera respuesta bajó de cuatro horas a cincuenta y dos minutos tras redistribuir los turnos de la mañana.',
        source: 'voz',
        createdAt: daysAgo(4),
      },
      {
        id: 'ent-o2',
        timestamp: '09:15',
        speaker: 'Sofía Herrera',
        text: 'Identificamos que el treinta por ciento de los tickets provienen de dudas sobre descarga de facturas históricas. Podemos resolverlo con un filtro de rango de fechas en el portal.',
        source: 'manual',
        createdAt: daysAgo(4),
      },
    ],
    executiveSummary:
      'El comité revisó la mejora en el tiempo de primera respuesta, que se redujo a 52 minutos. Además, se identificó una oportunidad de reducir en un 30% el volumen de tickets añadiendo exportación por rango de fechas en el módulo de facturación.',
    keyPoints: [
      {
        id: 'kp-o1',
        topic: 'Mejora de SLA',
        summary: 'La reorganización de turnos matutinos redujo el tiempo de primera respuesta a 52 minutos.',
      },
      {
        id: 'kp-o2',
        topic: 'Reducción de tickets',
        summary: 'El 30% de consultas corresponden a descarga de facturas históricas y se mitigarán con filtros por rango.',
      },
    ],
    decisions: [
      'Mantener la nueva distribución de turnos matutinos de soporte de forma permanente.',
      'Escalar a Producto la solicitud de filtro por rango de fechas en el historial de facturas.',
    ],
    lastAnalyzedAt: daysAgo(4),
  },
];

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: 'tsk-1',
    meetingId: 'mtg-q4-product',
    title: 'Automatizar la rotación de certificados para webhooks firmados',
    assignee: 'Carlos Ríos',
    priority: 'alta',
    status: 'en_progreso',
    dueDate: daysFromNow(2),
    createdAt: daysAgo(1),
  },
  {
    id: 'tsk-2',
    meetingId: 'mtg-q4-product',
    title: 'Redactar guía de transición y comunicado para los 15 clientes piloto',
    assignee: 'Lucía Paredes',
    priority: 'alta',
    status: 'pendiente',
    dueDate: daysFromNow(3),
    createdAt: daysAgo(1),
  },
  {
    id: 'tsk-3',
    meetingId: 'mtg-global-sync',
    title: 'Compartir especificación actualizada de API multimoneda (JPY y EUR)',
    assignee: 'Valeria Mendoza',
    priority: 'alta',
    status: 'pendiente',
    dueDate: daysFromNow(1),
    createdAt: daysAgo(2),
  },
  {
    id: 'tsk-4',
    meetingId: 'mtg-global-sync',
    title: 'Aprovisionar clúster regional en Frankfurt para residencia de datos',
    assignee: 'Equipo Infraestructura',
    priority: 'media',
    status: 'en_progreso',
    dueDate: daysFromNow(7),
    createdAt: daysAgo(2),
  },
  {
    id: 'tsk-5',
    meetingId: 'mtg-ops-weekly',
    title: 'Documentar requerimiento de filtro de fechas para facturas históricas',
    assignee: 'Sofía Herrera',
    priority: 'media',
    status: 'completada',
    dueDate: daysFromNow(-1),
    createdAt: daysAgo(4),
  },
  {
    id: 'tsk-6',
    meetingId: 'mtg-ops-weekly',
    title: 'Publicar calendario definitivo de turnos matutinos de soporte',
    assignee: 'Diego Morales',
    priority: 'baja',
    status: 'completada',
    dueDate: daysFromNow(-2),
    createdAt: daysAgo(4),
  },
];

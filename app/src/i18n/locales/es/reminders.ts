import type { Translation } from '../../../../../shared/i18n/check.ts';
import type en from '../en/reminders.ts';

export default {
  deadline: 'Fecha límite de candidatura',
  deadlinePassed: 'Fecha límite de candidatura vencida',
  followUp: { one: 'Hacer seguimiento ({count} día sin noticias)', other: 'Hacer seguimiento ({count} días sin noticias)' },
  ghost: {
    one: 'Sin noticias desde hace {count} día. ¿Marcar como «Sin respuesta»?',
    other: 'Sin noticias desde hace {count} días. ¿Marcar como «Sin respuesta»?',
  },
  interview: 'Entrevista: {type}',
  writeDebrief: 'Escribir la valoración: {type}',
  sendThankYou: 'Enviar agradecimiento: {type}',

  notifyDeadlineSoon: { one: 'La fecha límite es en {count} día', other: 'La fecha límite es en {count} días' },
  notifyDeadlineTomorrow: 'La fecha límite es mañana',
  notifyFollowUp: 'Es hora de hacer seguimiento',
  notifyInterviewTomorrow: 'Entrevista mañana: {type}',
  notifyInterviewSoon: { one: 'Entrevista en {count} hora: {type}', other: 'Entrevista en {count} horas: {type}' },
  notifyDebrief: 'Escribe tu valoración y envía un agradecimiento',
  notifyTaskDue: 'Tarea pendiente: {task}',
} satisfies Translation<typeof en>;

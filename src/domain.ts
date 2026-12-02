import { z } from 'zod';

export const roles = ['student', 'teacher', 'local_admin', 'central_admin'] as const;
export const statuses = ['draft','received','triage','handling','waiting','forwarded','done','reopened','cancelled'] as const;
export const priorities = ['low','normal','high','critical'] as const;
export const kinds = ['complaint','request','suggestion','praise'] as const;
export type Role = typeof roles[number];
export type Status = typeof statuses[number];
export type Priority = typeof priorities[number];
export type Kind = typeof kinds[number];
export const labels = {
  role: { student: 'Estudante', teacher: 'Docente', local_admin: 'Administração local', central_admin: 'Administração central' },
  status: { draft: 'Rascunho', received: 'Recebida', triage: 'Em triagem', handling: 'Em atendimento', waiting: 'Aguardando solicitante', forwarded: 'Encaminhada', done: 'Concluída', reopened: 'Reaberta', cancelled: 'Cancelada' },
  priority: { low: 'Baixa', normal: 'Média', high: 'Alta', critical: 'Crítica' },
  kind: { complaint: 'Reclamação', request: 'Solicitação', suggestion: 'Sugestão', praise: 'Elogio' },
} as const;

export const admin = (role: Role) => role === 'central_admin' || role === 'local_admin';
export const transitions: Record<Status, readonly Status[]> = {
  draft: [], received: ['triage','cancelled'], triage: ['handling','forwarded','waiting','cancelled'],
  handling: ['waiting','forwarded','done','cancelled'], waiting: ['handling','cancelled'],
  forwarded: ['handling','waiting','cancelled'], done: ['reopened'], reopened: ['triage','handling','cancelled'], cancelled: [],
};
export function legalTransition(role: Role, from: Status, to: Status) {
  if (admin(role)) return transitions[from].includes(to);
  return from === 'done' && to === 'reopened';
}

export const questionSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]{0,29}$/),
  label: z.string().trim().min(2).max(120),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
});
export type Question = z.infer<typeof questionSchema>;

const nullableUuid = z.uuid().nullable().optional().default(null);
export const formSchema = z.object({
  kind: z.enum(kinds), campus_id: z.uuid(), unit_id: nullableUuid, category_id: nullableUuid,
  subcategory_id: nullableUuid, subject: z.string().trim().max(120),
  description: z.string().trim().max(2000), location: z.string().trim().max(160).default(''),
  answers: z.record(z.string().regex(/^[a-z][a-z0-9_]{0,29}$/), z.string().trim().max(500)).default({}),
}).strict();
export const submittedSchema = formSchema.extend({
  category_id: z.uuid(), subject: z.string().trim().min(4).max(120),
  description: z.string().trim().min(12).max(2000),
});
export type DemandForm = z.infer<typeof formSchema>;

export interface SessionUser {
  id: string; name: string; email: string; role: Role; university_id: string; university: string;
  institution: string; campus_id: string | null; campus: string | null;
}
export interface Campus { id: string; name: string; active: boolean }
export interface Unit { id: string; campus_id: string; parent_id: string | null; kind: 'center' | 'department' | 'sector'; name: string; active: boolean }
export interface Category { id: string; parent_id: string | null; name: string; sla_hours: number | null; questions: Question[]; active: boolean }
export interface ReferenceData {
  campuses: Campus[]; units: Unit[]; categories: Category[];
  staff: { id: string; name: string; campus_id: string | null; role: Role }[];
}
export interface DemandRow {
  id: string; protocol: string | null; subject: string; status: Status; campus: string; kind: Kind;
  priority: Priority; category: string | null; requester: string; requester_role: Role;
  updated_at: string; registered_at: string | null; deadline: string | null;
}
export interface DemandDetail extends DemandRow, DemandForm {
  version: number; assignee_id: string | null; unit: string | null; subcategory: string | null;
  overdue: boolean; history: { id: string; from_status: Status | null; to_status: Status; occurred_at: string; reason: string | null }[];
  messages: { id: string; body: string; author: string; staff: boolean; internal: boolean; created_at: string }[];
  attachments: { id: string; name: string; mime: string; size: number }[];
  rating: { score: number; comment: string } | null;
}
export interface Notification { id: string; demand_id: string | null; title: string; read_at: string | null; created_at: string }
export interface Announcement { id: string; title: string; body: string; created_at: string }
export interface Group { id: string; name: string; total: number }
export interface DashboardData {
  total: number; open: number; in_progress: number; completed: number; overdue: number; cancelled: number;
  resolution_rate: number | null; mean_response_hours: number | null; mean_resolution_hours: number | null;
  median_resolution_hours: number | null; sla_rate: number | null; satisfaction: number | null;
  satisfaction_count: number; reopen_rate: number | null; overdue_total_rate: number | null;
  overdue_open_rate: number | null;
  recent: DemandRow[]; categories: Group[]; campuses: Group[]; status_groups: Group[]; roles: Group[];
  units: Group[]; series: { day: string; received: number; completed: number }[];
  generated_at: string; period: { from: string | null; to: string | null };
}
export const isTerminal = (status: Status) => status === 'done' || status === 'cancelled';

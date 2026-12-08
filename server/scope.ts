import { admin, type SessionUser } from '../src/domain.js';
import type { Query } from './db.js';
import { HttpError } from './http.js';

export function scope(sql: Query, user: SessionUser, drafts = true) {
  return sql`d.university_id=${user.university_id}
    ${user.role === 'central_admin' ? sql`` : sql`AND d.campus_id=${user.campus_id}`}
    ${!admin(user.role) ? sql`AND d.requester_id=${user.id}` : sql``}
    ${admin(user.role) || !drafts ? sql`AND d.status <> 'draft'` : sql``}`;
}
export function requireAdmin(user: SessionUser, central = false) {
  if (central ? user.role !== 'central_admin' : !admin(user.role)) {
    throw new HttpError(403, 'Você não tem permissão para esta ação.');
  }
}

export function campusScope(sql: Query, user: SessionUser) {
  return user.role === 'central_admin' ? sql`` : sql`AND campus_id=${user.campus_id}`;
}

export function demandSelect(sql: Query) {
  return sql`SELECT d.id,d.protocol,d.subject,d.status,d.kind,d.priority,d.updated_at,d.registered_at,d.deadline,
    d.requester_role,c.name campus,k.name category,a.name requester
    FROM demand d JOIN campus c ON c.id=d.campus_id JOIN account a ON a.id=d.requester_id
    LEFT JOIN category k ON k.id=d.category_id`;
}

import type { QueryResultRow } from 'pg'
import type { UserRole } from './types'

type Query = <T extends QueryResultRow>(text: string, params?: unknown[]) => Promise<{ rows: T[] }>

export interface SsoIdentity {
  sub: string
  email?: string
  emailVerified?: boolean
}

export interface SsoUser {
  id: string
  role: UserRole
}

/**
 * Cari akun HR/dev untuk identitas SSO. Sudah tertaut: cocokkan `sub`.
 * Belum: tautkan sekali ke akun HR/dev dengan email yang sama (email harus terverifikasi di SSO).
 * Kandidat dan email tak dikenal: null.
 */
export async function findSsoUser(q: Query, id: SsoIdentity): Promise<SsoUser | null> {
  if (!id.sub) return null

  const linked = await q<SsoUser>(
    `SELECT id, role FROM users WHERE sso_subject = $1 AND role IN ('hr','dev') LIMIT 1`,
    [id.sub]
  )
  if (linked.rows[0]) return linked.rows[0]

  const email = id.email?.trim().toLowerCase()
  if (!email || id.emailVerified !== true) return null

  const fresh = await q<SsoUser>(
    `UPDATE users SET sso_subject = $1
     WHERE email = $2 AND role IN ('hr','dev') AND sso_subject IS NULL
     RETURNING id, role`,
    [id.sub, email]
  )
  return fresh.rows[0] ?? null
}

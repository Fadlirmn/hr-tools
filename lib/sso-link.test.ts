import { describe, expect, it } from 'vitest'
import { findSsoUser } from './sso-link'

type Row = { id: string; email: string; role: string; sso_subject: string | null }

// Tiruan kecil tabel users untuk dua query findSsoUser.
function fakeDb(rows: Row[]) {
  return async (text: string, params: unknown[] = []) => {
    if (text.startsWith('SELECT')) {
      const r = rows.find(u => u.sso_subject === params[0] && ['hr', 'dev'].includes(u.role))
      return { rows: r ? [{ id: r.id, role: r.role }] : [] } as never
    }
    const r = rows.find(u => u.email === params[1] && ['hr', 'dev'].includes(u.role) && u.sso_subject === null)
    if (!r) return { rows: [] } as never
    r.sso_subject = params[0] as string
    return { rows: [{ id: r.id, role: r.role }] } as never
  }
}

describe('findSsoUser', () => {
  it('memakai sub yang sudah tertaut', async () => {
    const q = fakeDb([{ id: '1', email: 'a@x.id', role: 'hr', sso_subject: 'sub-a' }])
    expect(await findSsoUser(q, { sub: 'sub-a' })).toEqual({ id: '1', role: 'hr' })
  })

  it('menautkan HR lewat email terverifikasi, lalu cocok lewat sub', async () => {
    const rows: Row[] = [{ id: '1', email: 'a@x.id', role: 'hr', sso_subject: null }]
    const q = fakeDb(rows)
    expect(await findSsoUser(q, { sub: 'sub-a', email: 'A@x.id ', emailVerified: true })).toEqual({ id: '1', role: 'hr' })
    expect(rows[0].sso_subject).toBe('sub-a')
    expect(await findSsoUser(q, { sub: 'sub-a' })).toEqual({ id: '1', role: 'hr' })
  })

  it('menolak email belum terverifikasi', async () => {
    const q = fakeDb([{ id: '1', email: 'a@x.id', role: 'hr', sso_subject: null }])
    expect(await findSsoUser(q, { sub: 'sub-a', email: 'a@x.id', emailVerified: false })).toBeNull()
  })

  it('menolak kandidat', async () => {
    const q = fakeDb([{ id: '2', email: 'c@x.id', role: 'candidate', sso_subject: null }])
    expect(await findSsoUser(q, { sub: 'sub-c', email: 'c@x.id', emailVerified: true })).toBeNull()
  })

  it('menolak email tak dikenal', async () => {
    const q = fakeDb([])
    expect(await findSsoUser(q, { sub: 'sub-z', email: 'z@x.id', emailVerified: true })).toBeNull()
  })

  it('tidak menimpa akun yang sudah tertaut ke sub lain', async () => {
    const q = fakeDb([{ id: '1', email: 'a@x.id', role: 'hr', sso_subject: 'sub-lama' }])
    expect(await findSsoUser(q, { sub: 'sub-baru', email: 'a@x.id', emailVerified: true })).toBeNull()
  })
})

import { NextResponse, type NextRequest } from 'next/server'
import { query } from '@/lib/pg'
import { setSession } from '@/lib/auth'
import { SSO_SESSION_DURATION } from '@/lib/session-token'
import { findSsoUser } from '@/lib/sso-link'
import { SSO_ENABLED, SSO_STATE_COOKIE, callbackUrl, oidc, provider } from '@/lib/oidc'

const appUrl = (path: string) => new URL(path, process.env.APP_URL || 'http://localhost:3100')

function done(path: string) {
  const res = NextResponse.redirect(appUrl(path))
  res.cookies.set(SSO_STATE_COOKIE, '', { path: '/api/auth/sso', maxAge: 0 })
  return res
}

export async function GET(req: NextRequest) {
  if (!SSO_ENABLED) return done('/login?sso=nonaktif')

  const [state, nonce, verifier] = (req.cookies.get(SSO_STATE_COOKIE)?.value ?? '').split('.')
  if (!state || !nonce || !verifier) return done('/login?sso=kedaluwarsa')

  // Di belakang proxy req.url bisa berisi host internal: pakai alamat callback yang terdaftar di SSO.
  const current = new URL(callbackUrl())
  current.search = req.nextUrl.search

  let identity
  try {
    const sso = await provider()
    // Memeriksa state, PKCE, issuer, audience, masa berlaku, nonce, dan tanda tangan.
    const tokens = await oidc.authorizationCodeGrant(sso, current, {
      expectedState: state,
      expectedNonce: nonce,
      pkceCodeVerifier: verifier,
    })
    const claims = tokens.claims()
    if (!claims) throw new Error('ID token tidak ada')
    const info = await oidc.fetchUserInfo(sso, tokens.access_token, claims.sub)
    identity = { sub: claims.sub, email: info.email, emailVerified: info.email_verified }
  } catch (e) {
    const err = e as { name?: string; code?: string; error?: string; message?: string }
    console.error('login SSO ditolak:', err.code ?? err.name, err.error ?? err.message) // tanpa code atau token
    return done(err.error === 'access_denied' ? '/login?sso=ditolak' : '/login?sso=gagal')
  }

  const user = await findSsoUser(query, identity)
  if (!user) return done('/login?sso=tidak_terdaftar')

  await setSession(user.id, user.role, SSO_SESSION_DURATION)
  await query('UPDATE users SET last_sign_in_at = now() WHERE id = $1', [user.id])
  return done('/hr/dashboard')
}

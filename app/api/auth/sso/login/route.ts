import { NextResponse } from 'next/server'
import { SSO_ENABLED, SSO_SCOPE, SSO_STATE_COOKIE, callbackUrl, oidc, provider } from '@/lib/oidc'

const appUrl = (path: string) => new URL(path, process.env.APP_URL || 'http://localhost:3100')

export async function GET() {
  if (!SSO_ENABLED) return NextResponse.redirect(appUrl('/login?sso=nonaktif'))

  let sso
  try {
    sso = await provider()
  } catch (e) {
    console.error('SSO tidak bisa dihubungi:', (e as Error).name, (e as Error).message)
    return NextResponse.redirect(appUrl('/login?sso=tidak_terhubung'))
  }

  const verifier = oidc.randomPKCECodeVerifier()
  const state = oidc.randomState()
  const nonce = oidc.randomNonce()
  const url = oidc.buildAuthorizationUrl(sso, {
    redirect_uri: callbackUrl(),
    scope: SSO_SCOPE,
    state,
    nonce,
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256',
  })

  const res = NextResponse.redirect(url)
  res.cookies.set(SSO_STATE_COOKIE, [state, nonce, verifier].join('.'), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/api/auth/sso',
  })
  return res
}

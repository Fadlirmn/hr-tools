// Login SSO Kurma (Authelia, OIDC authorization code + PKCE). Node runtime saja.
import * as oidc from 'openid-client'

const ISSUER = process.env.OIDC_ISSUER || ''
const CLIENT_ID = process.env.OIDC_CLIENT_ID || ''
const CLIENT_SECRET = process.env.OIDC_CLIENT_SECRET || ''

export const SSO_ENABLED = !!(ISSUER && CLIENT_ID && CLIENT_SECRET)
export const SSO_SCOPE = 'openid email profile'
export const SSO_STATE_COOKIE = 'hr_sso'

export function callbackUrl(): string {
  return new URL('/api/auth/sso/callback', process.env.APP_URL || 'http://localhost:3100').href
}

// Dicari saat pertama dipakai, jadi aplikasi tetap menyala walau SSO sedang mati.
let config: Promise<oidc.Configuration> | undefined
export function provider(): Promise<oidc.Configuration> {
  config ??= oidc
    .discovery(new URL(ISSUER), CLIENT_ID, undefined, oidc.ClientSecretBasic(CLIENT_SECRET), {
      execute: [oidc.enableNonRepudiationChecks], // periksa juga tanda tangan ID token
    })
    .catch(e => {
      config = undefined // coba lagi di permintaan berikutnya
      throw e
    })
  return config
}

export { oidc }

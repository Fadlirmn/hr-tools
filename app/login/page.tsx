import LoginForm from './login-form'
import { SSO_ENABLED } from '@/lib/oidc'

// Teks dipilih di sini dari kode di URL, bukan diambil dari URL.
const SSO_MESSAGES: Record<string, string> = {
  tidak_terdaftar: 'Akun SSO ini belum terdaftar sebagai HR. Minta admin menambahkan email Anda di menu Users.',
  ditolak: 'SSO menolak akses. Akun Anda belum masuk grup HR di SSO Kurma.',
  kedaluwarsa: 'Login SSO kedaluwarsa. Coba lagi.',
  tidak_terhubung: 'SSO Kurma tidak bisa dihubungi. Coba lagi sebentar atau masuk dengan password.',
  nonaktif: 'Login SSO belum diaktifkan.',
  gagal: 'Login SSO gagal. Coba lagi.',
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ sso?: string | string[] }> }) {
  const { sso } = await searchParams
  const code = typeof sso === 'string' ? sso : ''
  return <LoginForm ssoEnabled={SSO_ENABLED} ssoError={SSO_MESSAGES[code] ?? (code ? SSO_MESSAGES.gagal : '')} />
}

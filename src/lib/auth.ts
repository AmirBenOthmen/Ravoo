import { ApiError, getToken, http, setToken } from './http'
import type { AuthUser, Pro, Role } from './types'

type AuthResponse = { token: string; user: AuthUser }

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

/** The signed-in user (and their pro business, if any), or null. */
export async function getCurrentUser(): Promise<{ user: AuthUser; pro: Pro | null } | null> {
  if (!(await getToken())) return null
  try {
    return await http<{ user: AuthUser; pro: Pro | null }>('GET', '/auth/me')
  } catch (error) {
    // Keep the session when the server is just unreachable.
    if (error instanceof ApiError && error.status === 0) throw error
    return null
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ user: AuthUser | null; error: string | null }> {
  try {
    const data = await http<AuthResponse>('POST', '/auth/login', { email, password })
    await setToken(data.token)
    return { user: data.user, error: null }
  } catch (error) {
    return { user: null, error: message(error, 'Login failed') }
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string,
  role: Role = 'client',
): Promise<{ user: AuthUser | null; error: string | null }> {
  try {
    const data = await http<AuthResponse>('POST', '/auth/signup', {
      email,
      password,
      full_name: fullName,
      role,
    })
    await setToken(data.token)
    return { user: data.user, error: null }
  } catch (error) {
    return { user: null, error: message(error, 'Registration failed') }
  }
}

export async function updateAccount(patch: {
  full_name?: string
  phone?: string
  role?: Role
  preferences?: AuthUser['preferences']
}): Promise<AuthUser | null> {
  try {
    const data = await http<{ user: AuthUser }>('PATCH', '/auth/me', patch)
    return data.user
  } catch (error) {
    console.warn('[Ravoo] updateAccount failed:', error)
    return null
  }
}

export async function signOutUser(): Promise<void> {
  await setToken(null)
}

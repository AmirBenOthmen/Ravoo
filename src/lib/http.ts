import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { Platform } from 'react-native'

const API_PORT = 4000
const TOKEN_KEY = 'ravoo-token'

/**
 * Where the Ravoo API (server/) lives.
 * - EXPO_PUBLIC_API_URL wins when set (e.g. a deployed server).
 * - In development, phones reach the API on the same machine that serves the
 *   JS bundle, so we reuse the dev-server host from Expo.
 */
function resolveApiUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '')
  if (configured) return configured
  if (Platform.OS === 'web') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
    return `http://${host || 'localhost'}:${API_PORT}`
  }
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0]
  if (devHost) return `http://${devHost}:${API_PORT}`
  return Platform.OS === 'android'
    ? `http://10.0.2.2:${API_PORT}`
    : `http://localhost:${API_PORT}`
}

export const API_URL = resolveApiUrl()

let token: string | null = null
let tokenLoaded = false

export async function getToken() {
  if (!tokenLoaded) {
    try {
      token = await AsyncStorage.getItem(TOKEN_KEY)
    } catch {
      token = null
    }
    tokenLoaded = true
  }
  return token
}

export async function setToken(next: string | null) {
  token = next
  tokenLoaded = true
  try {
    if (next) await AsyncStorage.setItem(TOKEN_KEY, next)
    else await AsyncStorage.removeItem(TOKEN_KEY)
  } catch {
    // the in-memory token still works for this session
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** JSON request to the Ravoo API. Throws ApiError with a readable message. */
export async function http<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const auth = await getToken()
  let response: Response
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the Ravoo server. Check your connection.')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && auth) await setToken(null)
    throw new ApiError(response.status, data?.error || `Request failed (${response.status})`)
  }
  return data as T
}

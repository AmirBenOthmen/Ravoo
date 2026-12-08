import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * Only device preferences live here (onboarding flag, last mode, an offline
 * copy of the client profile). Every business entity is read from the Ravoo
 * API, which stores it in MongoDB. The login token is kept by lib/http.ts.
 */
export const KEYS = {
  onboarded: 'ravoo-onboarded',
  role: 'ravoo-demo-role',
  clientProfile: 'ravoo-client-profile',
} as const

export async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch (error) {
    console.warn(`[storage] could not read ${key}`, error)
    return fallback
  }
}

export async function readFlag(key: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key)) === 'yes'
  } catch {
    return false
  }
}

/** Returns false instead of throwing when the device storage is full. */
export async function write(key: string, value: unknown): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value))
    return true
  } catch (error) {
    console.warn(`[storage] could not write ${key}`, error)
    return false
  }
}

export async function writeFlag(key: string, value: boolean): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, value ? 'yes' : 'no')
    return true
  } catch (error) {
    console.warn(`[storage] could not write ${key}`, error)
    return false
  }
}

export async function clearSessionFlags(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([KEYS.onboarded, KEYS.role])
  } catch {
    // ignore
  }
}

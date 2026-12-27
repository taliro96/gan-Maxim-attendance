import { mockApi } from './mock'

// מצב מוקאפ (דמו): כשהדגל true, כל הקריאות ל-api() עוברות למוקאפ מקומי
// בדפדפן (src/mock.js) — בלי שרת ובלי רשת — והאפליקציה עובדת מקצה לקצה.
// כדי לחבר את ה-API האמיתי: לשנות את USE_MOCK ל-false ולעדכן את API_URL
// לכתובת שרת ה-API. אין צורך לשנות שום דבר אחר בקוד.
export const USE_MOCK = true

const API_URL =
  'https://script.google.com/macros/s/AKfycbzRvEd0zJHiBgDBJWqcMJ7VVwyIxjeVxpS6wg8o3p9jNC0THFSzdfkhHo2pSYFvZVW_/exec'

const KNOWN_ERRORS = [
  'API_ERROR',
  'INVALID_PIN',
  'SESSION_EXPIRED',
  'ALREADY_STARTED',
  'NO_START',
  'NO_OPEN_SHIFT',
  'NOT_GLOBAL_EMPLOYEE',
  'NOT_MARKED',
  'INVALID_MANUAL_DATA',
  'INVALID_TIME_RANGE',
  'INVALID_ABSENCE_DATA',
  'INVALID_HISTORY_UPDATE',
  'HISTORY_RECORD_NOT_FOUND',
  'INVALID_HISTORY_DELETE',
  'ABSENCES_SHEET_MISSING',
  'NO_WORK_SATURDAY',
  'NO_WORK_CLOSED_DAY',
  'INVALID_CLOSED_DAY',
  'CLOSED_DAY_NOT_FOUND',
  'FORBIDDEN',
  'INVALID_SHIFT_DATA',
  'SHIFT_NOT_FOUND',
  'INVALID_COPY_DATA',
  'INVALID_EMPLOYEE_DATA',
  'INVALID_MONTH',
  'MONTH_LOCKED',
  'NOT_CONFIRMED',
  'PIN_IN_USE',
  'EMPLOYEE_NOT_FOUND',
  'INVALID_CURRENT_PIN',
  'INVALID_PIN_FORMAT',
]

export async function api(action, params = {}) {
  if (USE_MOCK) {
    try {
      return await mockApi(action, params)
    } catch (error) {
      if (error?.message === 'SESSION_EXPIRED') {
        window.dispatchEvent(new Event('gan-session-expired'))
        throw error
      }

      if (KNOWN_ERRORS.includes(error?.message)) {
        throw error
      }

      throw new Error('NETWORK')
    }
  }

  const query = new URLSearchParams({
    action,
    ...params,
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(`${API_URL}?${query.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!response.ok) throw new Error('NETWORK')

    const data = await response.json()

    if (data?.ok) return data

    throw new Error(data?.error || 'API_ERROR')
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('TIMEOUT')

    if (error?.message === 'SESSION_EXPIRED') {
      window.dispatchEvent(new Event('gan-session-expired'))
      throw error
    }

    if (KNOWN_ERRORS.includes(error?.message)) {
      throw error
    }

    throw new Error('NETWORK')
  } finally {
    clearTimeout(timer)
  }
}


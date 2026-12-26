// מצב מוקאפ (דמו) — גב מקומי מלא בדפדפן, בלי שרת ובלי רשת.
// כל הנתונים נשמרים ב-localStorage תחת המפתח gan_mock_db_v1,
// כך שהמצב שורד רענון של הדף. זהו מוקאפ בלבד — לא נתונים אמיתיים.
//
// קודי דמו לכניסה (4 ספרות לכל עובדת):
//   אנה            — 1111
//   מרינה דלרזון  — 2222
//   מרינה איבנובה — 3333
//   אלה           — 4444
//   סשה           — 5555
//
// למעבר ל-API האמיתי: ב-src/api.js לשנות את USE_MOCK ל-false
// ולעדכן את API_URL לכתובת שרת ה-API. אין צורך לשנות את הקובץ הזה.

export const MOCK_DB_KEY = 'gan_mock_db_v1'
export const SESSION_TTL_SECONDS = 21600

export const DEMO_PINS = [
  { id: '1', name: 'אנה', pin: '1111' },
  { id: '2', name: 'מרינה דלרזון', pin: '2222' },
  { id: '3', name: 'מרינה איבנובה', pin: '3333' },
  { id: '4', name: 'אלה', pin: '4444' },
  { id: '5', name: 'סשה', pin: '5555' },
]

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `mock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function daysAgoKey(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return todayKey(date)
}

function nowTime(date = new Date()) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseTime(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return hours * 60 + minutes
}

function formatTotal(minutes) {
  const safe = Math.max(0, Math.round(minutes))
  return `${pad(Math.floor(safe / 60))}:${pad(safe % 60)}`
}

function totalBetween(start, end) {
  const startMinutes = parseTime(start)
  const endMinutes = parseTime(end)
  if (startMinutes == null || endMinutes == null) return ''
  return formatTotal(endMinutes - startMinutes)
}

function seedDb() {
  const employees = DEMO_PINS.map(({ id, name, pin }) => ({
    id,
    name,
    pin,
    role: 'עובדת',
    language: 'he',
    active: true,
  }))

  // היסטוריית דמו: כמה ימים אחורה לכל עובדת, כדי שההיסטוריה
  // ולוח השנה לא יהיו ריקים. אף רשומה לא נזרעת להיום,
  // כדי שהכניסה והיציאה של היום יעבדו כרגיל מההתחלה.
  const shifts = [
    { daysAgo: 1, start: '07:45', end: '16:30', reportType: 'נוכחות', note: '' },
    { daysAgo: 2, start: '07:50', end: '16:15', reportType: 'נוכחות', note: '' },
    { daysAgo: 3, start: '07:45', end: '', reportType: 'ידני', note: 'נשכחה יציאה — הוזן ידנית' },
    { daysAgo: 4, start: '08:00', end: '16:45', reportType: 'נוכחות', note: '' },
    { daysAgo: 5, start: '07:40', end: '16:20', reportType: 'נוכחות', note: '' },
  ]

  const attendance = []
  for (const employee of employees) {
    const offset = Number(employee.id) * 2
    for (const shift of shifts) {
      const startMinutes = parseTime(shift.start) + offset
      const start = formatTotal(startMinutes)
      const end = shift.end
        ? formatTotal(parseTime(shift.end) + offset)
        : ''
      attendance.push({
        id: uid(),
        employeeId: employee.id,
        date: daysAgoKey(shift.daysAgo),
        start,
        end,
        total: end ? totalBetween(start, end) : '',
        reportType: shift.reportType,
        note: shift.note,
      })
    }
  }

  const absences = [
    {
      id: uid(),
      employeeId: '4',
      type: 'חופשה',
      from: daysAgoKey(6),
      to: daysAgoKey(6),
      note: 'חופשה משפחתית',
      createdAt: Date.now(),
    },
    {
      id: uid(),
      employeeId: '2',
      type: 'מחלה',
      from: daysAgoKey(8),
      to: daysAgoKey(7),
      note: '',
      createdAt: Date.now(),
    },
  ]

  return { version: 1, employees, attendance, absences, sessions: [] }
}

let memoryDb = null

function loadDb() {
  if (memoryDb) return memoryDb
  try {
    const raw = localStorage.getItem(MOCK_DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (
        parsed &&
        Array.isArray(parsed.employees) &&
        Array.isArray(parsed.attendance) &&
        Array.isArray(parsed.absences) &&
        Array.isArray(parsed.sessions)
      ) {
        memoryDb = parsed
        return memoryDb
      }
    }
  } catch {
    // נתונים פגומים — נזרע מחדש למטה.
  }
  memoryDb = seedDb()
  saveDb(memoryDb)
  return memoryDb
}

function saveDb(db) {
  memoryDb = db
  try {
    localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db))
  } catch {
    // localStorage לא זמין — נשארים בזיכרון בלבד.
  }
}

// מחיקת כל נתוני הדמו (שימושי לבדיקות). אחרי הקריאה,
// הכניסה הבאה לאפליקציה תזרע נתוני דמו מחדש.
export function resetMockData() {
  try {
    localStorage.removeItem(MOCK_DB_KEY)
  } catch {
    // מתעלמים
  }
  memoryDb = null
}

function findSession(db, token) {
  const session = db.sessions.find(
    (item) => item.token === String(token || ''),
  )
  if (!session) throw new Error('SESSION_EXPIRED')
  if (Date.now() - session.createdAt > SESSION_TTL_SECONDS * 1000) {
    db.sessions = db.sessions.filter((item) => item.token !== session.token)
    saveDb(db)
    throw new Error('SESSION_EXPIRED')
  }
  return session
}

function getTodayStatus(db, employeeId) {
  const today = todayKey()
  const record = db.attendance.find(
    (item) => item.employeeId === employeeId && item.date === today,
  )
  if (!record) return { start: '', end: '', total: '' }
  return {
    start: record.start || '',
    end: record.end || '',
    total: record.total || '',
  }
}

function toHistoryItem(record) {
  return {
    id: record.id,
    source: 'attendance',
    date: record.date,
    start: record.start,
    end: record.end,
    total: record.total,
    reportType: record.reportType,
    note: record.note,
  }
}

function toAbsenceItem(record) {
  return {
    id: record.id,
    source: 'absence',
    absenceType: record.type,
    from: record.from,
    to: record.to,
    note: record.note,
  }
}

function historyItemDate(item) {
  return item.source === 'absence' ? item.from : item.date
}

function login(db, params) {
  const pin = String(params.pin || '').trim()
  const employee = db.employees.find(
    (item) => item.pin === pin && item.active,
  )
  if (!employee) throw new Error('INVALID_PIN')

  const token = uid()
  db.sessions.push({ token, employeeId: employee.id, createdAt: Date.now() })
  saveDb(db)

  return {
    session: token,
    employeeId: employee.id,
    name: employee.name,
    language: employee.language || 'he',
    status: getTodayStatus(db, employee.id),
  }
}

function startWork(db, params) {
  const session = findSession(db, params.session)
  const status = getTodayStatus(db, session.employeeId)
  if (status.start) throw new Error('ALREADY_STARTED')

  db.attendance.push({
    id: uid(),
    employeeId: session.employeeId,
    date: todayKey(),
    start: nowTime(),
    end: '',
    total: '',
    reportType: 'נוכחות',
    note: '',
  })
  saveDb(db)

  return { status: getTodayStatus(db, session.employeeId) }
}

function endWork(db, params) {
  const session = findSession(db, params.session)
  const today = todayKey()

  const hasAny = db.attendance.some(
    (item) => item.employeeId === session.employeeId,
  )
  if (!hasAny) throw new Error('NO_START')

  const record = [...db.attendance]
    .reverse()
    .find(
      (item) =>
        item.employeeId === session.employeeId &&
        item.date === today &&
        item.start &&
        !item.end,
    )
  if (!record) throw new Error('NO_OPEN_SHIFT')

  record.end = nowTime()
  record.total = totalBetween(record.start, record.end)
  saveDb(db)

  return { status: getTodayStatus(db, session.employeeId) }
}

function saveManual(db, params) {
  const session = findSession(db, params.session)
  const start = parseTime(params.start)
  const end = parseTime(params.end)

  if (!params.date || start == null || end == null) {
    throw new Error('INVALID_MANUAL_DATA')
  }
  if (end - start < 0) throw new Error('INVALID_TIME_RANGE')

  db.attendance.push({
    id: uid(),
    employeeId: session.employeeId,
    date: String(params.date),
    start: params.start,
    end: params.end,
    total: formatTotal(end - start),
    reportType: 'ידני',
    note: String(params.note || ''),
  })
  saveDb(db)

  return { saved: true }
}

function saveAbsence(db, params) {
  const session = findSession(db, params.session)

  if (!params.from || !params.to || !params.type) {
    throw new Error('INVALID_ABSENCE_DATA')
  }

  db.absences.push({
    id: uid(),
    employeeId: session.employeeId,
    type: String(params.type),
    from: String(params.from),
    to: String(params.to),
    note: String(params.note || ''),
    createdAt: Date.now(),
  })
  saveDb(db)

  return { saved: true }
}

function getHistory(db, params) {
  const session = findSession(db, params.session)

  const items = [
    ...db.attendance
      .filter((item) => item.employeeId === session.employeeId)
      .map(toHistoryItem),
    ...db.absences
      .filter((item) => item.employeeId === session.employeeId)
      .map(toAbsenceItem),
  ]

  items.sort((a, b) =>
    String(historyItemDate(b)).localeCompare(String(historyItemDate(a))),
  )

  return { history: items.slice(0, 100) }
}

function updateHistory(db, params) {
  const session = findSession(db, params.session)
  const { recordId, source } = params

  if (
    !recordId ||
    (source !== 'attendance' && source !== 'absence')
  ) {
    throw new Error('INVALID_HISTORY_UPDATE')
  }

  if (source === 'attendance') {
    const record = db.attendance.find(
      (item) => item.id === recordId && item.employeeId === session.employeeId,
    )
    if (!record) throw new Error('HISTORY_RECORD_NOT_FOUND')

    const start = parseTime(params.start)
    const end = parseTime(params.end)
    if (!params.date || start == null || end == null || end - start < 0) {
      throw new Error('INVALID_HISTORY_UPDATE')
    }

    record.date = String(params.date)
    record.start = params.start
    record.end = params.end
    record.total = formatTotal(end - start)
    record.note = String(params.note || '')
  } else {
    const record = db.absences.find(
      (item) => item.id === recordId && item.employeeId === session.employeeId,
    )
    if (!record) throw new Error('HISTORY_RECORD_NOT_FOUND')

    if (!params.from || !params.to || !params.type) {
      throw new Error('INVALID_HISTORY_UPDATE')
    }

    record.from = String(params.from)
    record.to = String(params.to)
    record.type = String(params.type)
    record.note = String(params.note || '')
  }

  saveDb(db)
  return { saved: true }
}

function deleteHistory(db, params) {
  const session = findSession(db, params.session)

  if (
    !params.recordId ||
    (params.source !== 'attendance' && params.source !== 'absence')
  ) {
    throw new Error('INVALID_HISTORY_DELETE')
  }

  const list = params.source === 'attendance' ? db.attendance : db.absences
  const index = list.findIndex(
    (item) =>
      item.id === params.recordId && item.employeeId === session.employeeId,
  )
  if (index === -1) throw new Error('HISTORY_RECORD_NOT_FOUND')

  list.splice(index, 1)
  saveDb(db)

  return { deleted: true }
}

// מוקאפ של ה-API: אותן פעולות, אותן תשובות ואותם קודי שגיאה
// כמו הגב האמיתי — כדי שהפרונט יעבוד בלי שינוי.
// זורק Error עם קוד השגיאה, בדיוק כמו שה-fetch ב-src/api.js מצפה.
export async function mockApi(action, params = {}) {
  // השהיה קצרה כדי לדמות פנייה לרשת.
  await new Promise((resolve) => setTimeout(resolve, 120))

  const db = loadDb()

  switch (action) {
    case 'test':
      return { ok: true, message: 'API is working' }
    case 'login':
      return { ok: true, ...login(db, params) }
    case 'getTodayStatus': {
      const session = findSession(db, params.session)
      return { ok: true, status: getTodayStatus(db, session.employeeId) }
    }
    case 'startWork':
      return { ok: true, ...startWork(db, params) }
    case 'endWork':
      return { ok: true, ...endWork(db, params) }
    case 'saveManual':
      return { ok: true, ...saveManual(db, params) }
    case 'saveAbsence':
      return { ok: true, ...saveAbsence(db, params) }
    case 'getHistory':
      return { ok: true, ...getHistory(db, params) }
    case 'updateHistory':
      return { ok: true, ...updateHistory(db, params) }
    case 'deleteHistory':
      return { ok: true, ...deleteHistory(db, params) }
    default:
      throw new Error('UNKNOWN_ACTION')
  }
}

// מצב מוקאפ (דמו) — גב מקומי מלא בדפדפן, בלי שרת ובלי רשת.
// כל הנתונים נשמרים ב-localStorage תחת המפתח gan_mock_db_v1,
// כך שהמצב שורד רענון של הדף. זהו מוקאפ בלבד — לא נתונים אמיתיים.
//
// קודי דמו לכניסה (4 ספרות):
//   עובדות: אנה — 1111, מרינה דלרזון — 2222, מרינה איבנובה — 3333,
//           אלה — 4444, סשה — 5555
//   מנהל (אלכס) — 0000
//
// התחברות נשארת: session במוקאפ לא פוקע לפי זמן —
// מי שמתחברת מהטלפון נשארת מחוברת עד שהיא מתנתקת במפורש
// (התנתקות מוחקת את הטוקן מהמכשיר). טוקן לא מוכר עדיין
// זורק SESSION_EXPIRED ומחזיר למסך הכניסה.
// הערה ל-API האמיתי: גם שם תוקף ה-session צריך להיות ארוך
// (או בלי תפוגה) כדי שההתחברות תישמר באותו אופן.
//
// משמרות מתוכננות: ראשון–חמישי בלבד (בשישי ובשבת אין עבודה).
// בשבת אי אפשר להזין עבודה — startWork / saveManual / updateHistory
// של שעות עבודה בשבת זורקים NO_WORK_SATURDAY.
// ימים סגורים שהמנהל מגדיר (חגים, חופשות) מתנהגים בדיוק כמו שבת:
// startWork / saveManual / updateHistory / saveShift של יום סגור
// זורקים NO_WORK_CLOSED_DAY. היעדרות עדיין מותרת.
// יום סגור יכול להיות יום בודד או טווח תאריכים ({ from, to }).
//
// עובדת גלובלית (שכר חודשי קבוע) לא מזינה שעות: היא מסמנת נוכחות
// בלחיצה אחת (markWorked) — רשומת נוכחות בלי שעות (start/end ריקים).
// סימון ידני של יום עבודה בתאריך נתון הוא markWorkedOnDate —
// לעובדת עצמה מגיליון היום, ולמנהל לכל עובדת מפרטי העובדת בסיכום.
// ביטול הסימון הוא unmarkWorked. startWork / saveManual / עריכת
// רשומת שעות של עובדת גלובלית זורקים NOT_GLOBAL_EMPLOYEE.
// רשומות שעות ישנות של עובדת גלובלית (נתוני דמו) נשארות כפי שהן.
//
// צבירת ימי חופשה ומחלה אוטומטית לפי החוק (ראו computeBalances
// ב-payroll.js): חופשה — זכאות שנתית לפי ותק (12–20 ימים בשנה)
// חלקי 12 לחודש, לפי חודשי עבודה מלאים, יחסי לימי העבודה
// השבועיים של עובדת חלקית; מחלה — 1.5 ימים לחודש (יחסי למשרה
// חלקית ולחודש חלקי) עד צבירה כוללת של 90 ימים. יתרת פתיחה 0
// לכולן. יתרת החופשה מוגבלת לזכאות השנתית, והיתרות לא יורדות
// מתחת ל-0. ימי חופשה/מחלה שנוצלו מקוזזים. היתרות מוצגות
// מחושבות (בטופס, בסיכום ובתלוש).
//
// למעבר ל-API האמיתי: ב-src/api.js לשנות את USE_MOCK ל-false
// ולעדכן את API_URL לכתובת שרת ה-API. אין צורך לשנות את הקובץ הזה.
//
// תלוש שכר: חישוב חודשי משוער לפי שיעורי 2026 (מס הכנסה, ביטוח לאומי,
// פנסיה) — ראו src/payroll.js. יש לאמת מול רואה חשבון / תוכנת שכר
// לפני הפקת תלוש רשמי. תאריכי תחילת העבודה של עובדות הדמו הם
// placeholders ויש לעדכן אותם בלשונית "עובדות".

import { buildPayslip, computeBalances, computeDeductions } from './payroll.js'

export const MOCK_DB_KEY = 'gan_mock_db_v1'

export const DEMO_PINS = [
  { id: '1', name: 'אנה', pin: '1111' },
  { id: '2', name: 'מרינה דלרזון', pin: '2222' },
  { id: '3', name: 'מרינה איבנובה', pin: '3333' },
  { id: '4', name: 'אלה', pin: '4444' },
  { id: '5', name: 'סשה', pin: '5555' },
]

export const MANAGER = { id: 'manager', name: 'אלכס', pin: '0000', role: 'manager' }

// שכר: אנה בשכר חודשי קבוע, השאר שעתיות.
const PAY_INFO = {
  1: { payType: 'monthly', monthlySalary: 12000 },
  2: { payType: 'hourly', hourlyRate: 50 },
  3: { payType: 'hourly', hourlyRate: 52 },
  4: { payType: 'hourly', hourlyRate: 50 },
  5: { payType: 'hourly', hourlyRate: 50 },
}

// פרטי דמו לתלוש — תאריכי תחילת עבודה הם placeholders בלבד
// (יש לעדכן אותם לנתונים האמיתיים בלשונית "עובדות").
// נקודות זיכוי: אישה תושבת 2.75, השאר 2.25 (ברירת מחדל).
const DEMO_EXTRAS = {
  1: { startDate: '2024-09-01', creditPoints: 2.75 },
  2: { startDate: '2025-01-05', creditPoints: 2.25 },
  3: { startDate: '2025-02-02', creditPoints: 2.25 },
  4: { startDate: '2025-09-01', creditPoints: 2.25 },
  5: { startDate: '2025-09-01', creditPoints: 2.25 },
}

function defaultEmployer() {
  return {
    name: 'גן מקסים',
    idNumber: '',
    address: '',
    paymentMethod: 'העברה בנקאית',
  }
}

function employeeDefaults(employee) {
  const extras = DEMO_EXTRAS[employee.id] || {}
  if (employee.startDate == null) employee.startDate = extras.startDate || ''
  if (employee.jobScopePercent == null) employee.jobScopePercent = 100
  if (employee.creditPoints == null) employee.creditPoints = extras.creditPoints ?? 2.25
  if (employee.pensionFund == null) employee.pensionFund = ''
  if (employee.hishtalmut == null) employee.hishtalmut = false
  if (employee.hishtalmutEmployeePct == null) employee.hishtalmutEmployeePct = 2.5
  if (employee.hishtalmutEmployerPct == null) employee.hishtalmutEmployerPct = 7.5
  if (employee.severancePct == null) employee.severancePct = 6
  // צבירת חופשה/מחלה אוטומטית לפי החוק: צבירה לפי חודשי
  // עבודה מלאים − ימים שנוצלו. יתרת פתיחה 0 לכולן — ערכים
  // ישנים שנשמרו מאופסים כאן. השדה הידני הישן
  // vacationAccrualPerMonth (ימי חופשה בחודש) הוסר —
  // הצבירה מחושבת מהחוק, ונמחק מהנתונים.
  delete employee.vacationAccrualPerMonth
  employee.vacationOpeningBalance = 0
  employee.sickOpeningBalance = 0
  if (employee.vacationBalance == null) employee.vacationBalance = null
  if (employee.sickBalance == null) employee.sickBalance = null
  return employee
}

// סך ימי היעדרות מסוג נתון שנוצלו אי פעם (כל ההיעדרויות,
// כל יום בטווח נספר פעם אחת — גם אם טווחים חופפים).
function usedDaysByType(db, employeeId, type) {
  const keys = new Set()
  for (const absence of db.absences.filter(
    (item) => item.employeeId === employeeId && item.type === type,
  )) {
    for (const key of daysInclusiveKeys(absence.from, absence.to)) keys.add(key)
  }
  return keys.size
}

// פילוג ימי היעדרות מסוג נתון לפי חודש ({ 'YYYY-MM': ימים }) —
// לסימולציית יתרת החופשה חודש־אחר־חודש (התקרה עוצרת את
// הצבירה, וניצול בחודש מסוים מוריד את היתרה של אותו חודש).
function usedDaysByMonth(db, employeeId, type) {
  const keys = new Set()
  for (const absence of db.absences.filter(
    (item) => item.employeeId === employeeId && item.type === type,
  )) {
    for (const key of daysInclusiveKeys(absence.from, absence.to)) keys.add(key)
  }
  const byMonth = {}
  for (const key of keys) {
    const month = String(key).slice(0, 7)
    byMonth[month] = (byMonth[month] || 0) + 1
  }
  return byMonth
}

// ימי עבודה שבועיים רגילים של עובדת — לצבירה יחסית של עובדת
// חלקית (שעתית). קודם מהמשמרות המתוכננות: השבוע האחרון שיש בו
// משמרות עבורה, מספר ימי השבוע השונים בו. אם אין משמרות בכלל —
// מימי העבודה בפועל בחודש היעד (ימי שבוע שונים עם רשומת נוכחות).
// אם אין גם רשומות — ברירת מחדל שבוע מלא (5 ימים).
// מחזיר { days, source: 'shifts' | 'actual' | 'default' }.
function weeklyWorkdaysFor(db, employeeId, asOf = new Date()) {
  const shifts = (db.shifts || []).filter((item) => item.employeeId === employeeId && item.date)
  if (shifts.length > 0) {
    const latest = shifts.map((item) => item.date).sort().pop()
    const latestDate = new Date(`${latest}T12:00:00`)
    const weekStart = new Date(latestDate)
    weekStart.setDate(latestDate.getDate() - latestDate.getDay())
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekStart.getDate() + 6)
    const days = new Set(
      shifts
        .filter((item) => {
          const date = new Date(`${item.date}T12:00:00`)
          return date >= weekStart && date <= weekEnd
        })
        .map((item) => item.date),
    )
    if (days.size > 0) return { days: days.size, source: 'shifts' }
  }
  const target = asOf instanceof Date ? asOf : new Date(`${asOf}T12:00:00`)
  const monthKey = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`
  const weekdays = new Set()
  for (const record of db.attendance || []) {
    if (record.employeeId !== employeeId || !record.date) continue
    if (!String(record.date).startsWith(monthKey)) continue
    weekdays.add(new Date(`${record.date}T12:00:00`).getDay())
  }
  if (weekdays.size > 0) return { days: weekdays.size, source: 'actual' }
  return { days: 5, source: 'default' }
}

// ימי עבודה בפועל בחודש היעד (עד תאריך היעד) — לצבירת מחלה
// של חודש חלקי. 0 אם חודש היעד כבר נספר כחודש עבודה מלא
// (יום החודש של תאריך ההתחלה כבר חל החודש). חודש תחילת
// העבודה עצמו תמיד חלקי, וגם עובדת בלי תאריך התחלה.
function partialMonthWorkdaysFor(db, employee, asOf = new Date()) {
  const startDate = employee.startDate || ''
  const target = asOf instanceof Date ? asOf : new Date(`${asOf}T12:00:00`)
  if (Number.isNaN(target.getTime())) return 0
  const monthKey = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`
  if (startDate && startDate.slice(0, 7) !== monthKey) {
    const startDay = Number(startDate.slice(8, 10)) || 1
    const daysInMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
    if (target.getDate() >= Math.min(startDay, daysInMonth)) return 0
  }
  const asOfKey = todayKey(target)
  const days = new Set()
  for (const record of db.attendance || []) {
    if (record.employeeId !== employee.id || !record.date) continue
    if (!String(record.date).startsWith(monthKey)) continue
    if (String(record.date) > asOfKey) continue
    days.add(record.date)
  }
  return days.size
}

// יתרות חופשה/מחלה מחושבות לעובדת, נכון לתאריך יעד
// (תאריך 'YYYY-MM-DD' או אובייקט Date; ברירת מחדל: היום).
function balancesFor(db, employee, asOf = new Date()) {
  const weekly = weeklyWorkdaysFor(db, employee.id, asOf)
  return computeBalances({
    startDate: employee.startDate || '',
    vacationUsed: usedDaysByType(db, employee.id, 'חופשה'),
    sickUsed: usedDaysByType(db, employee.id, 'מחלה'),
    vacationUsedByMonth: usedDaysByMonth(db, employee.id, 'חופשה'),
    weeklyWorkdays: weekly.days,
    weeklyWorkdaysSource: weekly.source,
    isPartTime: employee.payType !== 'monthly',
    partialMonthWorkdays: partialMonthWorkdaysFor(db, employee, asOf),
    asOf,
  })
}

// עובדת עם יתרות מחושבות — לתלוש ולסיכומים (התלוש מציג
// יתרות נכון לסוף החודש).
function payslipEmployee(db, employee, month) {
  const [year, monthNumber] = String(month).split('-').map(Number)
  const monthEnd = new Date(year, monthNumber, 0)
  const balances = balancesFor(db, employee, monthEnd)
  return {
    ...employee,
    vacationBalance: balances.vacationBalance,
    sickBalance: balances.sickBalance,
  }
}

export const SHIFT_KINDS = { full: 'מלאה', morning: 'בוקר', afternoon: 'צהריים' }

// תבנית משמרות שבועית (א׳=0 … ה׳=4), ראשון–חמישי בלבד.
const SHIFT_PATTERN = {
  1: ['full', 'full', 'full', 'full', 'full'],
  2: ['morning', 'full', 'morning', 'full', 'morning'],
  3: ['full', 'full', 'morning', 'morning', 'morning'],
  4: ['morning', 'full', 'morning', 'full', 'morning'],
  5: ['afternoon', 'full', 'afternoon', 'full', 'afternoon'],
}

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

function addDays(date, count) {
  const next = new Date(date)
  next.setDate(next.getDate() + count)
  return next
}

function sundayOf(date) {
  const next = new Date(date)
  next.setDate(next.getDate() - next.getDay())
  return next
}

function isSaturdayKey(key) {
  const parts = String(key || '').split('-').map(Number)
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return false
  return new Date(parts[0], parts[1] - 1, parts[2]).getDay() === 6
}

// יום סגור שהמנהל הגדיר (חג, חופשה וכדומה).
// נשמר כטווחים: { id, from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', reason }.
// יום בודד הוא טווח שבו from === to. רשומות ישנות בפורמט { date }
// מומרות בטעינה (loadDb) לטווח של יום אחד.
function isClosedDay(db, key) {
  return findClosedDay(db, key) != null
}

function findClosedDay(db, key) {
  const days = Array.isArray(db.closedDays) ? db.closedDays : []
  const target = String(key || '')
  if (!target) return undefined
  return days.find((item) => {
    const from = String(item.from || item.date || '')
    const to = String(item.to || item.date || from)
    return from && to && from <= target && target <= to
  })
}

function daysInclusiveKeys(from, to) {
  if (!from || !to) return []
  const start = new Date(`${from}T12:00:00`)
  const end = new Date(`${to}T12:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return []
  const result = []
  const cursor = new Date(start)
  while (cursor <= end) {
    result.push(todayKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return result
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

function seedShifts() {
  const shifts = []
  const thisSunday = sundayOf(new Date())
  for (const weekOffset of [0, 7]) {
    for (let weekday = 0; weekday <= 4; weekday += 1) {
      const date = todayKey(addDays(thisSunday, weekOffset + weekday))
      for (const employee of DEMO_PINS) {
        const kind = SHIFT_PATTERN[employee.id][weekday]
        if (kind) {
          shifts.push({ id: uid(), employeeId: employee.id, date, kind })
        }
      }
    }
  }
  return shifts
}

function seedDb() {
  const employees = DEMO_PINS.map(({ id, name, pin }) => employeeDefaults({
    id,
    name,
    pin,
    role: 'עובדת',
    language: 'he',
    active: true,
    idNumber: '',
    phone: '',
    payType: PAY_INFO[id].payType,
    hourlyRate: PAY_INFO[id].hourlyRate || null,
    monthlySalary: PAY_INFO[id].monthlySalary || null,
  }))

  // היסטוריית דמו: חמישה ימי עבודה אחרונים (בלי שבת) לכל עובדת,
  // כדי שההיסטוריה ולוח השנה לא יהיו ריקים. אף רשומה לא נזרעת
  // להיום, כדי שהכניסה והיציאה של היום יעבדו כרגיל מההתחלה.
  const templates = [
    { start: '07:45', end: '16:45', reportType: 'נוכחות', note: '' },
    { start: '07:50', end: '16:15', reportType: 'נוכחות', note: '' },
    { start: '07:45', end: '', reportType: 'ידני', note: 'חסרה שעת יציאה' },
    { start: '08:00', end: '16:45', reportType: 'נוכחות', note: '' },
    { start: '07:40', end: '16:20', reportType: 'נוכחות', note: '' },
  ]

  const workDays = []
  const cursor = new Date()
  while (workDays.length < templates.length) {
    cursor.setDate(cursor.getDate() - 1)
    if (cursor.getDay() !== 6) workDays.push(todayKey(cursor))
  }

  const attendance = []
  for (const employee of employees) {
    const offset = Number(employee.id) * 2
    templates.forEach((shift, index) => {
      const startMinutes = parseTime(shift.start) + offset
      const start = formatTotal(startMinutes)
      const end = shift.end
        ? formatTotal(parseTime(shift.end) + offset)
        : ''
      attendance.push({
        id: uid(),
        employeeId: employee.id,
        date: workDays[index],
        start,
        end,
        total: end ? totalBetween(start, end) : '',
        reportType: shift.reportType,
        note: shift.note,
      })
    })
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

  // נתוני דמו לחודש סגור (נובמבר 2026) — כדי שאפשר יהיה לראות
  // ולבדוק את אישור השעות החודשי: החודש כבר הסתיים, והכרטיס
  // "אשרי את שעות נובמבר" מופיע אוטומטית לאנה (1111).
  // 1.11.2026 הוא יום ראשון, לכן 1–5.11 הם ראשון–חמישי.
  for (const day of ['01', '02', '03', '04', '05']) {
    const date = `2026-11-${day}`
    attendance.push({
      id: uid(),
      employeeId: '1',
      date,
      start: '07:45',
      end: '16:45',
      total: totalBetween('07:45', '16:45'),
      reportType: 'נוכחות',
      note: '',
    })
  }

  return {
    version: 1,
    employees,
    attendance,
    absences,
    sessions: [],
    shifts: seedShifts(),
    employer: defaultEmployer(),
    // ימים סגורים שהמנהל מגדיר — מתחיל ריק, המנהל ממלא.
    closedDays: [],
    // אישורי שעות חודשיים: { employeeId, month: 'YYYY-MM', confirmedAt: ISO }.
    // דמו: אנה אישרה את נובמבר 2026 — כדי שמצב "אושר וננעל"
    // יהיה גלוי בצד המנהל ובכרטיס האישור שלה.
    confirmations: [
      { employeeId: '1', month: '2026-11', confirmedAt: '2026-12-01T07:14:00.000Z' },
    ],
    // יומן שינויים (audit log): { id, at: ISO, employeeId, employeeName,
    // actorName, actorRole: 'staff' | 'manager', kind, summary, date }.
    // כל שינוי בדיווחי נוכחות/היעדרות, אישור חודש ופתיחת נעילה נרשם כאן.
    // דמו: כמה רשומות מציאותיות, כדי שהמסך לא יהיה ריק בהתחלה.
    auditLog: demoAuditLog(),
  }
}

// רשומות דמו ליומן השינויים — כדי שהמסך לא יהיה ריק לפני
// שנעשו שינויים אמיתיים. תאריכים ושעות אמיתיים (שעון ישראל:
// הזמנים נשמרים ב-UTC, למשל 07:14Z = 09:14 בישראל).
// פתיחת הנעילה היא על נובמבר (אלה) — דצמבר עוד לא הסתיים,
// ולכן אי אפשר לאשר או לפתוח אותו עדיין.
function demoAuditLog() {
  return [
    {
      id: 'demo-audit-confirm-nov',
      at: '2026-12-01T07:14:00.000Z',
      employeeId: '1',
      employeeName: 'אנה',
      actorName: 'אנה',
      actorRole: 'staff',
      kind: 'confirm',
      summary: 'אישרה את חודש נובמבר 2026',
      date: '2026-11',
    },
    {
      id: 'demo-audit-unlock-nov',
      at: '2026-12-20T09:03:00.000Z',
      employeeId: '4',
      employeeName: 'אלה',
      actorName: 'אלכס',
      actorRole: 'manager',
      kind: 'unlock',
      summary: 'נפתחה נעילת נובמבר 2026',
      date: '2026-11',
    },
    {
      id: 'demo-audit-hours-dec',
      at: '2026-12-14T14:40:00.000Z',
      employeeId: '2',
      employeeName: 'מרינה דלרזון',
      actorName: 'מרינה דלרזון',
      actorRole: 'staff',
      kind: 'update',
      summary: 'עדכנה שעות 14.12',
      date: '2026-12-14',
    },
    {
      id: 'demo-audit-sick-dec',
      at: '2026-12-10T06:05:00.000Z',
      employeeId: '4',
      employeeName: 'אלה',
      actorName: 'אלה',
      actorRole: 'staff',
      kind: 'absence',
      summary: 'דיווחה מחלה 10.12',
      date: '2026-12-10',
    },
  ]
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
        // שדרוג נתוני דמו ישנים: משמרות, פרטי שכר, ואף רשומת עבודה בשבת.
        if (!Array.isArray(parsed.shifts)) parsed.shifts = seedShifts()
        if (!parsed.employer) parsed.employer = defaultEmployer()
        if (!Array.isArray(parsed.closedDays)) parsed.closedDays = []
        // נרמול ימים סגורים לטווחים: רשומות ישנות בפורמט { date }
        // הופכות לטווח של יום אחד ({ from: date, to: date }).
        parsed.closedDays = parsed.closedDays
          .map((item) => {
            if (!item || typeof item !== 'object') return null
            const from = String(item.from || item.date || '')
            const to = String(item.to || item.date || from)
            if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return null
            return { id: String(item.id || uid()), from, to, reason: String(item.reason || '') }
          })
          .filter(Boolean)
        if (!Array.isArray(parsed.confirmations)) parsed.confirmations = []
        if (!Array.isArray(parsed.auditLog)) parsed.auditLog = []
        // מיגרציה: סוג ההיעדרות "בתשלום על חשבון המערכת" (ושמותיו
        // הישנים "היעדרות"/"אחר") בוטל — אין דבר כזה; יום חג הוא
        // יום סגור בלוח השנה, לא סוג היעדרות. רשומות ישנות מסוג
        // זה מוסרות, כדי שלא יישאר סוג לא קיים בנתונים.
        parsed.absences = (parsed.absences || []).filter((absence) => (
          absence?.type !== 'בתשלום על חשבון המערכת' &&
          absence?.type !== 'היעדרות' &&
          absence?.type !== 'אחר'
        ))
        // מיגרציה: רשומות הדמו של נובמבר 2026 לאנה (1–5.11, 07:45–16:45)
        // נוספו ל-seedDb מאוחר — מסדי נתונים קיימים לא קיבלו אותן, ולכן
        // כרטיס אישור החודש לא הופיע בהם (הסיכום הראה 0 ימי עבודה).
        // מוסיפים רק תאריכים חסרים, בלי לשכפל רשומות קיימות.
        // רשומות קיימות עם סיום 16:30 (ברירת המחדל הישנה) מעודכנות
        // ל-16:45 — סיום משמרת מלאה הוא 16:45.
        for (const day of ['01', '02', '03', '04', '05']) {
          const date = `2026-11-${day}`
          const existing = parsed.attendance.find((item) => item.employeeId === '1' && item.date === date)
          if (existing) {
            if (existing.start === '07:45' && existing.end === '16:30') {
              existing.end = '16:45'
              existing.total = totalBetween('07:45', '16:45')
            }
          } else {
            parsed.attendance.push({
              id: uid(),
              employeeId: '1',
              date,
              start: '07:45',
              end: '16:45',
              total: totalBetween('07:45', '16:45'),
              reportType: 'נוכחות',
              note: '',
            })
          }
        }
        // מיגרציה: אישור דמו — אנה אישרה את נובמבר 2026, ורשומות
        // דמו ליומן השינויים — רק כשהיומן ריק (כדי שמצב "אושר
        // וננעל" והיומן יהיו גלויים גם במסדי נתונים קיימים).
        // הקשירה ליומן ריק מונעת הוספה מחדש אחרי פעולה אמיתית
        // (למשל: מנהל שפתח נעילה לא יראה את האישור חוזר).
        if ((parsed.auditLog || []).length === 0) {
          if (!parsed.confirmations.some((item) => item.employeeId === '1' && item.month === '2026-11')) {
            parsed.confirmations.push({ employeeId: '1', month: '2026-11', confirmedAt: '2026-12-01T07:14:00.000Z' })
          }
          parsed.auditLog = demoAuditLog()
        }
        for (const employee of parsed.employees) {
          if (employee.idNumber == null) employee.idNumber = ''
          if (employee.phone == null) employee.phone = ''
          if (employee.active == null) employee.active = true
          const pay = PAY_INFO[employee.id]
          if (pay) {
            employee.payType = employee.payType || pay.payType
            if (pay.hourlyRate) employee.hourlyRate = employee.hourlyRate || pay.hourlyRate
            if (pay.monthlySalary) employee.monthlySalary = employee.monthlySalary || pay.monthlySalary
          }
          employeeDefaults(employee)
        }
        parsed.attendance = parsed.attendance.filter(
          (item) => !isSaturdayKey(item.date),
        )
        memoryDb = parsed
        saveDb(memoryDb)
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
  // אין תפוגה לפי זמן: session נשאר תקף עד התנתקות מפורשת.
  // טוקן לא מוכר (למשל אחרי איפוס נתוני הדמו) עדיין לא תקף.
  if (!session) throw new Error('SESSION_EXPIRED')
  return session
}

function requireManager(db, params) {
  const session = findSession(db, params.session)
  if (session.role !== 'manager') throw new Error('FORBIDDEN')
  return session
}

function getTodayStatus(db, employeeId) {
  const today = todayKey()
  const record = db.attendance.find(
    (item) => item.employeeId === employeeId && item.date === today,
  )
  const employee = (db.employees || []).find((item) => item.id === employeeId)
  // רשומת "סימון נוכחות" של עובדת גלובלית: קיימת רשומה בלי שעות.
  const marked = Boolean(record && !record.start && !record.end)
  if (!record) return { start: '', end: '', total: '', marked: false, payType: employee?.payType || 'hourly' }
  return {
    start: record.start || '',
    end: record.end || '',
    total: record.total || '',
    marked,
    payType: employee?.payType || 'hourly',
  }
}

// עובדת גלובלית (שכר חודשי קבוע) בלבד — לסימון נוכחות.
function requireGlobalEmployee(db, employeeId) {
  const employee = (db.employees || []).find((item) => item.id === employeeId)
  if (!employee || employee.payType !== 'monthly') throw new Error('NOT_GLOBAL_EMPLOYEE')
  return employee
}

// עובדת גלובלית לא מזינה שעות — כניסה/יציאה עם שעות, הזנה ידנית
// ועריכת רשומת שעות חסומות לה.
function forbidHoursForGlobal(db, employeeId) {
  const employee = (db.employees || []).find((item) => item.id === employeeId)
  if (employee && employee.payType === 'monthly') throw new Error('NOT_GLOBAL_EMPLOYEE')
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

  if (pin === MANAGER.pin) {
    const token = uid()
    // התחברות חדשה מחליפה session קודם של אותו משתמש.
    db.sessions = db.sessions.filter((item) => item.employeeId !== MANAGER.id)
    db.sessions.push({ token, employeeId: MANAGER.id, role: 'manager', createdAt: Date.now() })
    saveDb(db)
    return {
      session: token,
      employeeId: MANAGER.id,
      name: MANAGER.name,
      role: 'manager',
      language: 'he',
      status: { start: '', end: '', total: '' },
    }
  }

  const employee = db.employees.find(
    (item) => item.pin === pin && item.active,
  )
  if (!employee) throw new Error('INVALID_PIN')

  const token = uid()
  // התחברות חדשה מחליפה session קודם של אותה עובדת.
  db.sessions = db.sessions.filter((item) => item.employeeId !== employee.id)
  db.sessions.push({ token, employeeId: employee.id, role: 'staff', createdAt: Date.now() })
  saveDb(db)

  return {
    session: token,
    employeeId: employee.id,
    name: employee.name,
    role: 'staff',
    language: employee.language || 'he',
    phone: employee.phone || '',
    payType: employee.payType || 'hourly',
    status: getTodayStatus(db, employee.id),
  }
}

function startWork(db, params) {
  const session = findSession(db, params.session)
  forbidHoursForGlobal(db, session.employeeId)
  if (isSaturdayKey(todayKey())) throw new Error('NO_WORK_SATURDAY')
  if (isClosedDay(db, todayKey())) throw new Error('NO_WORK_CLOSED_DAY')
  const status = getTodayStatus(db, session.employeeId)
  if (status.start) throw new Error('ALREADY_STARTED')

  const start = nowTime()
  db.attendance.push({
    id: uid(),
    employeeId: session.employeeId,
    date: todayKey(),
    start,
    end: '',
    total: '',
    reportType: 'נוכחות',
    note: '',
  })
  logChange(db, {
    employeeId: session.employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'clock-in',
    summary: `כניסה ${start}`,
    date: todayKey(),
  })
  saveDb(db)

  return { status: getTodayStatus(db, session.employeeId) }
}

function endWork(db, params) {
  const session = findSession(db, params.session)
  if (isSaturdayKey(todayKey())) throw new Error('NO_WORK_SATURDAY')
  if (isClosedDay(db, todayKey())) throw new Error('NO_WORK_CLOSED_DAY')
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
  logChange(db, {
    employeeId: session.employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'clock-out',
    summary: `יציאה ${record.end}`,
    date: today,
  })
  saveDb(db)

  return { status: getTodayStatus(db, session.employeeId) }
}

// סימון נוכחות בלחיצה אחת — לעובדת גלובלית בלבד.
// נוצרת רשומת נוכחות להיום בלי שעות (start/end ריקים); היא נספרת
// כיום עבודה בסיכום החודשי ובאישור החודשי, בלי סה״כ שעות.
function markWorked(db, params) {
  const session = findSession(db, params.session)
  requireGlobalEmployee(db, session.employeeId)
  if (isSaturdayKey(todayKey())) throw new Error('NO_WORK_SATURDAY')
  if (isClosedDay(db, todayKey())) throw new Error('NO_WORK_CLOSED_DAY')
  const status = getTodayStatus(db, session.employeeId)
  if (status.start || status.marked) throw new Error('ALREADY_STARTED')

  db.attendance.push({
    id: uid(),
    employeeId: session.employeeId,
    date: todayKey(),
    start: '',
    end: '',
    total: '',
    reportType: 'נוכחות',
    note: '',
  })
  // דיווח חדש בחודש שאושר מבטל את האישור — צריך לאשר מחדש.
  clearConfirmation(db, session.employeeId, todayKey().slice(0, 7))
  logChange(db, {
    employeeId: session.employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'mark',
    summary: 'סומנה נוכחות',
    date: todayKey(),
  })
  saveDb(db)

  return { status: getTodayStatus(db, session.employeeId) }
}

// ביטול סימון נוכחות של היום — לעובדת גלובלית בלבד.
// מוחק רק רשומת סימון (בלי שעות); רשומת שעות עם זמנים לא נמחקת כאן.
function unmarkWorked(db, params) {
  const session = findSession(db, params.session)
  requireGlobalEmployee(db, session.employeeId)
  const today = todayKey()
  const index = db.attendance.findIndex(
    (item) =>
      item.employeeId === session.employeeId &&
      item.date === today &&
      !item.start &&
      !item.end,
  )
  if (index === -1) throw new Error('NOT_MARKED')
  db.attendance.splice(index, 1)
  clearConfirmation(db, session.employeeId, today.slice(0, 7))
  logChange(db, {
    employeeId: session.employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'unmark',
    summary: 'בוטל סימון נוכחות',
    date: today,
  })
  saveDb(db)

  return { status: getTodayStatus(db, session.employeeId) }
}

// סימון יום עבודה בתאריך נתון לעובדת גלובלית — להוספה ידנית
// של יום עבודה מגיליון היום (העובדת עצמה) או מפרטי העובדת
// בסיכום (המנהל, לכל עובדת). חודש מאושר חסום לעובדת, מותר
// למנהל (ומבטל את האישור). שבת ויום סגור חסומים; אין סימון
// כפול לאותו יום ואין סימון של יום עתידי.
function markWorkedOnDate(db, params) {
  const session = findSession(db, params.session)
  const date = String(params.date || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('INVALID_MANUAL_DATA')
  if (date > todayKey()) throw new Error('INVALID_MANUAL_DATA')
  const employeeId = session.role === 'manager'
    ? String(params.employeeId || '')
    : session.employeeId
  if (!employeeId) throw new Error('INVALID_MANUAL_DATA')
  requireGlobalEmployee(db, employeeId)
  if (isSaturdayKey(date)) throw new Error('NO_WORK_SATURDAY')
  if (isClosedDay(db, date)) throw new Error('NO_WORK_CLOSED_DAY')
  const existing = db.attendance.find(
    (item) => item.employeeId === employeeId && item.date === date,
  )
  if (existing) throw new Error('ALREADY_STARTED')
  // חודש שאושר נעול — העובדת לא יכולה להוסיף בו דיווחים.
  requireMonthUnlocked(db, session, employeeId, date.slice(0, 7))

  db.attendance.push({
    id: uid(),
    employeeId,
    date,
    start: '',
    end: '',
    total: '',
    reportType: 'ידני',
    note: '',
  })
  // דיווח חדש בחודש שאושר מבטל את האישור — צריך לאשר מחדש.
  clearConfirmation(db, employeeId, date.slice(0, 7))
  logChange(db, {
    employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'mark',
    summary: `סומנה נוכחות ${formatDateShort(date)}`,
    date,
  })
  saveDb(db)

  return { saved: true }
}

function saveManual(db, params) {
  const session = findSession(db, params.session)
  // מנהל יכול להזין דיווח ידני לעובדת אחרת (מפרטי העובדת בסיכום);
  // עובדת מזינה רק לעצמה.
  const targetEmployeeId = session.role === 'manager' && params.employeeId
    ? String(params.employeeId)
    : session.employeeId
  forbidHoursForGlobal(db, targetEmployeeId)
  const start = parseTime(params.start)
  const end = parseTime(params.end)

  if (!params.date || start == null || end == null) {
    throw new Error('INVALID_MANUAL_DATA')
  }
  if (isSaturdayKey(params.date)) throw new Error('NO_WORK_SATURDAY')
  if (isClosedDay(db, params.date)) throw new Error('NO_WORK_CLOSED_DAY')
  // מנהל לא מזין דיווחים לעתיד (הזרימה שלו מציעה רק ימים שעברו/היום).
  if (session.role === 'manager' && String(params.date) > todayKey()) {
    throw new Error('INVALID_MANUAL_DATA')
  }
  if (end - start < 0) throw new Error('INVALID_TIME_RANGE')
  // חודש שאושר נעול — העובדת לא יכולה להוסיף בו דיווחים.
  // (למנהל מותר — requireMonthUnlocked מדלג על מנהל.)
  requireMonthUnlocked(db, session, targetEmployeeId, String(params.date).slice(0, 7))

  // עריכת דיווח קיים (המנהל, משורת השבוע בפרטי עובדת): עדכון
  // במקום של אותה רשומה — בלי ליצור כפילות לאותו תאריך.
  if (params.recordId) {
    const record = db.attendance.find(
      (item) => item.id === String(params.recordId) && item.employeeId === targetEmployeeId,
    )
    if (!record) throw new Error('HISTORY_RECORD_NOT_FOUND')
    const oldStart = record.start
    const oldEnd = record.end
    record.start = params.start
    record.end = params.end
    record.total = formatTotal(end - start)
    record.note = String(params.note || '')
    // עריכת דיווח בחודש שאושר מבטלת את האישור — צריך לאשר מחדש.
    clearConfirmation(db, targetEmployeeId, String(params.date).slice(0, 7))
    logChange(db, {
      employeeId: targetEmployeeId,
      actorName: actorNameFor(db, session),
      actorRole: session.role,
      kind: 'manual-edit',
      summary: `עריכת שעות ${formatDateShort(params.date)}: ${params.start}–${params.end} (היה: ${oldStart}–${oldEnd})`,
      date: String(params.date),
    })
    saveDb(db)
    return { saved: true }
  }

  db.attendance.push({
    id: uid(),
    employeeId: targetEmployeeId,
    date: String(params.date),
    start: params.start,
    end: params.end,
    total: formatTotal(end - start),
    reportType: 'ידני',
    note: String(params.note || ''),
  })
  // דיווח חדש בחודש שאושר מבטל את האישור — צריך לאשר מחדש.
  clearConfirmation(db, targetEmployeeId, String(params.date).slice(0, 7))
  logChange(db, {
    employeeId: targetEmployeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'manual-add',
    summary: `נוספו שעות ${params.start}–${params.end}`,
    date: String(params.date),
  })
  saveDb(db)

  return { saved: true }
}

function saveAbsence(db, params) {
  const session = findSession(db, params.session)

  if (!params.from || !params.to || !params.type) {
    throw new Error('INVALID_ABSENCE_DATA')
  }
  // חודש שאושר נעול — העובדת לא יכולה להוסיף בו היעדרות.
  requireRangeUnlocked(db, session, session.employeeId, String(params.from), String(params.to))

  db.absences.push({
    id: uid(),
    employeeId: session.employeeId,
    type: String(params.type),
    from: String(params.from),
    to: String(params.to),
    note: String(params.note || ''),
    createdAt: Date.now(),
  })
  clearConfirmationsForRange(db, session.employeeId, String(params.from), String(params.to))
  logChange(db, {
    employeeId: session.employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'absence-add',
    summary: `נוספה היעדרות ${params.type} ${formatRangeShort(params.from, params.to)}`,
    date: String(params.from),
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

    // עובדת גלובלית לא עורכת רשומות שעות (גם לא רשומות דמו ישנות).
    forbidHoursForGlobal(db, session.employeeId)

    const start = parseTime(params.start)
    const end = parseTime(params.end)
    if (!params.date || start == null || end == null || end - start < 0) {
      throw new Error('INVALID_HISTORY_UPDATE')
    }
    if (isSaturdayKey(params.date)) throw new Error('NO_WORK_SATURDAY')
    if (isClosedDay(db, params.date)) throw new Error('NO_WORK_CLOSED_DAY')

    const oldMonth = String(record.date).slice(0, 7)
    const oldDate = record.date
    const oldStart = record.start
    const oldEnd = record.end
    // חודש שאושר נעול — העובדת לא יכולה לערוך בו דיווחים
    // (גם לא להעביר דיווח מחודש נעול לחודש אחר, ולהפך).
    requireMonthUnlocked(db, session, session.employeeId, oldMonth)
    requireMonthUnlocked(db, session, session.employeeId, String(params.date).slice(0, 7))
    record.date = String(params.date)
    record.start = params.start
    record.end = params.end
    record.total = formatTotal(end - start)
    record.note = String(params.note || '')
    logChange(db, {
      employeeId: session.employeeId,
      actorName: actorNameFor(db, session),
      actorRole: session.role,
      kind: 'attendance-edit',
      summary: String(params.date) === oldDate
        ? `עריכת שעות ${formatDateShort(params.date)}: ${params.start}–${params.end} (היה: ${oldStart}–${oldEnd})`
        : `עריכת שעות ${formatDateShort(params.date)}: ${params.start}–${params.end} (היה: ${formatDateShort(oldDate)} ${oldStart}–${oldEnd})`,
      date: String(params.date),
    })
    // עריכת דיווח בחודש שאושר מבטלת את האישור (גם החודש הישן וגם החדש).
    clearConfirmation(db, session.employeeId, oldMonth)
    clearConfirmation(db, session.employeeId, String(params.date).slice(0, 7))
  } else {
    const record = db.absences.find(
      (item) => item.id === recordId && item.employeeId === session.employeeId,
    )
    if (!record) throw new Error('HISTORY_RECORD_NOT_FOUND')

    if (!params.from || !params.to || !params.type) {
      throw new Error('INVALID_HISTORY_UPDATE')
    }

    const oldFrom = record.from
    const oldTo = record.to
    const oldType = record.type
    // חודש שאושר נעול — העובדת לא יכולה לערוך בו היעדרות.
    requireRangeUnlocked(db, session, session.employeeId, oldFrom, oldTo)
    requireRangeUnlocked(db, session, session.employeeId, String(params.from), String(params.to))
    record.from = String(params.from)
    record.to = String(params.to)
    record.type = String(params.type)
    record.note = String(params.note || '')
    logChange(db, {
      employeeId: session.employeeId,
      actorName: actorNameFor(db, session),
      actorRole: session.role,
      kind: 'absence-edit',
      summary: `עריכת היעדרות ${params.type} ${formatRangeShort(params.from, params.to)} (היה: ${oldType} ${formatRangeShort(oldFrom, oldTo)})`,
      date: String(params.from),
    })
    clearConfirmationsForRange(db, session.employeeId, oldFrom, oldTo)
    clearConfirmationsForRange(db, session.employeeId, String(params.from), String(params.to))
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

  // מנהל יכול למחוק רשומה של כל עובדת (employeeId); עובדת רק את שלה.
  const targetEmployeeId = session.role === 'manager' && params.employeeId
    ? String(params.employeeId)
    : session.employeeId
  const list = params.source === 'attendance' ? db.attendance : db.absences
  const index = list.findIndex(
    (item) =>
      item.id === params.recordId && item.employeeId === targetEmployeeId,
  )
  if (index === -1) throw new Error('HISTORY_RECORD_NOT_FOUND')

  const removed = list[index]
  // חודש שאושר נעול — העובדת לא יכולה למחוק בו דיווחים.
  if (params.source === 'attendance') {
    requireMonthUnlocked(db, session, targetEmployeeId, String(removed.date).slice(0, 7))
  } else {
    requireRangeUnlocked(db, session, targetEmployeeId, removed.from, removed.to)
  }
  list.splice(index, 1)
  logChange(db, {
    employeeId: targetEmployeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: params.source === 'attendance' ? 'attendance-delete' : 'absence-delete',
    summary: params.source === 'attendance'
      ? (removed.start || removed.end
        ? `נמחקה רשומת שעות ${formatDateShort(removed.date)} ${removed.start}–${removed.end}`
        : `נמחק סימון נוכחות ${formatDateShort(removed.date)}`)
      : `נמחקה היעדרות ${removed.type} ${formatRangeShort(removed.from, removed.to)}`,
    date: params.source === 'attendance' ? String(removed.date) : String(removed.from),
  })
  // מחיקת דיווח בחודש שאושר מבטלת את האישור.
  if (params.source === 'attendance') {
    clearConfirmation(db, targetEmployeeId, String(removed.date).slice(0, 7))
  } else {
    clearConfirmationsForRange(db, targetEmployeeId, removed.from, removed.to)
  }
  saveDb(db)

  return { deleted: true }
}

function getShifts(db, params) {
  const session = findSession(db, params.session)
  const from = String(params.from || '')
  const to = String(params.to || '')
  let list = Array.isArray(db.shifts) ? db.shifts : []
  if (session.role === 'manager' && params.employeeId) {
    list = list.filter((item) => item.employeeId === String(params.employeeId))
  } else if (session.role !== 'manager') {
    list = list.filter((item) => item.employeeId === session.employeeId)
  }
  if (from) list = list.filter((item) => item.date >= from)
  if (to) list = list.filter((item) => item.date <= to)
  const names = new Map(db.employees.map((item) => [item.id, item.name]))
  const shifts = list
    .map((item) => ({
      id: item.id,
      employeeId: item.employeeId,
      employeeName: names.get(item.employeeId) || '',
      date: item.date,
      kind: item.kind,
      kindLabel: SHIFT_KINDS[item.kind] || item.kind,
    }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
  // ימים סגורים בטווח המבוקש — כדי שהפרונט יציג אותם כסגורים
  // (בלוח המשמרות של המנהל וב"המשמרות שלי" של העובדת).
  const closedDays = (Array.isArray(db.closedDays) ? db.closedDays : [])
    .filter((item) => {
      const rangeFrom = String(item.from || item.date || '')
      const rangeTo = String(item.to || item.date || rangeFrom)
      if (!rangeFrom || !rangeTo) return false
      if (from && rangeTo < from) return false
      if (to && rangeFrom > to) return false
      return true
    })
    .map((item) => ({ id: item.id, from: String(item.from || item.date || ''), to: String(item.to || item.date || item.from || ''), reason: item.reason || '' }))
    .sort((a, b) => String(a.from).localeCompare(String(b.from)))
  return { shifts, closedDays }
}

// --- אישור שעות חודשי (אוטומטי בסוף החודש) ---
// חודש "סגור" הוא כל חודש שקדם לחודש הנוכחי. העובדת רואה כרטיס
// אישור לחודש סגור שיש בו דיווחים; אין אפשרות "דיווח על בעיה" —
// אם משהו לא נכון היא מתקנת את הדיווחים (עריכה קיימת) ואז מאשרת.
// כל שינוי בדיווח של חודש שאושר מבטל את האישור (חוזר ל"ממתין").

function currentMonthKey() {
  return todayKey().slice(0, 7)
}

function isClosedMonth(month) {
  return /^\d{4}-\d{2}$/.test(String(month || '')) && String(month) < currentMonthKey()
}

function clearConfirmation(db, employeeId, month) {
  if (!Array.isArray(db.confirmations)) return
  const before = db.confirmations.length
  db.confirmations = db.confirmations.filter(
    (item) => !(item.employeeId === employeeId && item.month === month),
  )
  if (db.confirmations.length !== before) saveDb(db)
}

function clearConfirmationsForRange(db, employeeId, from, to) {
  if (!from || !to) return
  for (const key of daysInclusiveKeys(from, to)) {
    clearConfirmation(db, employeeId, key.slice(0, 7))
  }
}

// --- נעילת חודש לאחר אישור + יומן שינויים ---
// חודש שאושר ננעל לעובדת: היא לא יכולה לערוך, להוסיף או למחוק
// דיווחים בו. רק המנהל יכול לפתוח את הנעילה (unlockMonth).
// עריכה של המנהל בחודש נעול מותרת, ומבטלת את האישור (כמו קודם).

function isMonthLocked(db, employeeId, month) {
  return (db.confirmations || []).some(
    (item) => item.employeeId === employeeId && item.month === month,
  )
}

function requireMonthUnlocked(db, session, employeeId, month) {
  if (session?.role === 'manager') return
  if (isMonthLocked(db, employeeId, month)) throw new Error('MONTH_LOCKED')
}

function requireRangeUnlocked(db, session, employeeId, from, to) {
  if (!from || !to) return
  const months = new Set()
  for (const key of daysInclusiveKeys(from, to)) months.add(key.slice(0, 7))
  for (const month of months) requireMonthUnlocked(db, session, employeeId, month)
}

function actorNameFor(db, session) {
  if (session?.role === 'manager') return MANAGER.name
  const employee = (db.employees || []).find((item) => item.id === session?.employeeId)
  return employee ? employee.name : ''
}

function employeeNameFor(db, employeeId) {
  const employee = (db.employees || []).find((item) => item.id === employeeId)
  return employee ? employee.name : ''
}

// רישום שינוי ביומן. נשמר ב-localStorage עם שאר הנתונים;
// נשמרים עד 500 הרשומות האחרונות.
function logChange(db, { employeeId, actorName, actorRole, kind, summary, date }) {
  if (!Array.isArray(db.auditLog)) db.auditLog = []
  db.auditLog.push({
    id: uid(),
    at: new Date().toISOString(),
    employeeId: String(employeeId || ''),
    employeeName: employeeNameFor(db, employeeId),
    actorName: String(actorName || ''),
    actorRole: actorRole === 'manager' ? 'manager' : 'staff',
    kind: String(kind || ''),
    summary: String(summary || ''),
    date: String(date || ''),
  })
  if (db.auditLog.length > 500) db.auditLog = db.auditLog.slice(-500)
}

function formatDateShort(key) {
  const parts = String(key || '').split('-')
  if (parts.length !== 3) return String(key || '')
  return `${parts[2]}.${parts[1]}`
}

function formatRangeShort(from, to) {
  if (!to || to === from) return formatDateShort(from)
  return `${formatDateShort(from)}–${formatDateShort(to)}`
}

// שם חודש קריא בעברית: '2026-11' ← 'נובמבר 2026'.
function formatMonthHe(monthKey) {
  const [year, month] = String(monthKey || '').split('-').map(Number)
  if (!year || !month) return String(monthKey || '')
  return new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  )
}

// חודשים סגורים שיש בהם דיווחים, עם מצב האישור של העובדת המחוברת.
function getMyConfirmations(db, params) {
  const session = findSession(db, params.session)
  if (session.role === 'manager') throw new Error('FORBIDDEN')
  const employeeId = session.employeeId
  const months = new Set()
  for (const record of db.attendance) {
    if (record.employeeId === employeeId) months.add(String(record.date).slice(0, 7))
  }
  for (const absence of db.absences) {
    if (absence.employeeId !== employeeId) continue
    for (const key of daysInclusiveKeys(absence.from, absence.to)) {
      months.add(key.slice(0, 7))
    }
  }
  const current = currentMonthKey()
  const result = [...months]
    .filter((month) => month < current)
    .sort()
    .reverse()
    .slice(0, 12)
    .map((month) => {
      const found = (db.confirmations || []).find(
        (item) => item.employeeId === employeeId && item.month === month,
      )
      return {
        month,
        status: found ? 'confirmed' : 'pending',
        confirmedAt: found ? found.confirmedAt : null,
      }
    })
  return { confirmations: result }
}

function confirmMonth(db, params) {
  const session = findSession(db, params.session)
  if (session.role === 'manager') throw new Error('FORBIDDEN')
  const month = String(params.month || '')
  if (!isClosedMonth(month)) throw new Error('INVALID_MONTH')
  if (!Array.isArray(db.confirmations)) db.confirmations = []
  const employeeId = session.employeeId
  const existing = db.confirmations.find(
    (item) => item.employeeId === employeeId && item.month === month,
  )
  const confirmedAt = new Date().toISOString()
  if (existing) {
    existing.confirmedAt = confirmedAt
  } else {
    db.confirmations.push({ employeeId, month, confirmedAt })
  }
  logChange(db, {
    employeeId,
    actorName: actorNameFor(db, session),
    actorRole: session.role,
    kind: 'confirm',
    summary: `אישרה את חודש ${formatMonthHe(month)}`,
    date: month,
  })
  saveDb(db)
  return { month, status: 'confirmed', confirmedAt }
}

// פתיחת נעילה של חודש שאושר — מנהל בלבד. האישור חוזר ל"ממתין",
// והעובדת צריכה לאשר מחדש אחרי כל שינוי. הפתיחה נרשמת ביומן.
function unlockMonth(db, params) {
  requireManager(db, params)
  const employeeId = String(params.employeeId || '')
  const month = String(params.month || '')
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('INVALID_MONTH')
  if (!Array.isArray(db.confirmations)) db.confirmations = []
  const index = db.confirmations.findIndex(
    (item) => item.employeeId === employeeId && item.month === month,
  )
  if (index === -1) throw new Error('NOT_CONFIRMED')
  db.confirmations.splice(index, 1)
  const session = findSession(db, params.session)
  logChange(db, {
    employeeId,
    actorName: actorNameFor(db, session),
    actorRole: 'manager',
    kind: 'unlock',
    summary: `נפתחה נעילת ${formatMonthHe(month)}`,
    date: month,
  })
  saveDb(db)
  return { month, status: 'pending', unlocked: true }
}

// יומן שינויים — מנהל בלבד. החדש ביותר ראשון; סינון לפי עובדת
// ו/או חודש (החודש נגזר מתאריך הרשומה).
function getAuditLog(db, params) {
  requireManager(db, params)
  const employeeId = String(params.employeeId || '')
  const month = String(params.month || '')
  const limit = Math.min(Math.max(Number(params.limit) || 200, 1), 500)
  let entries = Array.isArray(db.auditLog) ? [...db.auditLog] : []
  if (employeeId) entries = entries.filter((item) => item.employeeId === employeeId)
  if (month) entries = entries.filter((item) => String(item.date || '').slice(0, 7) === month)
  entries.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
  return { entries: entries.slice(0, limit) }
}

// מצב האישור לכל העובדות הפעילות בחודש נתון (מנהל בלבד).
function getConfirmations(db, params) {
  requireManager(db, params)
  const month = String(params.month || currentMonthKey())
  const confirmations = db.employees
    .filter((item) => item.active)
    .map((employee) => {
      const found = (db.confirmations || []).find(
        (item) => item.employeeId === employee.id && item.month === month,
      )
      return {
        employeeId: employee.id,
        name: employee.name,
        status: found ? 'confirmed' : 'pending',
        confirmedAt: found ? found.confirmedAt : null,
      }
    })
  return { month, confirmations }
}

// סקירת אישורים לחודשים סגורים — מנהל בלבד. לכל חודש סגור שיש
// בו דיווחים או אישורים: כמה עובדות אישרו מתוך כמה פעילות.
// מאפשר למנהל לראות בקלות איזה חודש אושר, ולעבור אליו.
function getRoster(db, params) {
  requireManager(db, params)
  return {
    employees: db.employees
      .filter((item) => item.active)
      .map((item) => ({
        id: item.id,
        name: item.name,
        payType: item.payType,
        hourlyRate: item.hourlyRate || null,
        monthlySalary: item.monthlySalary || null,
      })),
  }
}

function saveShift(db, params) {
  requireManager(db, params)
  const employeeId = String(params.employeeId || '')
  const date = String(params.date || '')
  const kind = String(params.kind || '')
  if (!employeeId || !date || !['full', 'morning', 'afternoon'].includes(kind)) {
    throw new Error('INVALID_SHIFT_DATA')
  }
  if (isSaturdayKey(date)) throw new Error('NO_WORK_SATURDAY')
  if (isClosedDay(db, date)) throw new Error('NO_WORK_CLOSED_DAY')
  // משמרות שעברו נעולות — המנהל לא יכול לשנות משמרת בעבר.
  if (date < todayKey()) throw new Error('PAST_SHIFT_LOCKED')
  if (!db.employees.some((item) => item.id === employeeId && item.active)) {
    throw new Error('INVALID_SHIFT_DATA')
  }
  const shifts = Array.isArray(db.shifts) ? db.shifts : []
  const existing = shifts.find(
    (item) => item.employeeId === employeeId && item.date === date,
  )
  if (existing) {
    existing.kind = kind
  } else {
    shifts.push({ id: uid(), employeeId, date, kind })
  }
  db.shifts = shifts
  saveDb(db)
  return { saved: true }
}

function deleteShift(db, params) {
  requireManager(db, params)
  const shifts = Array.isArray(db.shifts) ? db.shifts : []
  const index = shifts.findIndex(
    (item) =>
      (params.shiftId && item.id === params.shiftId) ||
      (params.employeeId && params.date &&
        item.employeeId === String(params.employeeId) && item.date === String(params.date)),
  )
  if (index === -1) throw new Error('SHIFT_NOT_FOUND')
  // משמרת בעבר נעולה למחיקה.
  if (shifts[index].date < todayKey()) throw new Error('PAST_SHIFT_LOCKED')
  shifts.splice(index, 1)
  db.shifts = shifts
  saveDb(db)
  return { deleted: true }
}

// העתקת משמרות משבוע לשבוע — כדי שהמנהל לא יצטרך להזין
// משמרת־משמרת כל שבוע. מעתיקים את כל המשמרות של שבוע המקור
// (ראשון–חמישי, אותו סוג משמרת) לאותו יום בשבוע בשבוע היעד.
// אם בשבוע היעד כבר יש משמרות — בלי overwrite מחזירים
// needsConfirm:true והפרונט שואל אישור לפני הדריסה; עם
// overwrite מוחקים קודם את כל משמרות שבוע היעד. ימים סגורים
// (ושבת) בשבוע היעד מדולגים — לא משובצת בהם משמרת.
function copyShifts(db, params) {
  requireManager(db, params)
  const fromWeekStart = String(params.fromWeekStart || '')
  const toWeekStart = String(params.toWeekStart || '')
  const overwrite = params.overwrite === true
  const keyPattern = /^\d{4}-\d{2}-\d{2}$/
  if (!keyPattern.test(fromWeekStart) || !keyPattern.test(toWeekStart)) {
    throw new Error('INVALID_COPY_DATA')
  }
  const fromSunday = new Date(`${fromWeekStart}T12:00:00`)
  const toSunday = new Date(`${toWeekStart}T12:00:00`)
  if (
    Number.isNaN(fromSunday.getTime()) || Number.isNaN(toSunday.getTime())
    || fromSunday.getDay() !== 0 || toSunday.getDay() !== 0
    || fromWeekStart === toWeekStart
  ) {
    throw new Error('INVALID_COPY_DATA')
  }
  const shifts = Array.isArray(db.shifts) ? db.shifts : []
  const sourceKeys = [0, 1, 2, 3, 4].map((day) => todayKey(addDays(fromSunday, day)))
  const targetKeys = [0, 1, 2, 3, 4].map((day) => todayKey(addDays(toSunday, day)))
  const sourceShifts = shifts.filter((item) => sourceKeys.includes(item.date))
  const existingTarget = shifts.filter((item) => targetKeys.includes(item.date))
  if (!overwrite && existingTarget.length > 0) {
    return {
      copied: 0,
      skippedClosed: 0,
      skippedPast: 0,
      replaced: 0,
      sourceCount: sourceShifts.length,
      existingCount: existingTarget.length,
      needsConfirm: true,
    }
  }
  let replaced = 0
  if (overwrite && existingTarget.length > 0) {
    // דריסה מוחקת רק משמרות של היום והעתיד — משמרות בעבר נשארות.
    const deletable = existingTarget.filter((item) => item.date >= todayKey())
    db.shifts = shifts.filter((item) => !(targetKeys.includes(item.date) && item.date >= todayKey()))
    replaced = deletable.length
  }
  let copied = 0
  let skippedClosed = 0
  let skippedPast = 0
  for (const shift of sourceShifts) {
    const dayIndex = sourceKeys.indexOf(shift.date)
    if (dayIndex === -1) continue
    const targetDate = targetKeys[dayIndex]
    // אין העתקה אל תאריכים שעברו — כמו ימים סגורים, הם מדולגים.
    if (targetDate < todayKey()) {
      skippedPast += 1
      continue
    }
    if (isSaturdayKey(targetDate) || isClosedDay(db, targetDate)) {
      skippedClosed += 1
      continue
    }
    const employee = (db.employees || []).find((item) => item.id === shift.employeeId)
    if (!employee || !employee.active) continue
    db.shifts.push({ id: uid(), employeeId: shift.employeeId, date: targetDate, kind: shift.kind })
    copied += 1
  }
  saveDb(db)
  return {
    copied,
    skippedClosed,
    skippedPast,
    replaced,
    sourceCount: sourceShifts.length,
    existingCount: existingTarget.length,
    needsConfirm: false,
  }
}

function getTodayOverview(db, params) {
  requireManager(db, params)
  const today = todayKey()
  const overview = db.employees
    .filter((item) => item.active)
    .map((employee) => {
      const shift = (db.shifts || []).find(
        (item) => item.employeeId === employee.id && item.date === today,
      )
      const record = db.attendance.find(
        (item) => item.employeeId === employee.id && item.date === today,
      )
      const absence = db.absences.find(
        (item) =>
          item.employeeId === employee.id &&
          item.from <= today &&
          today <= item.to,
      )
      return {
        employeeId: employee.id,
        name: employee.name,
        payType: employee.payType || 'hourly',
        shiftKind: shift ? shift.kind : null,
        shiftKindLabel: shift ? SHIFT_KINDS[shift.kind] || shift.kind : null,
        start: record?.start || '',
        end: record?.end || '',
        total: record?.total || '',
        // סימון נוכחות של עובדת גלובלית: רשומה להיום בלי שעות.
        marked: Boolean(record && !record.start && !record.end),
        absenceType: absence ? absence.type : null,
      }
    })
  const closedToday = (Array.isArray(db.closedDays) ? db.closedDays : []).find(
    (item) => {
      const rangeFrom = String(item.from || item.date || '')
      const rangeTo = String(item.to || item.date || rangeFrom)
      return rangeFrom && rangeTo && rangeFrom <= today && today <= rangeTo
    },
  )
  return {
    date: today,
    isSaturday: isSaturdayKey(today),
    isClosedDay: Boolean(closedToday),
    closedReason: closedToday ? closedToday.reason || '' : '',
    overview,
  }
}

// חישוב חודשי לעובדת אחת: ימים, שעות, היעדרויות, ימי חג בתשלום
// ושכר ברוטו.
function computeMonth(db, employee, month) {
  const records = db.attendance.filter(
    (item) =>
      item.employeeId === employee.id &&
      String(item.date).slice(0, 7) === month,
  )
  const daysWorked = new Set(records.map((item) => item.date)).size
  let minutes = 0
  for (const record of records) {
    const start = parseTime(record.start)
    const end = parseTime(record.end)
    const direct = start != null && end != null ? end - start : parseTime(record.total)
    if (Number.isFinite(direct) && direct >= 0) minutes += direct
  }
  const totalHours = Math.round((minutes / 60) * 100) / 100
  let vacationDays = 0
  let sickDays = 0
  for (const absence of db.absences.filter((item) => item.employeeId === employee.id)) {
    for (const key of daysInclusiveKeys(absence.from, absence.to)) {
      if (key.slice(0, 7) === month) {
        if (absence.type === 'חופשה') vacationDays += 1
        else if (absence.type === 'מחלה') sickDays += 1
      }
    }
  }
  // ימים סגורים (חגים) בחודש — בתשלום, חוץ משבת שאינה משולמת.
  // התשלום נגזר מרשימת הימים הסגורים בלוח השנה, לא מרשומת
  // היעדרות. חודשית: המשכורת ממשיכה כרגיל (אין תוספת). שעתית:
  // שכר יומי ממוצע ב־3 החודשים האחרונים (סך שכר / ימים שעבדה)
  // לכל יום סגור.
  const closedKeys = new Set()
  for (const item of Array.isArray(db.closedDays) ? db.closedDays : []) {
    for (const key of daysInclusiveKeys(item.from || item.date, item.to || item.date)) {
      if (key.slice(0, 7) === month && !isSaturdayKey(key)) closedKeys.add(key)
    }
  }
  const closedPaidDays = closedKeys.size
  let closedPay = 0
  if (employee.payType !== 'monthly' && closedPaidDays > 0) {
    const rate = employee.hourlyRate || 0
    const prevMonths = [1, 2, 3].map((n) => {
      const d = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 - n, 1)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    })
    let prevMinutes = 0
    const prevDays = new Set()
    for (const record of db.attendance.filter((item) => item.employeeId === employee.id)) {
      if (!prevMonths.includes(String(record.date).slice(0, 7))) continue
      prevDays.add(record.date)
      const start = parseTime(record.start)
      const end = parseTime(record.end)
      const direct = start != null && end != null ? end - start : parseTime(record.total)
      if (Number.isFinite(direct) && direct >= 0) prevMinutes += direct
    }
    const avgDailyWage = prevDays.size > 0 ? ((prevMinutes / 60) * rate) / prevDays.size : 0
    closedPay = Math.round(closedPaidDays * avgDailyWage * 100) / 100
  }
  const hoursPay = Math.round(totalHours * (employee.hourlyRate || 0) * 100) / 100
  const pay =
    employee.payType === 'monthly'
      ? employee.monthlySalary || 0
      : Math.round((hoursPay + closedPay) * 100) / 100
  return {
    employeeId: employee.id,
    name: employee.name,
    payType: employee.payType,
    hourlyRate: employee.hourlyRate || null,
    monthlySalary: employee.monthlySalary || null,
    daysWorked,
    totalMinutes: minutes,
    totalHours,
    vacationDays,
    sickDays,
    closedPaidDays,
    closedPay,
    pay,
  }
}

function getPayroll(db, params) {
  requireManager(db, params)
  const month = String(params.month || todayKey().slice(0, 7))
  const employees = db.employees
    .filter((item) => item.active)
    .map((employee) => computeMonth(db, employee, month))
  const totalPay = Math.round(employees.reduce((sum, item) => sum + item.pay, 0) * 100) / 100
  // נטו לכל עובדת ולחודש — מאותו מנוע תלושים כמו getPayrollFull,
  // כדי שהשורה התמציתית וסרגל הסיכום יציגו נטו בלי קריאה נוספת.
  let totalNet = 0
  for (const employee of db.employees.filter((item) => item.active)) {
    const summary = employees.find((item) => item.employeeId === employee.id)
    const ytd = computeYearToDate(db, employee, month.slice(0, 4), month.slice(5, 7))
    const payslip = buildPayslip({
      employee: payslipEmployee(db, employee, month),
      employer: db.employer || defaultEmployer(),
      month,
      monthSummary: summary,
      ytd,
    })
    const net = round2(payslip.deductions.net)
    summary.net = net
    totalNet = round2(totalNet + net)
  }
  return { month, employees, totalPay, totalNet }
}

// סיכום חודשי לכל עובדת: סה״כ שעות, היעדרויות, והנוכחות שהיא הזינה.
function getEmployeeSummary(db, params) {
  requireManager(db, params)
  const month = String(params.month || todayKey().slice(0, 7))
  const employees = db.employees
    .filter((item) => item.active)
    .map((employee) => {
      const summary = computeMonth(db, employee, month)
      // יתרות מחושבות נכון לסוף החודש המוצג.
      const [year, monthNumber] = month.split('-').map(Number)
      const balances = balancesFor(db, employee, new Date(year, monthNumber, 0))
      summary.vacationBalance = balances.vacationBalance
      summary.sickBalance = balances.sickBalance
      const attendance = db.attendance
        .filter(
          (item) =>
            item.employeeId === employee.id &&
            String(item.date).slice(0, 7) === month,
        )
        .map((item) => ({
          id: item.id,
          date: item.date,
          start: item.start,
          end: item.end,
          total: item.total,
          reportType: item.reportType,
          note: item.note || '',
        }))
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      const absences = db.absences
        .filter((item) => item.employeeId === employee.id)
        .filter((item) =>
          daysInclusiveKeys(item.from, item.to).some(
            (key) => key.slice(0, 7) === month,
          ),
        )
        .map((item) => ({
          id: item.id,
          type: item.type,
          from: item.from,
          to: item.to,
          note: item.note || '',
        }))
        .sort((a, b) => String(a.from).localeCompare(String(b.from)))
      return { ...summary, attendance, absences }
    })
  return { month, employees }
}

function publicEmployee(employee, db = null) {
  // יתרות מוצגות מחושבות (צבירה אוטומטית לפי החוק), נכון להיום.
  const balances = db
    ? balancesFor(db, employee, new Date())
    : computeBalances({
        startDate: employee.startDate || '',
        isPartTime: employee.payType !== 'monthly',
      })
  return {
    id: employee.id,
    name: employee.name,
    pin: employee.pin,
    idNumber: employee.idNumber || '',
    phone: employee.phone || '',
    payType: employee.payType,
    hourlyRate: employee.hourlyRate || null,
    monthlySalary: employee.monthlySalary || null,
    active: employee.active !== false,
    startDate: employee.startDate || '',
    jobScopePercent: employee.jobScopePercent ?? 100,
    creditPoints: employee.creditPoints ?? 2.25,
    pensionFund: employee.pensionFund || '',
    hishtalmut: Boolean(employee.hishtalmut),
    hishtalmutEmployeePct: employee.hishtalmutEmployeePct ?? 2.5,
    hishtalmutEmployerPct: employee.hishtalmutEmployerPct ?? 7.5,
    severancePct: employee.severancePct ?? 6,
    annualVacationEntitlement: balances.annualVacationEntitlement ?? 12,
    vacationMonthlyRate: balances.vacationMonthlyRate ?? 1,
    sickMonthlyRate: balances.sickMonthlyRate ?? 1.5,
    weeklyWorkdays: balances.weeklyWorkdays ?? 5,
    weeklyWorkdaysSource: balances.weeklyWorkdaysSource || 'default',
    vacationCap: balances.vacationCap ?? 12,
    vacationBalance: balances.vacationBalance,
    sickBalance: balances.sickBalance,
    vacationUsed: balances.vacationUsed ?? 0,
    sickUsed: balances.sickUsed ?? 0,
  }
}

function readEmployeeExtras(params) {
  const extras = {}
  if (params.startDate !== undefined) extras.startDate = String(params.startDate || '')
  if (params.jobScopePercent !== undefined) {
    const percent = Number(params.jobScopePercent)
    extras.jobScopePercent = Number.isFinite(percent) ? Math.min(100, Math.max(1, percent)) : 100
  }
  if (params.creditPoints !== undefined) {
    const points = Number(params.creditPoints)
    if (!Number.isFinite(points) || points < 0 || points > 10) throw new Error('INVALID_EMPLOYEE_DATA')
    extras.creditPoints = points
  }
  if (params.pensionFund !== undefined) extras.pensionFund = String(params.pensionFund || '').trim()
  if (params.hishtalmut !== undefined) extras.hishtalmut = params.hishtalmut === true || params.hishtalmut === 'true'
  if (params.hishtalmutEmployeePct !== undefined) {
    const value = Number(params.hishtalmutEmployeePct)
    extras.hishtalmutEmployeePct = Number.isFinite(value) && value >= 0 && value <= 10 ? value : 2.5
  }
  if (params.hishtalmutEmployerPct !== undefined) {
    const value = Number(params.hishtalmutEmployerPct)
    extras.hishtalmutEmployerPct = Number.isFinite(value) && value >= 0 && value <= 15 ? value : 7.5
  }
  if (params.severancePct !== undefined) {
    const value = Number(params.severancePct)
    if (!Number.isFinite(value) || value < 0 || value > 8.33) throw new Error('INVALID_EMPLOYEE_DATA')
    extras.severancePct = value
  }
  // יתרות פתיחה — הבסיס שממנו הצבירה האוטומטית ממשיכה.
  // (יתרה ידנית ישנה, אם נשלחה, נחשבת כיתרת פתיחה.)
  // יתרת פתיחה 0 לכולן — שדות יתרת פתיחה שנשלחו מתעלמים
  // (הטופס כבר לא מציג אותם). שדה "ימי חופשה בחודש" הידני
  // הוסר — הצבירה מחושבת מהחוק.
  return extras
}

function getEmployees(db, params) {
  requireManager(db, params)
  return { employees: db.employees.map((employee) => publicEmployee(employee, db)) }
}

function validateEmployeeInput(db, params, existingId = null) {
  const name = String(params.name || '').trim()
  const pin = String(params.pin || '').trim()
  const payType = String(params.payType || '')
  if (!name) throw new Error('INVALID_EMPLOYEE_DATA')
  if (!/^\d{4}$/.test(pin)) throw new Error('INVALID_EMPLOYEE_DATA')
  if (pin === MANAGER.pin) throw new Error('PIN_IN_USE')
  if (
    db.employees.some(
      (item) => item.pin === pin && item.id !== existingId,
    )
  ) {
    throw new Error('PIN_IN_USE')
  }
  if (payType === 'hourly') {
    const rate = Number(params.hourlyRate)
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('INVALID_EMPLOYEE_DATA')
  } else if (payType === 'monthly') {
    const salary = Number(params.monthlySalary)
    if (!Number.isFinite(salary) || salary <= 0) throw new Error('INVALID_EMPLOYEE_DATA')
  } else {
    throw new Error('INVALID_EMPLOYEE_DATA')
  }
  return { name, pin, payType }
}

function addEmployee(db, params) {
  requireManager(db, params)
  const { name, pin, payType } = validateEmployeeInput(db, params)
  const numericIds = db.employees
    .map((item) => Number(item.id))
    .filter((value) => Number.isFinite(value))
  const id = String((numericIds.length ? Math.max(...numericIds) : 0) + 1)
  const employee = employeeDefaults({
    id,
    name,
    pin,
    role: 'עובדת',
    language: 'he',
    active: true,
    idNumber: String(params.idNumber || '').trim(),
    phone: String(params.phone || '').trim(),
    payType,
    hourlyRate: payType === 'hourly' ? Number(params.hourlyRate) : null,
    monthlySalary: payType === 'monthly' ? Number(params.monthlySalary) : null,
    ...readEmployeeExtras(params),
  })
  db.employees.push(employee)
  saveDb(db)
  return { employee: publicEmployee(employee, db) }
}

function updateEmployee(db, params) {
  requireManager(db, params)
  const employee = db.employees.find((item) => item.id === String(params.employeeId || ''))
  if (!employee) throw new Error('EMPLOYEE_NOT_FOUND')
  const { name, pin, payType } = validateEmployeeInput(db, params, employee.id)
  employee.name = name
  employee.pin = pin
  employee.payType = payType
  employee.hourlyRate = payType === 'hourly' ? Number(params.hourlyRate) : null
  employee.monthlySalary = payType === 'monthly' ? Number(params.monthlySalary) : null
  if (params.idNumber !== undefined) employee.idNumber = String(params.idNumber || '').trim()
  if (params.phone !== undefined) employee.phone = String(params.phone || '').trim()
  if (params.active !== undefined) employee.active = Boolean(params.active)
  Object.assign(employee, readEmployeeExtras(params))
  saveDb(db)
  return { employee: publicEmployee(employee, db) }
}

function deleteEmployee(db, params) {
  requireManager(db, params)
  const employee = db.employees.find((item) => item.id === String(params.employeeId || ''))
  if (!employee) throw new Error('EMPLOYEE_NOT_FOUND')
  // מחיקה רכה — ההיסטוריה והמשכורות נשמרות, העובדת לא פעילה יותר.
  employee.active = false
  saveDb(db)
  return { deleted: true }
}

// הגדרות מעסיק (מופיעות בתלוש).
function getEmployerSettings(db, params) {
  requireManager(db, params)
  return { employer: db.employer || defaultEmployer() }
}

function saveEmployerSettings(db, params) {
  requireManager(db, params)
  db.employer = {
    name: String(params.name || '').trim() || 'גן מקסים',
    idNumber: String(params.idNumber || '').trim(),
    address: String(params.address || '').trim(),
    paymentMethod: String(params.paymentMethod || '').trim() || 'העברה בנקאית',
  }
  saveDb(db)
  return { employer: db.employer }
}

// מצטבר מתחילת השנה: סוכמים רק חודשים שיש בהם דיווחי נוכחות
// באפליקציה (לכן בדמו — שבו יש נתונים רק לדצמבר — ה-YTD הוא דצמבר).
function computeYearToDate(db, employee, year, upToMonth) {
  const months = new Set()
  for (const record of db.attendance) {
    if (record.employeeId !== employee.id) continue
    const key = String(record.date).slice(0, 7)
    if (key.startsWith(`${year}-`) && key <= `${year}-${upToMonth}`) months.add(key)
  }
  let gross = 0
  let incomeTax = 0
  let nationalInsurance = 0
  let healthInsurance = 0
  let pensionEmployee = 0
  let net = 0
  for (const month of [...months].sort()) {
    const summary = computeMonth(db, employee, month)
    const deductions = computeDeductions({
      gross: summary.pay,
      creditPoints: employee.creditPoints ?? 2.25,
      hishtalmut: Boolean(employee.hishtalmut),
    })
    gross = round2(gross + summary.pay)
    incomeTax = round2(incomeTax + deductions.incomeTax)
    nationalInsurance = round2(nationalInsurance + deductions.nationalInsurance)
    healthInsurance = round2(healthInsurance + deductions.healthInsurance)
    pensionEmployee = round2(pensionEmployee + deductions.pensionEmployee)
    net = round2(net + deductions.net)
  }
  return {
    months: [...months].sort(),
    gross,
    incomeTax,
    nationalInsurance,
    healthInsurance,
    pensionEmployee,
    net,
  }
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

function getPayslip(db, params) {
  requireManager(db, params)
  const month = String(params.month || todayKey().slice(0, 7))
  const employee = db.employees.find((item) => item.id === String(params.employeeId || ''))
  if (!employee) throw new Error('EMPLOYEE_NOT_FOUND')
  const summary = computeMonth(db, employee, month)
  const ytd = computeYearToDate(
    db,
    employee,
    month.slice(0, 4),
    month.slice(5, 7),
  )
  return {
    payslip: buildPayslip({
      employee: payslipEmployee(db, employee, month),
      employer: db.employer || defaultEmployer(),
      month,
      monthSummary: summary,
      ytd,
    }),
  }
}

function getPayrollFull(db, params) {
  requireManager(db, params)
  const month = String(params.month || todayKey().slice(0, 7))
  const payslips = db.employees
    .filter((item) => item.active)
    .map((employee) => {
      const summary = computeMonth(db, employee, month)
      const ytd = computeYearToDate(db, employee, month.slice(0, 4), month.slice(5, 7))
      return buildPayslip({
        employee: payslipEmployee(db, employee, month),
        employer: db.employer || defaultEmployer(),
        month,
        monthSummary: summary,
        ytd,
      })
    })
  const totalGross = round2(payslips.reduce((sum, item) => sum + item.gross, 0))
  const totalNet = round2(payslips.reduce((sum, item) => sum + item.deductions.net, 0))
  return { month, payslips, totalGross, totalNet }
}

// ימים סגורים (חגים, חופשות) — המנהל מגדיר, העובדות רואות.
// רשומות שכבר נשמרו בתאריך שהפך לסגור לא נמחקות ולא משתנות.
function getClosedDays(db, params) {
  findSession(db, params.session)
  const days = (Array.isArray(db.closedDays) ? db.closedDays : [])
    .map((item) => ({ id: item.id, from: String(item.from || item.date || ''), to: String(item.to || item.date || item.from || ''), reason: item.reason || '' }))
    .sort((a, b) => String(a.from).localeCompare(String(b.from)))
  return { closedDays: days }
}

function addClosedDay(db, params) {
  requireManager(db, params)
  // טווח סגור: מתאריך עד תאריך. יום בודד הוא טווח שבו from === to.
  // לתאימות לאחור מקבלים גם date בודד.
  const from = String(params.from || params.date || '')
  const to = String(params.to || params.date || from)
  const reason = String(params.reason || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    throw new Error('INVALID_CLOSED_DAY')
  }
  // הסיבה חובה — אי אפשר לשמור טווח סגור בלי סיבה.
  // (טווחים קיימים בלי סיבה נשארים כמות שהם.)
  if (!reason) throw new Error('MISSING_CLOSED_DAY_REASON')
  const fromDate = new Date(`${from}T12:00:00`)
  const toDate = new Date(`${to}T12:00:00`)
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    throw new Error('INVALID_CLOSED_DAY')
  }
  // שבת כבר סגורה תמיד — טווח שכולו שבתות לא מתווסף.
  // שבתות בתוך טווח (למשל שבוע חג שכולל שבת) פשוט כבר סגורות, וזה בסדר.
  const keys = daysInclusiveKeys(from, to)
  if (keys.length === 0 || keys.every((key) => isSaturdayKey(key))) {
    throw new Error('INVALID_CLOSED_DAY')
  }
  const days = Array.isArray(db.closedDays) ? db.closedDays : []
  // חפיפה או סמיכות עם טווח קיים מתמזגת לטווח אחד — כדי שהמנהל
  // לא ייצור כפילויות בטעות כשהוא מגדיר טווח שחופף למה שכבר הוגדר.
  const nextDayKey = (key) => {
    const date = new Date(`${key}T12:00:00`)
    date.setDate(date.getDate() + 1)
    return todayKey(date)
  }
  const touches = (item) => {
    const rangeFrom = String(item.from || item.date || '')
    const rangeTo = String(item.to || item.date || rangeFrom)
    if (!rangeFrom || !rangeTo) return false
    return rangeFrom <= nextDayKey(to) && from <= nextDayKey(rangeTo)
  }
  const merged = days.filter(touches)
  let mergedFrom = from
  let mergedTo = to
  let mergedReason = reason
  for (const item of merged) {
    const rangeFrom = String(item.from || item.date || '')
    const rangeTo = String(item.to || item.date || rangeFrom)
    if (rangeFrom < mergedFrom) mergedFrom = rangeFrom
    if (rangeTo > mergedTo) mergedTo = rangeTo
  }
  if (!mergedReason) {
    const reasons = [...new Set(merged.map((item) => String(item.reason || '').trim()).filter(Boolean))]
    mergedReason = reasons.join(' · ')
  }
  // מיזוג של טווח אחד שומר את המזהה שלו, כדי שמחיקה לפי id תמשיך לעבוד.
  const entry = { id: merged.length === 1 ? merged[0].id : uid(), from: mergedFrom, to: mergedTo, reason: mergedReason }
  db.closedDays = days.filter((item) => !merged.includes(item))
  db.closedDays.push(entry)
  saveDb(db)
  return { closedDay: entry, merged: merged.length > 0 }
}

function deleteClosedDay(db, params) {
  requireManager(db, params)
  const days = Array.isArray(db.closedDays) ? db.closedDays : []
  // שימו לב: הגיבוי לפי תאריך חל רק כשנשלח תאריך — אחרת
  // String(undefined) === '' היה מתאים לרשומה הראשונה.
  const index = days.findIndex((item) => {
    if (params.closedDayId && item.id === String(params.closedDayId)) return true
    if (params.date) {
      const date = String(params.date)
      return String(item.from || '') === date || String(item.date || '') === date
    }
    return false
  })
  if (index === -1) throw new Error('CLOSED_DAY_NOT_FOUND')
  days.splice(index, 1)
  db.closedDays = days
  saveDb(db)
  return { deleted: true }
}

// החלפת קוד כניסה של העובדת המחוברת.
function changePin(db, params) {
  const session = findSession(db, params.session)
  if (session.role === 'manager') throw new Error('FORBIDDEN')
  const employee = db.employees.find((item) => item.id === session.employeeId)
  if (!employee) throw new Error('EMPLOYEE_NOT_FOUND')
  const currentPin = String(params.currentPin || '').trim()
  const newPin = String(params.newPin || '').trim()
  if (currentPin !== employee.pin) throw new Error('INVALID_CURRENT_PIN')
  if (!/^\d{4}$/.test(newPin)) throw new Error('INVALID_PIN_FORMAT')
  if (newPin === MANAGER.pin) throw new Error('PIN_IN_USE')
  if (db.employees.some((item) => item.pin === newPin && item.id !== employee.id)) {
    throw new Error('PIN_IN_USE')
  }
  employee.pin = newPin
  saveDb(db)
  return { changed: true }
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
    case 'markWorked':
      return { ok: true, ...markWorked(db, params) }
    case 'markWorkedOnDate':
      return { ok: true, ...markWorkedOnDate(db, params) }
    case 'unmarkWorked':
      return { ok: true, ...unmarkWorked(db, params) }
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
    case 'getShifts':
      return { ok: true, ...getShifts(db, params) }
    case 'getRoster':
      return { ok: true, ...getRoster(db, params) }
    case 'saveShift':
      return { ok: true, ...saveShift(db, params) }
    case 'deleteShift':
      return { ok: true, ...deleteShift(db, params) }
    case 'copyShifts':
      return { ok: true, ...copyShifts(db, params) }
    case 'getTodayOverview':
      return { ok: true, ...getTodayOverview(db, params) }
    case 'getMyConfirmations':
      return { ok: true, ...getMyConfirmations(db, params) }
    case 'confirmMonth':
      return { ok: true, ...confirmMonth(db, params) }
    case 'unlockMonth':
      return { ok: true, ...unlockMonth(db, params) }
    case 'getAuditLog':
      return { ok: true, ...getAuditLog(db, params) }
    case 'getConfirmations':
      return { ok: true, ...getConfirmations(db, params) }
    case 'getPayroll':
      return { ok: true, ...getPayroll(db, params) }
    case 'getEmployeeSummary':
      return { ok: true, ...getEmployeeSummary(db, params) }
    case 'getEmployees':
      return { ok: true, ...getEmployees(db, params) }
    case 'addEmployee':
      return { ok: true, ...addEmployee(db, params) }
    case 'updateEmployee':
      return { ok: true, ...updateEmployee(db, params) }
    case 'deleteEmployee':
      return { ok: true, ...deleteEmployee(db, params) }
    case 'changePin':
      return { ok: true, ...changePin(db, params) }
    case 'getEmployerSettings':
      return { ok: true, ...getEmployerSettings(db, params) }
    case 'saveEmployerSettings':
      return { ok: true, ...saveEmployerSettings(db, params) }
    case 'getPayslip':
      return { ok: true, ...getPayslip(db, params) }
    case 'getPayrollFull':
      return { ok: true, ...getPayrollFull(db, params) }
    case 'getClosedDays':
      return { ok: true, ...getClosedDays(db, params) }
    case 'addClosedDay':
      return { ok: true, ...addClosedDay(db, params) }
    case 'deleteClosedDay':
      return { ok: true, ...deleteClosedDay(db, params) }
    default:
      throw new Error('UNKNOWN_ACTION')
  }
}



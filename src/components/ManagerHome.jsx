import { useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { api } from '../api'
import { scrollToTop } from '../utils/scroll'
import { computeBalances } from '../payroll.js'
import { ArrowBack, PencilIcon, TrashIcon } from './Icons'

const KIND_LABELS = { full: 'מלאה', morning: 'בוקר', afternoon: 'צהריים' }
const KIND_ORDER = [null, 'full', 'morning', 'afternoon']
const WEEKDAY_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳']

const ils = new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' })

function pad(value) {
  return String(value).padStart(2, '0')
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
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

function monthTitle(monthKey) {
  const [year, month] = monthKey.split('-').map(Number)
  if (!year || !month) return monthKey
  return new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  )
}

function shiftMonth(monthKey, offset) {
  const [year, month] = monthKey.split('-').map(Number)
  const next = new Date(year, month - 1 + offset, 1)
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}`
}

function formatDay(date) {
  return new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric' }).format(date)
}

// תאריך מלא עם שנה: "21.12.2026".
function formatDateFull(date) {
  return new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)
}

// תאריך תחילת עבודה לתצוגה בעברית, יום־ראשון: "1 בספט׳ 2026".
// בורר התאריכים הנייטיבי מציג חודש־ראשון ("בספט׳ 1 2026") לפי שפת
// המכשיר/הדפדפן, ואין דרך לשנות את הסדר דרך lang או CSS — לכן
// התצוגה היא שכבת טקסט מעל input שקוף, והבחירה עצמה נשארת נייטיבית.
function formatStartDateHebrew(iso) {
  if (!iso) return ''
  const date = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function isDateClosed(closedDays, key) {
  return (closedDays || []).some((item) => {
    const from = String(item.from || item.date || '')
    const to = String(item.to || item.date || from)
    return from && to && from <= key && key <= to
  })
}

function closedReasonFor(closedDays, key) {
  const item = (closedDays || []).find((entry) => {
    const from = String(entry.from || entry.date || '')
    const to = String(entry.to || entry.date || from)
    return from && to && from <= key && key <= to
  })
  return item ? item.reason || '' : ''
}

// לוח חודשי קטן לבחירת טווח ימים סגורים — תאים כולל ימי שוליים
// מהחודש הקודם/הבא (מסומנים outside, לא לחיצים).
function buildMiniCalendar(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1).getDay()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDay; i += 1) {
    const day = new Date(year, monthIndex, -firstDay + i + 1)
    cells.push({ key: dateKey(day), day: day.getDate(), outside: true })
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ key: dateKey(new Date(year, monthIndex, day)), day, outside: false })
  }
  const trailing = (7 - (cells.length % 7)) % 7
  for (let i = 1; i <= trailing; i += 1) {
    const day = new Date(year, monthIndex + 1, i)
    cells.push({ key: dateKey(day), day: day.getDate(), outside: true })
  }
  return cells
}

// תצוגת טווח סגור: "יום א׳, 25.12" לטווח של יום אחד,
// "25.12–31.12.2026" לאותה שנה, "28.12.2026 – 02.01.2027" למעבר שנה.
function formatClosedRange(from, to) {
  if (!to || to === from) return formatDateLong(from)
  const fromDate = new Date(`${from}T12:00:00`)
  const toDate = new Date(`${to}T12:00:00`)
  if (fromDate.getFullYear() === toDate.getFullYear()) {
    return `${formatDay(fromDate)}–${formatDay(toDate)}.${toDate.getFullYear()}`
  }
  return `${formatDay(fromDate)}.${fromDate.getFullYear()} – ${formatDay(toDate)}.${toDate.getFullYear()}`
}

function formatDateLong(dateKeyValue) {
  return new Intl.DateTimeFormat('he-IL', {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
  }).format(new Date(`${dateKeyValue}T12:00:00`))
}

function formatHours(totalHours) {
  const hours = Math.floor(totalHours)
  const minutes = Math.round((totalHours - hours) * 60)
  return `${pad(hours)}:${pad(minutes)}`
}

// שבועות החודש (ראשון–שבת, שבוע קלנדרי מלא) — לתצוגת ימי נוכחות
// שבוע־שבוע בסיכום העובדות. שבוע מלא כדי ששום רשומה לא תיעלם
// (בנתוני הדמו יש גם רשומות יום שישי).
function monthWeeks(monthKey) {
  const [year, month] = monthKey.split('-').map(Number)
  if (!year || !month) return []
  const first = new Date(year, month - 1, 1)
  const last = new Date(year, month, 0)
  const weeks = []
  let sunday = sundayOf(first)
  while (sunday <= last) {
    weeks.push({ sunday, saturday: addDays(sunday, 6) })
    sunday = addDays(sunday, 7)
  }
  return weeks
}

// "שבוע 20.12–26.12.2026" (שנה שונה בשני הקצוות: "28.12.2026 – 03.01.2027").
function weekRangeLabel(sunday, saturday) {
  const start = formatDay(sunday)
  const end = formatDay(saturday)
  if (sunday.getFullYear() === saturday.getFullYear()) {
    return `שבוע ${start}–${end}.${saturday.getFullYear()}`
  }
  return `שבוע ${start}.${sunday.getFullYear()} – ${end}.${saturday.getFullYear()}`
}

// --- ייצוא אקסל: ערכים מטיפוסים אמיתיים ---
// כדי שהקובץ ייפתח ב-Google Sheets כנתונים שאפשר לערוך, למיין ולסנן —
// לא כמחרוזות. כל תא נבנה כאובייקט SheetJS עם t/v/z, ו-aoa_to_sheet
// מעביר אובייקטי תא כאלה כמו שהם.
function excelDateCell(isoDate) {
  if (!isoDate) return ''
  const [year, month, day] = String(isoDate).split('-').map(Number)
  if (!year || !month || !day) return String(isoDate)
  return { t: 'd', v: new Date(year, month - 1, day, 12), z: 'dd/mm/yyyy' }
}

// שעת שעון "07:42" כערך זמן אמיתי של אקסל (שבריר של יממה).
function excelClockCell(hhmm) {
  const match = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return ''
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (minutes > 59) return ''
  return {
    t: 'n',
    v: (hours * 60 + minutes) / 1440,
    z: hours > 23 ? '[h]:mm' : 'hh:mm',
  }
}

// משך זמן בשעות עשרוניות (למשל 34.58) כערך זמן אמיתי של אקסל —
// הפורמט [h]:mm מציג גם מעל 24 שעות (34:35) ולא "גולש" ליום הבא.
function excelDurationCell(decimalHours) {
  if (decimalHours === '' || decimalHours === null || decimalHours === undefined) return ''
  const value = Number(decimalHours)
  if (!Number.isFinite(value) || value < 0) return ''
  return { t: 'n', v: value / 24, z: '[h]:mm' }
}

// סכום כסף כמספר אמיתי עם 2 ספרות אחרי הנקודה.
function excelMoneyCell(value) {
  if (value === '' || value === null || value === undefined) return ''
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return { t: 'n', v: Math.round(number * 100) / 100, z: '#,##0.00' }
}

// הערה מערכתית ישנה ("נשכחה יציאה — הוזן ידנית") מוצגת בנוסח החדש
// גם בקובץ האקסל. הערות חופשיות שהעובדת הקלידה עוברות כפי שהן.
function excelNote(note) {
  if (String(note || '').trim() === 'נשכחה יציאה — הוזן ידנית') return 'חסרה שעת יציאה'
  return note || ''
}

function currentMonthKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
}

// תאריך אישור (ISO) לתצוגה: DD/MM/YYYY.
function formatConfirmedDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)
}

// יתרה בימים לתצוגה: בלי אפסים מיותרים (27 ולא 27.00; 40.5).
function formatBalanceDays(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const rounded = Math.round(Number(value) * 100) / 100
  return String(rounded)
}

// מקור ימי העבודה השבועיים שמהם נגזרה הצבירה היחסית של עובדת
// שעתית — לתצוגה בטופס העובדת (המנהל רואה לפי מה חושב).
function weeklyWorkdaysSourceText(source, days) {
  if (source === 'shifts') return `לפי משמרות מתוכננות (${days} ימי עבודה בשבוע)`
  if (source === 'actual') return `לפי ימי עבודה בפועל החודש (${days} ימי עבודה בשבוע)`
  return 'אין משמרות מתוכננות — מחושב לפי שבוע מלא (5 ימים)'
}

// תאריך ושעה של רשומת יומן (ISO) לתצוגה: DD/MM/YYYY, HH:MM.
function formatAuditTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)
}

function emptyEmployeeForm() {
  return {
    id: null,
    name: '',
    idNumber: '',
    phone: '',
    payType: 'hourly',
    hourlyRate: '',
    monthlySalary: '',
    pin: '',
    startDate: '',
    creditPoints: '2.25',
    pensionFund: '',
    hishtalmut: false,
    hishtalmutEmployeePct: '2.5',
    hishtalmutEmployerPct: '7.5',
    severancePct: '6',
    // ימי עבודה שבועיים רגילים (מהמשמרות / מימי עבודה בפועל) —
    // לצבירת חופשה/מחלה יחסית של עובדת שעתית. לעובדת חדשה
    // בלי משמרות — שבוע מלא כברירת מחדל, עד שמתכננים משמרות.
    weeklyWorkdays: 5,
    weeklyWorkdaysSource: 'default',
    vacationUsed: 0,
    sickUsed: 0,
  }
}

export default function ManagerHome({ session, onLogout }) {
  const [tab, setTab] = useState('shifts')
  const [roster, setRoster] = useState([])
  const [shifts, setShifts] = useState([])
  const [weekOffset, setWeekOffset] = useState(0)
  // העתקת משמרות משבוע לשבוע: שבוע היעד ביחס לשבוע המוצג
  // (ברירת מחדל: השבוע הבא). הכפתור הראשי מעתיק בלחיצה אחת
  // לשבוע הבא; בחירת שבוע אחר מוסתרת מאחורי "לשבוע אחר…".
  const [copyTargetOffset, setCopyTargetOffset] = useState(1)
  const [copyOtherOpen, setCopyOtherOpen] = useState(false)
  const [copySaving, setCopySaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [overview, setOverview] = useState(null)
  const [overviewDate, setOverviewDate] = useState('')
  const [overviewSaturday, setOverviewSaturday] = useState(false)
  const [overviewClosedDay, setOverviewClosedDay] = useState(false)
  const [overviewClosedReason, setOverviewClosedReason] = useState('')
  // ימים סגורים שהמנהל מגדיר (חגים, חופשות) — מתנהגים כמו שבת.
  // כל רשומה היא טווח: { id, from, to, reason }; יום בודד = from === to.
  const [closedDays, setClosedDays] = useState([])
  // בחירת טווח ימים סגורים בלחיצות על לוח שנה: לחיצה ראשונה — התחלה,
  // לחיצה שנייה — סוף. יום בודד = לחיצה פעמיים על אותו יום (או אישור
  // עם התחלה בלבד — הסוף שווה להתחלה).
  const [closedCalMonth, setClosedCalMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [closedPickStart, setClosedPickStart] = useState('')
  const [closedPickEnd, setClosedPickEnd] = useState('')
  const [closedDayReason, setClosedDayReason] = useState('')
  const [closedDaySaving, setClosedDaySaving] = useState(false)
  const [payroll, setPayroll] = useState(null)
  const [payrollMonth, setPayrollMonth] = useState(currentMonthKey)
  const [summary, setSummary] = useState(null)
  const [summaryMonth, setSummaryMonth] = useState(currentMonthKey)
  // מצב אישור שעות חודשי לכל עובדת בחודש המוצג (מזהה עובדת -> סטטוס).
  const [confirmations, setConfirmations] = useState({})
  // יומן שינויים (מנהל בלבד) — נפתח מטאב סיכום העובדות, לא לשונית שישית.
  const [auditOpen, setAuditOpen] = useState(false)
  const [auditLog, setAuditLog] = useState([])
  const [auditEmployee, setAuditEmployee] = useState('')
  const [auditMonth, setAuditMonth] = useState(currentMonthKey)
  const [auditLoading, setAuditLoading] = useState(false)
  const [unlockSaving, setUnlockSaving] = useState(false)
  // סימון/מחיקת יום עבודה ידני לעובדת גלובלית מפרטי העובדת בסיכום.
  const [markDaySavingId, setMarkDaySavingId] = useState(null)
  const [deleteMarkSavingId, setDeleteMarkSavingId] = useState(null)
  // טופס "הוספת דיווח" ידני של המנהל לעובדת שעתית (מפרטי העובדת בסיכום):
  // { employeeId, employeeName, date, start, end, note } או null.
  const [manualEntry, setManualEntry] = useState(null)
  const [manualSaving, setManualSaving] = useState(false)
  const [manualError, setManualError] = useState('')
  // העובדת שנפתחה לפרטים בסיכום (מזהה או null — null = רשימת תמצית).
  const [selectedSummaryEmployee, setSelectedSummaryEmployee] = useState(null)
  // העובדת שנפתחה לפרטים במשכורות (מזהה או null — null = רשימת תמצית).
  const [selectedPayrollEmployee, setSelectedPayrollEmployee] = useState(null)
  // אינדקס השבוע המוצג בימי הנוכחות של כל עובדת בסיכום (שבוע אחד בכל פעם).
  const [summaryWeekIndex, setSummaryWeekIndex] = useState({})
  const [employees, setEmployees] = useState([])
  const [employeeForm, setEmployeeForm] = useState(null)
  const [employeeFormError, setEmployeeFormError] = useState('')
  const [employeeFormSaving, setEmployeeFormSaving] = useState(false)
  const [shownPins, setShownPins] = useState({})
  const [payslip, setPayslip] = useState(null)
  const [payslipLoading, setPayslipLoading] = useState(false)
  const [employerSettings, setEmployerSettings] = useState(null)
  const [employerOpen, setEmployerOpen] = useState(false)
  const [employerSaving, setEmployerSaving] = useState(false)
  const toastTimer = useRef(null)
  const payslipSheetRef = useRef(null)

  const weekSunday = useMemo(() => addDays(sundayOf(new Date()), weekOffset * 7), [weekOffset])
  const weekDays = useMemo(() => [0, 1, 2, 3, 4].map((day) => addDays(weekSunday, day)), [weekSunday])

  // שבוע היעד להעתקת משמרות (ביחס לשבוע המוצג).
  const copyTargetSunday = useMemo(
    () => addDays(sundayOf(new Date()), (weekOffset + copyTargetOffset) * 7),
    [weekOffset, copyTargetOffset],
  )
  const copyTargetDays = useMemo(
    () => [0, 1, 2, 3, 4].map((day) => addDays(copyTargetSunday, day)),
    [copyTargetSunday],
  )
  const copyTargetTitle = `${formatDay(copyTargetDays[0])}–${formatDay(copyTargetDays[4])} ${new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(copyTargetDays[0])}`

  // השבוע הבא אחרי השבוע המוצג — היעד של כפתור ההעתקה הראשי.
  const nextWeekSunday = useMemo(() => addDays(weekSunday, 7), [weekSunday])
  const nextWeekTitle = `${formatDateFull(nextWeekSunday)} – ${formatDateFull(addDays(nextWeekSunday, 4))}`

  // שבועות החודש המוצג בסיכום העובדות, והשבוע הנוכחי בתוכם
  // (1- רק כשהחודש המוצג הוא החודש הנוכחי).
  const summaryWeeks = useMemo(
    () => monthWeeks(summary?.month || currentMonthKey()),
    [summary?.month],
  )
  const summaryCurrentWeekIndex = useMemo(() => {
    if (!summary || summary.month !== currentMonthKey()) return -1
    const today = dateKey(new Date())
    const containing = summaryWeeks.findIndex(
      ({ sunday, saturday }) => today >= dateKey(sunday) && today <= dateKey(saturday),
    )
    if (containing >= 0) return containing
    // אין שבוע שמכיל את היום (לא אמור לקרות בחודש הנוכחי) —
    // נופלים על השבוע האחרון שהסתיים.
    let lastEnded = -1
    summaryWeeks.forEach(({ saturday }, index) => {
      if (today > dateKey(saturday)) lastEnded = index
    })
    return lastEnded
  }, [summary, summaryWeeks])

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  function showToast(text, kind = 'success') {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ text, kind })
    toastTimer.current = window.setTimeout(() => setToast(null), 2500)
  }

  async function loadBoard() {
    // מצב טעינה רק כשאין עדיין נתונים — רענון (למשל מעבר שבוע)
    // משאיר את התוכן הקיים במקום ולא מאפס את הגלילה.
    if (!roster.length) setLoading(true)
    try {
      const [rosterResult, shiftsResult, closedResult] = await Promise.all([
        api('getRoster', { session: session.session }),
        api('getShifts', {
          session: session.session,
          from: dateKey(weekDays[0]),
          to: dateKey(weekDays[4]),
        }),
        api('getClosedDays', { session: session.session }),
      ])
      setRoster(rosterResult.employees || [])
      setShifts(shiftsResult.shifts || [])
      setClosedDays(closedResult.closedDays || [])
    } catch {
      showToast('לא ניתן לטעון את נתוני המשמרות', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadToday() {
    // מצב טעינה רק כשאין עדיין נתונים — רענון משאיר את התוכן
    // הקיים במקום ולא מאפס את הגלילה.
    if (!overview?.length && !overviewDate) setLoading(true)
    try {
      const result = await api('getTodayOverview', { session: session.session })
      setOverview(result.overview || [])
      setOverviewDate(result.date || '')
      setOverviewSaturday(Boolean(result.isSaturday))
      setOverviewClosedDay(Boolean(result.isClosedDay))
      setOverviewClosedReason(result.closedReason || '')
    } catch {
      showToast('לא ניתן לטעון את נוכחות היום', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadPayroll(month) {
    // מצב טעינה רק כשאין עדיין נתונים — רענון (למשל מעבר חודש)
    // משאיר את התוכן הקיים במקום ולא מאפס את הגלילה.
    if (!payroll) setLoading(true)
    try {
      const [result, employeesResult] = await Promise.all([
        api('getPayroll', { session: session.session, month }),
        api('getEmployees', { session: session.session }),
      ])
      setPayroll(result)
      setEmployees(employeesResult.employees || [])
    } catch {
      showToast('לא ניתן לטעון את נתוני המשכורות', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadSummary(month) {
    // מצב טעינה רק כשאין עדיין נתונים — רענון אחרי פעולה בתוך
    // המסך (מחיקת סימון, סימון יום, פתיחת נעילה) משאיר את פרטי
    // העובדת במקום ולא קופץ לראש העמוד.
    if (!summary) setLoading(true)
    try {
      const [result, confirmationsResult] = await Promise.all([
        api('getEmployeeSummary', { session: session.session, month }),
        api('getConfirmations', { session: session.session, month }),
      ])
      setSummary(result)
      const map = {}
      for (const item of confirmationsResult.confirmations || []) {
        map[item.employeeId] = item
      }
      setConfirmations(map)
    } catch {
      showToast('לא ניתן לטעון את סיכום העובדות', 'error')
    } finally {
      setLoading(false)
    }
  }

  // ימים סגורים — לטובת כפתורי הסימון בסיכום (להסתיר ימים סגורים).
  async function loadClosedDays() {
    try {
      const result = await api('getClosedDays', { session: session.session })
      setClosedDays(Array.isArray(result.closedDays) ? result.closedDays : [])
    } catch {
      setClosedDays([])
    }
  }

  // סימון יום עבודה לעובדת גלובלית מפרטי העובדת בסיכום (מנהל בלבד).
  async function markWorkedForEmployee(employeeId, date) {
    if (markDaySavingId) return
    setMarkDaySavingId(date)
    try {
      await api('markWorkedOnDate', { session: session.session, employeeId, date })
      await loadSummary(summaryMonth)
      showToast('היום סומן ✓')
    } catch (requestError) {
      showToast(
        requestError.message === 'ALREADY_STARTED'
          ? 'כבר קיים דיווח ליום הזה'
          : requestError.message === 'NO_WORK_SATURDAY'
            ? 'בשבת לא עובדים'
            : requestError.message === 'NO_WORK_CLOSED_DAY'
              ? 'היום סגור — לא ניתן לסמן'
              : 'לא ניתן לסמן את היום',
        'error',
      )
    } finally {
      setMarkDaySavingId(null)
    }
  }

  // מחיקת דיווח נוכחות מפרטי העובדת בסיכום — סימון (גלובלית) או
  // דיווח שעות (שעתית). חודש שאושר: למנהל מותר, והאישור מתאפס.
  async function deleteWorkedMark(employeeId, record) {
    if (deleteMarkSavingId) return
    const hasHours = Boolean(record.start || record.end)
    if (!window.confirm(hasHours
      ? `למחוק את דיווח השעות של ${formatDateLong(record.date)} (${record.start || '—'}–${record.end || '…'})?`
      : `למחוק את סימון הנוכחות של ${formatDateLong(record.date)}?`)) return
    setDeleteMarkSavingId(record.id)
    try {
      await api('deleteHistory', { session: session.session, employeeId, recordId: record.id, source: 'attendance' })
      await loadSummary(summaryMonth)
      showToast(hasHours ? 'הדיווח נמחק ✓' : 'הסימון נמחק ✓')
    } catch {
      showToast('לא ניתן למחוק את הדיווח', 'error')
    } finally {
      setDeleteMarkSavingId(null)
    }
  }

  // פתיחת טופס דיווח ידני לעובדת שעתית. בלי רשומה — הוספה חדשה
  // והשעות כבר מלאות בברירת המחדל של משמרת מלאה (07:30–16:45);
  // עם רשומה קיימת — עריכה, והטופס מלא בשעות הקיימות.
  function openManualEntry(employee, dayKey, record) {
    setManualError('')
    setManualEntry({
      employeeId: employee.employeeId,
      employeeName: employee.name,
      date: dayKey,
      start: record ? (record.start || '07:30') : '07:30',
      end: record ? (record.end || '16:45') : '16:45',
      note: record ? (record.note || '') : '',
      recordId: record ? record.id : null,
    })
  }

  function closeManualEntry() {
    setManualEntry(null)
    setManualError('')
  }

  // שמירת דיווח ידני של המנהל לעובדת שעתית — סוגרת את הפופאפ
  // וחוזרת לאותו מקום בגלילה (loadSummary משאיר את התוכן במקום).
  async function saveManualEntry(event) {
    event.preventDefault()
    if (!manualEntry || manualSaving) return
    setManualSaving(true)
    setManualError('')
    try {
      await api('saveManual', {
        session: session.session,
        employeeId: manualEntry.employeeId,
        date: manualEntry.date,
        start: manualEntry.start,
        end: manualEntry.end,
        note: manualEntry.note,
        recordId: manualEntry.recordId || undefined,
      })
      await loadSummary(summaryMonth)
      setManualEntry(null)
      showToast(manualEntry.recordId ? 'הדיווח עודכן ✓' : 'הדיווח נשמר ✓')
    } catch (requestError) {
      setManualError(
        requestError.message === 'NO_WORK_SATURDAY'
          ? 'בשבת לא עובדים'
          : requestError.message === 'NO_WORK_CLOSED_DAY'
            ? 'היום סגור — לא ניתן להזין דיווח'
            : requestError.message === 'INVALID_TIME_RANGE'
              ? 'שעת הסיום לפני שעת ההתחלה'
              : requestError.message === 'MONTH_LOCKED'
                ? 'החודש נעול לאישור'
                : 'לא ניתן לשמור את הדיווח',
      )
    } finally {
      setManualSaving(false)
    }
  }

  // יומן שינויים — מנהל בלבד. סינון לפי עובדת ו/או חודש.
  async function loadAudit() {
    setAuditLoading(true)
    try {
      const result = await api('getAuditLog', {
        session: session.session,
        employeeId: auditEmployee || undefined,
        month: auditMonth || undefined,
      })
      setAuditLog(result.entries || [])
    } catch {
      showToast('לא ניתן לטעון את היסטוריית השינויים', 'error')
    } finally {
      setAuditLoading(false)
    }
  }

  // פתיחת נעילה של חודש שאושר — מנהל בלבד. האישור חוזר ל"ממתין",
  // והעובדת צריכה לאשר מחדש אחרי כל שינוי.
  async function unlockSummaryMonth(employeeId) {
    if (unlockSaving) return
    setUnlockSaving(true)
    try {
      await api('unlockMonth', {
        session: session.session,
        employeeId,
        month: summaryMonth,
      })
      showToast('הנעילה נפתחה — יש לאשר את החודש מחדש')
      await loadSummary(summaryMonth)
    } catch {
      showToast('לא ניתן לפתוח את הנעילה', 'error')
    } finally {
      setUnlockSaving(false)
    }
  }

  async function loadEmployees() {
    // מצב טעינה רק כשאין עדיין נתונים — רענון אחרי שמירה/השבתה
    // משאיר את הרשימה במקום ולא מאפס את הגלילה.
    if (!employees.length) setLoading(true)
    try {
      const [result, employerResult] = await Promise.all([
        api('getEmployees', { session: session.session }),
        api('getEmployerSettings', { session: session.session }),
      ])
      setEmployees(result.employees || [])
      setEmployerSettings(employerResult.employer || null)
    } catch {
      showToast('לא ניתן לטעון את רשימת העובדות', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function saveEmployerSettings(event) {
    event.preventDefault()
    if (!employerSettings) return
    setEmployerSaving(true)
    try {
      const result = await api('saveEmployerSettings', {
        session: session.session,
        name: employerSettings.name || '',
        idNumber: employerSettings.idNumber || '',
        address: employerSettings.address || '',
        paymentMethod: employerSettings.paymentMethod || '',
      })
      setEmployerSettings(result.employer || employerSettings)
      showToast('הגדרות המעסיק נשמרו ✓')
    } catch {
      showToast('לא ניתן לשמור את הגדרות המעסיק', 'error')
    } finally {
      setEmployerSaving(false)
    }
  }

  // מעבר טאב מחזיר תמיד לתצוגה הראשית של הטאב, גלול למעלה:
  // סוגר טופס עריכה / פרטי עובדת / תלוש / יומן שינויים פתוחים,
  // ומאפס בחירות זמניות (טווח ימים סגורים, פתיחת "לשבוע אחר").
  useEffect(() => {
    setEmployeeForm(null)
    setSelectedSummaryEmployee(null)
    setSelectedPayrollEmployee(null)
    setPayslip(null)
    setAuditOpen(false)
    setCopyOtherOpen(false)
    setEmployerOpen(false)
    setClosedPickStart('')
    setClosedPickEnd('')
    setClosedDayReason('')
    window.scrollTo(0, 0)
  }, [tab])

  useEffect(() => {
    if (tab === 'shifts') loadBoard()
    if (tab === 'today') loadToday()
    if (tab === 'payroll') loadPayroll(payrollMonth)
    if (tab === 'summary') { loadSummary(summaryMonth); loadClosedDays() }
    if (tab === 'employees') loadEmployees()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, weekOffset, payrollMonth, summaryMonth])

  // מעבר חודש בסיכום מאפס את בחירת השבוע לכל עובדת וסוגר פרטי עובדת פתוחים.
  useEffect(() => {
    setSummaryWeekIndex({})
    setSelectedSummaryEmployee(null)
    setAuditOpen(false)
  }, [summaryMonth])

  // טעינת יומן השינויים כשהמסך נפתח או כשמשנים סינון.
  useEffect(() => {
    if (tab === 'summary' && auditOpen) loadAudit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, auditOpen, auditEmployee, auditMonth])

  // מעבר חודש במשכורות סוגר פרטי עובדת פתוחים.
  useEffect(() => {
    setSelectedPayrollEmployee(null)
  }, [payrollMonth])

  function shiftFor(employeeId, key) {
    return shifts.find((item) => item.employeeId === employeeId && item.date === key)
  }

  async function cycleShift(employeeId, key) {
    // משמרות שעברו נעולות לשינוי — היום עצמו ועתיד ניתנים לעריכה.
    if (key < dateKey(new Date())) {
      showToast('משמרות שעברו נעולות לשינוי', 'error')
      return
    }
    if (isDateClosed(closedDays, key)) {
      showToast('ביום סגור לא ניתן לשבץ משמרת', 'error')
      return
    }
    const current = shiftFor(employeeId, key)
    const currentIndex = KIND_ORDER.indexOf(current ? current.kind : null)
    const nextKind = KIND_ORDER[(currentIndex + 1) % KIND_ORDER.length]
    try {
      if (nextKind) {
        await api('saveShift', {
          session: session.session,
          employeeId,
          date: key,
          kind: nextKind,
        })
        setShifts((list) => {
          const rest = list.filter(
            (item) => !(item.employeeId === employeeId && item.date === key),
          )
          return [...rest, { id: current?.id || `tmp-${employeeId}-${key}`, employeeId, date: key, kind: nextKind, kindLabel: KIND_LABELS[nextKind] }]
        })
      } else {
        await api('deleteShift', {
          session: session.session,
          employeeId,
          date: key,
        })
        setShifts((list) => list.filter(
          (item) => !(item.employeeId === employeeId && item.date === key),
        ))
      }
      showToast('נשמר ✓')
    } catch {
      showToast('לא ניתן לשמור את המשמרת', 'error')
    }
  }

  // העתקת כל משמרות השבוע המוצג לשבוע היעד — כדי שלא יהיה
  // צורך להזין משמרת־משמרת כל שבוע. targetOffset הוא שבוע היעד
  // ביחס לשבוע המוצג (1 = השבוע הבא — הכפתור הראשי, בלחיצה אחת
  // ובלי אישור כשהשבוע הבא ריק). אם בשבוע היעד כבר יש משמרות,
  // שואלים אישור לפני הדריסה (window.confirm — כמו בהשבתת
  // עובדת). ימים סגורים בשבוע היעד מדולגים.
  // אחרי העתקה מוצלחת עוברים לשבוע היעד כדי לראות את התוצאה.
  async function copyWeekShifts(targetOffset = copyTargetOffset) {
    if (copySaving) return
    const fromWeekStart = dateKey(weekSunday)
    const targetSunday = addDays(sundayOf(new Date()), (weekOffset + targetOffset) * 7)
    const toWeekStart = dateKey(targetSunday)
    const targetDays = [0, 1, 2, 3, 4].map((day) => addDays(targetSunday, day))
    const targetTitle = `${formatDay(targetDays[0])}–${formatDay(targetDays[4])} ${new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(targetDays[0])}`
    if (fromWeekStart === toWeekStart) {
      showToast('שבוע היעד הוא אותו שבוע — בחרי שבוע אחר', 'error')
      return
    }
    // אין העתקה לשבוע שכבר עבר כולו.
    if (targetDays.every((day) => dateKey(day) < dateKey(new Date()))) {
      showToast('שבוע היעד כבר עבר — לא ניתן להעתיק אליו משמרות', 'error')
      return
    }
    setCopySaving(true)
    try {
      let result = await api('copyShifts', {
        session: session.session,
        fromWeekStart,
        toWeekStart,
        overwrite: false,
      })
      if (result.needsConfirm) {
        const confirmed = window.confirm(
          `בשבוע ${targetTitle} כבר יש ${result.existingCount} משמרות. להחליף אותן במשמרות של שבוע ${weekTitle}?`,
        )
        if (!confirmed) return
        result = await api('copyShifts', {
          session: session.session,
          fromWeekStart,
          toWeekStart,
          overwrite: true,
        })
      }
      if (result.sourceCount === 0) {
        showToast('אין משמרות בשבוע הזה להעתיק', 'error')
        return
      }
      if (result.copied === 0 && result.skippedClosed > 0) {
        showToast('לא הועתקו משמרות — כל הימים בשבוע היעד סגורים', 'error')
        return
      }
      if (result.copied === 0 && result.skippedPast > 0) {
        showToast('לא הועתקו משמרות — הימים בשבוע היעד כבר עברו', 'error')
        return
      }
      const message = [`הועתקו ${result.copied} משמרות לשבוע ${targetTitle} ✓`]
      if (result.replaced > 0) message.push(`הוחלפו ${result.replaced} משמרות קיימות`)
      if (result.skippedClosed > 0) message.push(`${result.skippedClosed} דולגו — ימים סגורים`)
      if (result.skippedPast > 0) message.push(`${result.skippedPast} דולגו — ימים שעברו`)
      showToast(message.join(' · '))
      setWeekOffset((value) => value + targetOffset)
      setCopyTargetOffset(1)
      setCopyOtherOpen(false)
    } catch {
      showToast('לא ניתן להעתיק את המשמרות', 'error')
    } finally {
      setCopySaving(false)
    }
  }

  // לחיצה על יום בלוח בחירת הטווח: ראשונה — התחלה, שנייה — סוף.
  // לחיצה שנייה לפני ההתחלה מתחילה בחירה חדשה; לחיצה שלישית גם.
  // לחיצה פעמיים על אותו יום = טווח של יום אחד. לחיצה על יום שכבר
  // מוגדר כסגור לא משנה את הבחירה.
  function pickClosedDay(key) {
    if (isDateClosed(closedDays, key)) {
      const reason = closedReasonFor(closedDays, key)
      showToast(reason ? `היום הזה כבר מוגדר כסגור — ${reason}` : 'היום הזה כבר מוגדר כסגור', 'error')
      return
    }
    if (!closedPickStart || closedPickEnd) {
      setClosedPickStart(key)
      setClosedPickEnd('')
    } else if (key === closedPickStart) {
      setClosedPickEnd(key)
    } else if (key < closedPickStart) {
      setClosedPickStart(key)
      setClosedPickEnd('')
    } else {
      setClosedPickEnd(key)
    }
  }

  function clearClosedPick() {
    setClosedPickStart('')
    setClosedPickEnd('')
  }

  // הוספת ימים סגורים (חג, חופשה) — יום בודד או טווח תאריכים.
  // שבת כבר סגורה תמיד, וטווח שחופף לטווח קיים מתמזג איתו
  // לטווח אחד (השרת מחזיר את הטווח הממוזג) — לא נוצרות כפילויות.
  async function addClosedDay(event) {
    event.preventDefault()
    const from = closedPickStart
    const to = closedPickEnd || closedPickStart
    if (!from || closedDaySaving) return
    if (!closedDayReason.trim()) {
      showToast('יש להזין סיבה ליום הסגור', 'error')
      return
    }
    setClosedDaySaving(true)
    try {
      const result = await api('addClosedDay', {
        session: session.session,
        from,
        to,
        reason: closedDayReason,
      })
      // הטווח הממוזג מחליף את כל הטווחים המקומיים שחופפים לו.
      const mergedFrom = String(result.closedDay.from || result.closedDay.date || '')
      const mergedTo = String(result.closedDay.to || result.closedDay.date || mergedFrom)
      const overlapsMerged = (item) => {
        const itemFrom = String(item.from || item.date || '')
        const itemTo = String(item.to || item.date || itemFrom)
        return itemFrom && itemTo && itemFrom <= mergedTo && mergedFrom <= itemTo
      }
      const wasMerged = closedDays.some(overlapsMerged)
      setClosedDays((list) => [...list.filter((item) => !overlapsMerged(item)), result.closedDay].sort((a, b) => String(a.from || a.date).localeCompare(String(b.from || b.date))))
      clearClosedPick()
      setClosedDayReason('')
      showToast(wasMerged ? 'הטווח מוזג עם ימים סגורים קיימים ✓' : from === to ? 'יום סגור נוסף ✓' : 'טווח ימים סגורים נוסף ✓')
    } catch (requestError) {
      showToast(
        requestError.message === 'MISSING_CLOSED_DAY_REASON'
          ? 'יש להזין סיבה ליום הסגור'
          : 'לא ניתן להוסיף — בדקי שהתאריכים תקינים ושהטווח לא כולל רק שבת',
        'error',
      )
    } finally {
      setClosedDaySaving(false)
    }
  }

  async function deleteClosedDay(closedDayId) {
    try {
      await api('deleteClosedDay', {
        session: session.session,
        closedDayId,
      })
      setClosedDays((list) => list.filter((item) => item.id !== closedDayId))
      showToast('היום הסגור הוסר ✓')
    } catch {
      showToast('לא ניתן להסיר את היום הסגור', 'error')
    }
  }

  // אינדקס השבוע המוצג לעובדת בסיכום. ברירת מחדל: השבוע הנוכחי,
  // או השבוע האחרון בחודש כשצופים בחודש שעבר.
  function summaryWeekIndexFor(employeeId) {
    const lastIndex = Math.max(summaryWeeks.length - 1, 0)
    const stored = summaryWeekIndex[employeeId]
    if (typeof stored === 'number') return Math.min(Math.max(stored, 0), lastIndex)
    if (summaryCurrentWeekIndex >= 0) return summaryCurrentWeekIndex
    return lastIndex
  }

  function openNewEmployee() {
    setEmployeeFormError('')
    setEmployeeForm(emptyEmployeeForm())
  }

  function openEditEmployee(employee) {
    setEmployeeFormError('')
    setEmployeeForm({
      id: employee.id,
      name: employee.name || '',
      idNumber: employee.idNumber || '',
      phone: employee.phone || '',
      payType: employee.payType || 'hourly',
      hourlyRate: employee.hourlyRate != null ? String(employee.hourlyRate) : '',
      monthlySalary: employee.monthlySalary != null ? String(employee.monthlySalary) : '',
      pin: employee.pin || '',
      startDate: employee.startDate || '',
      creditPoints: employee.creditPoints != null ? String(employee.creditPoints) : '2.25',
      pensionFund: employee.pensionFund || '',
      hishtalmut: Boolean(employee.hishtalmut),
      hishtalmutEmployeePct: employee.hishtalmutEmployeePct != null ? String(employee.hishtalmutEmployeePct) : '2.5',
      hishtalmutEmployerPct: employee.hishtalmutEmployerPct != null ? String(employee.hishtalmutEmployerPct) : '7.5',
      severancePct: employee.severancePct != null ? String(employee.severancePct) : '6',
      weeklyWorkdays: employee.weeklyWorkdays != null ? employee.weeklyWorkdays : 5,
      weeklyWorkdaysSource: employee.weeklyWorkdaysSource || 'default',
      vacationUsed: employee.vacationUsed || 0,
      sickUsed: employee.sickUsed || 0,
    })
  }

  function employeeFormErrorMessage(code) {
    if (code === 'PIN_IN_USE') return 'הקוד כבר בשימוש על ידי עובדת אחרת'
    if (code === 'NETWORK' || code === 'TIMEOUT') return 'לא ניתן להתחבר לשרת כרגע'
    return 'יש למלא שם, קוד כניסה של 4 ספרות וסכום שכר תקין'
  }

  async function saveEmployeeForm(event) {
    event.preventDefault()
    if (!employeeForm) return
    setEmployeeFormError('')

    const name = employeeForm.name.trim()
    const pin = employeeForm.pin.trim()
    if (!name || !/^\d{4}$/.test(pin)) {
      setEmployeeFormError('יש למלא שם מלא וקוד כניסה של 4 ספרות')
      return
    }
    const hourlyRate = employeeForm.payType === 'hourly' ? Number(employeeForm.hourlyRate) : null
    const monthlySalary = employeeForm.payType === 'monthly' ? Number(employeeForm.monthlySalary) : null
    if (
      (employeeForm.payType === 'hourly' && !(hourlyRate > 0)) ||
      (employeeForm.payType === 'monthly' && !(monthlySalary > 0))
    ) {
      setEmployeeFormError('יש למלא סכום שכר תקין')
      return
    }
    // תאריך תחילת עבודה מגיע מתא תאריך אמיתי (ISO) — אם הוזן,
    // חייב להיות תאריך תקין.
    const startDate = employeeForm.startDate || ''
    if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setEmployeeFormError('תאריך תחילת עבודה לא תקין')
      return
    }

    setEmployeeFormSaving(true)
    try {
      const payload = {
        session: session.session,
        name,
        pin,
        idNumber: employeeForm.idNumber.trim(),
        phone: employeeForm.phone.trim(),
        payType: employeeForm.payType,
        hourlyRate,
        monthlySalary,
        startDate,
        creditPoints: Number(employeeForm.creditPoints) || 0,
        pensionFund: employeeForm.pensionFund.trim(),
        hishtalmut: Boolean(employeeForm.hishtalmut),
        hishtalmutEmployeePct: Number(employeeForm.hishtalmutEmployeePct) || 2.5,
        hishtalmutEmployerPct: Number(employeeForm.hishtalmutEmployerPct) || 7.5,
        severancePct: Number(employeeForm.severancePct) || 0,
      }
      if (employeeForm.id) {
        await api('updateEmployee', { ...payload, employeeId: employeeForm.id })
        showToast('העובדת עודכנה ✓')
      } else {
        await api('addEmployee', payload)
        showToast('העובדת נוספה ✓')
      }
      setEmployeeForm(null)
      scrollToTop()
      await loadEmployees()
    } catch (requestError) {
      setEmployeeFormError(employeeFormErrorMessage(requestError.message))
    } finally {
      setEmployeeFormSaving(false)
    }
  }

  async function deactivateEmployee(employee) {
    if (!window.confirm(`להשבית את ${employee.name}? היא לא תוכל להיכנס יותר, אבל ההיסטוריה שלה נשמרת.`)) return
    try {
      await api('deleteEmployee', { session: session.session, employeeId: employee.id })
      showToast('העובדת הושבתה')
      await loadEmployees()
    } catch {
      showToast('לא ניתן להשבית את העובדת', 'error')
    }
  }

  function downloadWorkbook(workbook, filename) {
    XLSX.writeFile(workbook, filename)
  }

  // שיתוף קובץ אקסל (Web Share API עם קבצים — עובד באייפון ובאנדרואיד).
  // מחזיר true אם השיתוף בוצע או בוטל על ידי המשתמשת, false אם שיתוף
  // קבצים לא נתמך בדפדפן — ואז הקורא יוריד את הקובץ כרגיל.
  async function shareWorkbook(workbook, filename) {
    try {
      const data = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
      const file = new File(
        [data],
        filename,
        { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      )
      if (
        typeof navigator !== 'undefined' &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({ files: [file], title: filename })
        showToast('הקובץ שותף ✓')
        return true
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return true
    }
    return false
  }

  function payrollSheetRows(payslips) {
    const header = [
      'שם', 'ת.ז.', 'תאריך תחילת עבודה', 'היקף משרה', 'ימי עבודה', 'סה״כ שעות',
      'תעריף שעתי', 'שכר חודשי קבוע', 'שכר ברוטו', 'מס הכנסה', 'ביטוח לאומי',
      'מס בריאות', 'פנסיה עובדת (6%)', 'קרן השתלמות עובדת', 'סה״כ ניכויים',
      'שכר נטו', 'פנסיה מעסיק (6.5%)', 'פיצויים מעסיק', 'ביטוח לאומי מעסיק',
      'קרן השתלמות מעסיק', 'סה״כ עלות מעסיק',
    ]
    const rows = payslips.map((item) => ([
      item.name,
      item.idNumber || '',
      excelDateCell(item.startDate),
      item.jobScope || '',
      item.daysWorked,
      excelDurationCell(item.totalHours),
      item.payType === 'hourly' ? item.hourlyRate : '',
      item.payType === 'monthly' ? item.monthlySalary : '',
      excelMoneyCell(item.gross),
      excelMoneyCell(item.deductions.incomeTax),
      excelMoneyCell(item.deductions.nationalInsurance),
      excelMoneyCell(item.deductions.healthInsurance),
      excelMoneyCell(item.deductions.pensionEmployee),
      excelMoneyCell(item.deductions.hishtalmutEmployee),
      excelMoneyCell(item.deductions.totalDeductions),
      excelMoneyCell(item.deductions.net),
      excelMoneyCell(item.employer.pensionEmployer),
      excelMoneyCell(item.employer.severance),
      excelMoneyCell(item.employer.employerNationalInsurance),
      excelMoneyCell(item.employer.hishtalmutEmployer),
      excelMoneyCell(item.employer.totalCost),
    ]))
    rows.push([
      'סה״כ', '', '', '', '', '',
      '', '',
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.gross, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.incomeTax, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.nationalInsurance, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.healthInsurance, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.pensionEmployee, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.hishtalmutEmployee, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.totalDeductions, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.deductions.net, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.employer.pensionEmployer, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.employer.severance, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.employer.employerNationalInsurance, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.employer.hishtalmutEmployer, 0)),
      excelMoneyCell(payslips.reduce((sum, item) => sum + item.employer.totalCost, 0)),
    ])
    return [header, ...rows]
  }

  async function downloadPayrollExcel(share = false) {
    try {
      const result = await api('getPayrollFull', { session: session.session, month: payrollMonth })
      const workbook = XLSX.utils.book_new()
      const sheet = XLSX.utils.aoa_to_sheet(payrollSheetRows(result.payslips || []))
      sheet['!cols'] = [{ wch: 16 }, { wch: 11 }, { wch: 13 }, { wch: 12 }, { wch: 10 }, { wch: 10 }]
      XLSX.utils.book_append_sheet(workbook, sheet, `משכורות ${payrollMonth}`)
      const filename = `משכורות-${payrollMonth}.xlsx`
      if (share && (await shareWorkbook(workbook, filename))) return
      downloadWorkbook(workbook, filename)
      showToast('קובץ האקסל הורד ✓')
    } catch {
      showToast('לא ניתן לייצא לאקסל', 'error')
    }
  }

  function hoursSheetRows(employee) {
    const header = ['תאריך', 'יום', 'כניסה', 'יציאה', 'סה״כ שעות', 'סוג דיווח', 'הערה']
    const rows = (employee.attendance || []).map((record) => ([
      excelDateCell(record.date),
      new Intl.DateTimeFormat('he-IL', { weekday: 'long' }).format(new Date(`${record.date}T12:00:00`)),
      excelClockCell(record.start),
      excelClockCell(record.end),
      excelClockCell(record.total),
      record.reportType || '',
      excelNote(record.note),
    ]))
    rows.push([])
    rows.push(['סיכום חודשי', '', '', '', '', '', ''])
    rows.push(['ימי עבודה', employee.daysWorked, '', '', '', '', ''])
    rows.push(['סה״כ שעות', excelDurationCell(employee.totalHours), '', '', '', '', ''])
    rows.push(['ימי חופשה', employee.vacationDays, '', '', '', '', ''])
    rows.push(['ימי מחלה', employee.sickDays, '', '', '', '', ''])
    rows.push(['ימי חג בתשלום', employee.closedPaidDays || 0, '', '', '', '', ''])
    if (employee.payType !== 'monthly') rows.push(['תשלום ימי חג (₪)', employee.closedPay || 0, '', '', '', '', ''])
    if ((employee.absences || []).length > 0) {
      rows.push([])
      rows.push(['היעדרויות', '', '', '', '', '', ''])
      for (const absence of employee.absences) {
        rows.push([`${absence.type}: ${absence.from}${absence.to !== absence.from ? ` – ${absence.to}` : ''}`, absence.note || '', '', '', '', '', ''])
      }
    }
    return [header, ...rows]
  }

  function sheetNameFor(name) {
    const clean = String(name || 'עובדת').replace(/[\/?*\[\]:]/g, ' ').trim() || 'עובדת'
    return clean.slice(0, 31)
  }

  async function downloadHoursExcel(employee, share = false) {
    if (!summary) return
    const workbook = XLSX.utils.book_new()
    const sheet = XLSX.utils.aoa_to_sheet(hoursSheetRows(employee))
    sheet['!cols'] = [{ wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 11 }, { wch: 10 }, { wch: 24 }]
    XLSX.utils.book_append_sheet(workbook, sheet, sheetNameFor(employee.name))
    const filename = `סיכום-שעות-${employee.name}-${summary.month}.xlsx`
    if (share && (await shareWorkbook(workbook, filename))) return
    downloadWorkbook(workbook, filename)
    showToast('קובץ סיכום השעות הורד ✓')
  }

  async function downloadAllHoursExcel(share = false) {
    if (!summary) return
    const workbook = XLSX.utils.book_new()
    for (const employee of summary.employees) {
      const sheet = XLSX.utils.aoa_to_sheet(hoursSheetRows(employee))
      sheet['!cols'] = [{ wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 11 }, { wch: 10 }, { wch: 24 }]
      XLSX.utils.book_append_sheet(workbook, sheet, sheetNameFor(employee.name))
    }
    const filename = `סיכום-שעות-כל-העובדות-${summary.month}.xlsx`
    if (share && (await shareWorkbook(workbook, filename))) return
    downloadWorkbook(workbook, filename)
    showToast('קובץ סיכום השעות הורד ✓')
  }

  async function openPayslip(employeeId, month) {
    setPayslipLoading(true)
    try {
      const result = await api('getPayslip', { session: session.session, employeeId, month })
      setPayslip(result.payslip || null)
    } catch {
      showToast('לא ניתן לטעון את התלוש', 'error')
    } finally {
      setPayslipLoading(false)
    }
  }

  // עיצוב עצמאי לדף ההדפסה של התלוש — זהה לעיצוב התלוש באפליקציה,
  // כדי שהחלון/קובץ החדש ייראה אותו דבר גם בלי ה-CSS של האפליקציה.
  function buildPayslipPrintHtml() {
    const sheet = payslipSheetRef.current
    if (!sheet || !payslip) return null
    const clone = sheet.cloneNode(true)
    clone.querySelectorAll('.payslip-actions, .payslip-topbar').forEach((node) => node.remove())
    const title = `תלוש שכר — ${payslip.name || ''} — ${monthTitle(payslip.month)}`
    return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; padding: 24px 16px; background: #fff; color: #26344c; font-family: -apple-system, 'Segoe UI', Arial, sans-serif; }
.print-page-actions { display: flex; gap: 10px; max-width: 560px; margin: 0 auto 16px; }
.print-page-actions button { flex: 1; min-height: 48px; border: 0; border-radius: 14px; font: inherit; font-size: 15px; font-weight: 800; }
.print-page-print { background: #1e815c; color: #fff; }
.print-page-close { background: #f1f3f6; color: #425267; }
.payslip-sheet { width: 100%; max-width: 560px; margin: 0 auto; }
.payslip-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.payslip-head strong { color: #173456; font-size: 24px; font-weight: 900; }
.payslip-head span { color: #77716b; font-size: 14px; font-weight: 700; }
.payslip-kindergarten { margin: 4px 0 16px; padding-bottom: 12px; border-bottom: 2px solid #173456; color: #4a5a6c; font-size: 14px; font-weight: 700; }
.payslip-rows { display: flex; flex-direction: column; }
.payslip-rows > div { min-height: 38px; display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid #f0ece8; font-size: 14px; }
.payslip-rows span { color: #66625d; }
.payslip-rows strong { color: #26344c; text-align: left; direction: ltr; }
.payslip-section-title { margin: 18px 0 6px; color: #173456; font-size: 16px; font-weight: 900; }
.payslip-detail { min-height: 0; padding: 6px 0 10px; border-bottom: 1px solid #f0ece8; font-size: 12px; line-height: 1.6; }
.payslip-detail span { color: #77716b; }
.payslip-gross { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 14px; padding: 14px; border-radius: 14px; background: #173456; color: #fff; font-size: 15px; font-weight: 800; }
.payslip-gross strong { font-size: 22px; direction: ltr; }
.payslip-total-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; padding: 12px 14px; border-radius: 14px; background: #f1f3f6; color: #26344c; font-size: 15px; font-weight: 800; }
.payslip-total-row strong { direction: ltr; }
.payslip-net { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 16px; padding: 16px 14px; border-radius: 14px; background: #1e815c; color: #fff; font-size: 16px; font-weight: 900; }
.payslip-net strong { font-size: 24px; direction: ltr; }
.payslip-note { margin: 12px 0 0; color: #77716b; font-size: 12px; line-height: 1.6; }
.payslip-disclaimer { color: #c93045; font-weight: 700; }
@media print {
  body { padding: 0; }
  .print-page-actions { display: none !important; }
  .payslip-sheet { max-width: 100%; }
}
</style>
</head>
<body>
<div class="print-page-actions">
  <button type="button" class="print-page-print" onclick="window.print()">הדפסה</button>
  <button type="button" class="print-page-close" onclick="window.close()">סגירת חלון</button>
</div>
${clone.outerHTML}
</body>
</html>`
  }

  // הדפסה באייפון: window.print() ישירות באפליקציה (PWA) לא עושה כלום,
  // לכן פותחים חלון/לשונית חדשה עם התלוש כעמוד עצמאי ומדפיסים משם.
  // אם החלון נחסם — מורידים את התלוש כקובץ HTML להדפסה.
  function printPayslip() {
    const html = buildPayslipPrintHtml()
    if (!html) {
      showToast('לא ניתן להכין את התלוש להדפסה', 'error')
      return
    }
    const win = window.open('', '_blank')
    if (!win) {
      downloadPayslipHtml()
      showToast('חלון ההדפסה נחסם — התלוש הורד כקובץ, פתחי אותו בספארי כדי להדפיס', 'error')
      return
    }
    win.document.write(html)
    win.document.close()
    win.focus()
    // ניסיון הדפסה אוטומטי; אם הוא לא פותח את חלונית ההדפסה (בחלק
    // מהדפדפנים באייפון), יש בחלון שנפתח כפתור "הדפסה" ללחיצה ידנית.
    window.setTimeout(() => {
      try {
        if (typeof win.print === 'function') win.print()
      } catch {
        // מתעלמים — הכפתור בחלון שנפתח מאפשר הדפסה ידנית
      }
    }, 500)
    showToast('חלון ההדפסה נפתח — אם חלונית ההדפסה לא הופיעה, לחצי על "הדפסה" בחלון שנפתח')
  }

  // גיבוי שתמיד עובד: הורדת התלוש כקובץ HTML עצמאי להדפסה.
  // פותחים אותו בספארי ומדפיסים משם, או שומרים כ-PDF דרך תפריט השיתוף.
  function downloadPayslipHtml() {
    const html = buildPayslipPrintHtml()
    if (!html) {
      showToast('לא ניתן להכין את התלוש להורדה', 'error')
      return
    }
    const blob = new Blob(['\uFEFF' + html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `תלוש-שכר-${payslip.name || 'עובדת'}-${payslip.month}.html`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('התלוש הורד כקובץ ✓ — פתחי אותו בספארי כדי להדפיס או לשמור כ-PDF')
  }

  // כותרת טאב המשמרות: טווח תאריכי השבוע המוצג, תאריך מלא כולל שנה.
  const weekTitle = `${formatDateFull(weekDays[0])} – ${formatDateFull(weekDays[4])}`

  return (
    <main className="screen app-screen manager-screen">
      <div className="manager-sticky-top">
      <header className="manager-header">
        <img className="header-logo" src="./logo.png" alt="גן מקסים" />
        <div className="manager-header-text">
          <strong>ניהול הגן</strong>
          <span>שלום, {session?.name || 'אלכס'}</span>
        </div>
        <button type="button" className="manager-logout" onClick={onLogout}>התנתקות</button>
      </header>

      <nav className="manager-tabs" aria-label="לשוניות ניהול">
        {[
          ['shifts', 'משמרות'],
          ['today', 'היום'],
          ['summary', 'סיכום עובדות'],
          ['employees', 'עובדות'],
          ['payroll', 'משכורות'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={tab === value ? 'active' : ''}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === 'payroll' && payroll && (
        <div className="payroll-total-bar" aria-label="סיכום משכורות החודש">
          <span>
            סה״כ ברוטו
            <strong>{ils.format(payroll.totalPay)}</strong>
          </span>
          <span>
            סה״כ נטו
            <strong>{ils.format(payroll.totalNet ?? 0)}</strong>
          </span>
          <span>
            עובדות
            <strong>{payroll.employees.length}</strong>
          </span>
        </div>
      )}
      </div>

      {loading && <div className="history-state">טוען…</div>}

      {!loading && tab === 'shifts' && (
        <section className="page-content manager-content">
          <div className="manager-week-nav">
            <button type="button" onClick={() => setWeekOffset((value) => value - 1)} aria-label="שבוע קודם">‹</button>
            <h2>{weekTitle}</h2>
            <button type="button" onClick={() => setWeekOffset((value) => value + 1)} aria-label="שבוע הבא">›</button>
          </div>
          <p className="manager-hint">לחיצה על משבצת מחליפה משמרת: מלאה ← בוקר ← צהריים ← בלי משמרת</p>
          {dateKey(weekDays[4]) < dateKey(new Date()) && (
            <p className="shifts-note">השבוע הזה כבר עבר — צפייה בלבד, לא ניתן לשנות משמרות.</p>
          )}

          <div className="shift-board">
            <div className="shift-board-header">
              <span className="shift-board-name">עובדת</span>
              {weekDays.map((day, index) => (
                <span key={dateKey(day)} className="shift-board-day">
                  <b>{WEEKDAY_SHORT[index]}</b>
                  <small>{formatDay(day)}</small>
                </span>
              ))}
            </div>
            {roster.map((employee) => (
              <div className="shift-board-row" key={employee.id}>
                <span className="shift-board-name">{employee.name}</span>
                {weekDays.map((day) => {
                  const key = dateKey(day)
                  const shift = shiftFor(employee.id, key)
                  const isClosed = isDateClosed(closedDays, key)
                  const isPast = key < dateKey(new Date())
                  if (isPast) {
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`shift-board-cell past ${shift ? `kind-${shift.kind}` : 'kind-none'}`}
                        disabled
                        aria-label={`משמרת נעולה ב-${formatDay(day)} — היום כבר עבר`}
                        title="משמרת שעברה — נעולה לשינוי"
                      >
                        {shift ? KIND_LABELS[shift.kind] : '—'}
                      </button>
                    )
                  }
                  if (isClosed) {
                    const closedReason = closedReasonFor(closedDays, key)
                    return (
                      <button
                        key={key}
                        type="button"
                        className="shift-board-cell closed"
                        disabled
                        aria-label={`יום סגור ב-${formatDay(day)}${closedReason ? ` — ${closedReason}` : ''}`}
                        title={closedReason || undefined}
                      >
                        סגור
                      </button>
                    )
                  }
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`shift-board-cell ${shift ? `kind-${shift.kind}` : 'kind-none'}`}
                      onClick={() => cycleShift(employee.id, key)}
                      aria-label={`משמרת של ${employee.name} ב-${formatDay(day)}`}
                    >
                      {shift ? KIND_LABELS[shift.kind] : '+'}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>

          <div className="shift-board-legend">
            <span><i className="shift-kind-badge kind-full" /> מלאה</span>
            <span><i className="shift-kind-badge kind-morning" /> בוקר</span>
            <span><i className="shift-kind-badge kind-afternoon" /> צהריים</span>
          </div>
          <p className="shifts-note">בשישי ובשבת הגן סגור — אין משמרות.</p>

          <section className="copy-shifts-card" aria-label="העתקת משמרות">
            <h3>העתקת משמרות</h3>
            <p className="copy-shifts-hint">
              מעתיקה את כל המשמרות של השבוע המוצג ({weekTitle}) לשבוע הבא
              ({nextWeekTitle}) — בלי להזין אחת־אחת.
            </p>
            <button
              type="button"
              className="copy-shifts-button"
              disabled={copySaving}
              onClick={() => copyWeekShifts(1)}
            >
              {copySaving ? 'מעתיקה…' : 'העתקת משמרות לשבוע הבא'}
            </button>
            <button
              type="button"
              className="copy-shifts-other-toggle"
              onClick={() => setCopyOtherOpen((value) => !value)}
              aria-expanded={copyOtherOpen}
            >
              {copyOtherOpen ? 'סגירת בחירת שבוע ▴' : 'לשבוע אחר… ▾'}
            </button>
            {copyOtherOpen && (
              <div className="copy-shifts-other">
                <div className="copy-shifts-row">
                  <span className="copy-shifts-label">לשבוע:</span>
                  <div className="copy-shifts-nav">
                    <button
                      type="button"
                      onClick={() => setCopyTargetOffset((value) => value - 1)}
                      aria-label="שבוע יעד קודם"
                    >
                      ‹
                    </button>
                    <b>{copyTargetTitle}</b>
                    <button
                      type="button"
                      onClick={() => setCopyTargetOffset((value) => value + 1)}
                      aria-label="שבוע יעד הבא"
                    >
                      ›
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="copy-shifts-button"
                  disabled={copySaving || copyTargetOffset === 0}
                  onClick={() => copyWeekShifts()}
                >
                  {copySaving ? 'מעתיקה…' : `העתקת משמרות לשבוע ${copyTargetTitle}`}
                </button>
                {copyTargetOffset === 0 && (
                  <p className="copy-shifts-note">שבוע היעד הוא השבוע המוצג — בחרי שבוע אחר.</p>
                )}
              </div>
            )}
          </section>

          <section className="closed-days-card" aria-label="ימים סגורים">
            <h3>ימים סגורים</h3>
            <p className="closed-days-hint">
              חגים וימי חופשה של הגן — בחרי טווח בלוח: לחיצה ראשונה קובעת
              את תחילת הטווח, לחיצה שנייה את סופו. ימים שכבר מוגדרים
              כסגורים מסומנים בפסים ורודים, עם הסיבה בהקשה עליהם.
              ביום סגור אי אפשר להזין עבודה או לשבץ משמרת — בדיוק כמו בשבת.
              רשומות שכבר נשמרו בתאריך הזה לא נמחקות.
            </p>
            <form className="closed-days-form" onSubmit={addClosedDay}>
              <div className="mini-cal" aria-label="בחירת טווח ימים סגורים">
                <div className="mini-cal-header">
                  <button
                    type="button"
                    className="mini-cal-arrow"
                    onClick={() => setClosedCalMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}
                    aria-label="חודש קודם"
                  >
                    ‹
                  </button>
                  <h4>{new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(closedCalMonth)}</h4>
                  <button
                    type="button"
                    className="mini-cal-arrow"
                    onClick={() => setClosedCalMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}
                    aria-label="חודש הבא"
                  >
                    ›
                  </button>
                </div>
                <div className="mini-cal-weekdays">
                  {['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map((day) => (
                    <div key={day}>{day}</div>
                  ))}
                </div>
                <div className="mini-cal-grid">
                  {buildMiniCalendar(closedCalMonth.getFullYear(), closedCalMonth.getMonth()).map((cell) => {
                    const saturday = new Date(`${cell.key}T12:00:00`).getDay() === 6
                    // ימים שכבר הוגדרו כסגורים מסומנים בפסים ורודים —
                    // רק בתוך החודש, ושבת נשארת אפורה כרגיל.
                    const alreadyClosed = !cell.outside && !saturday && isDateClosed(closedDays, cell.key)
                    const closedReason = alreadyClosed ? closedReasonFor(closedDays, cell.key) : ''
                    const inRange = Boolean(closedPickStart)
                      && (!closedPickEnd
                        ? cell.key === closedPickStart
                        : cell.key >= closedPickStart && cell.key <= closedPickEnd)
                    const isEdge = (closedPickStart && cell.key === closedPickStart)
                      || (closedPickEnd && cell.key === closedPickEnd)
                    const isToday = cell.key === dateKey(new Date())
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        disabled={cell.outside}
                        onClick={() => pickClosedDay(cell.key)}
                        className={`mini-cal-day ${cell.outside ? 'outside' : ''} ${saturday ? 'saturday' : ''} ${alreadyClosed ? 'already-closed' : ''} ${inRange ? 'in-range' : ''} ${isEdge ? 'range-edge' : ''} ${isToday ? 'today' : ''}`}
                        aria-label={alreadyClosed ? `${formatDateLong(cell.key)} — יום סגור${closedReason ? ` (${closedReason})` : ''}` : formatDateLong(cell.key)}
                        title={alreadyClosed ? (closedReason ? `יום סגור — ${closedReason}` : 'יום סגור') : undefined}
                      >
                        {cell.day}
                      </button>
                    )
                  })}
                </div>
                <p className="mini-cal-selection">
                  <span>
                    {!closedPickStart
                      ? 'בחרי יום התחלה בלוח — לחיצה שנייה תקבע את סוף הטווח'
                      : !closedPickEnd
                        ? `נבחרה התחלה: ${formatDateLong(closedPickStart)} — לחצי על יום הסיום, או על אותו יום לטווח של יום אחד`
                        : `נבחר: ${formatClosedRange(closedPickStart, closedPickEnd)}`}
                  </span>
                  {closedPickStart && (
                    <button type="button" className="mini-cal-clear" onClick={clearClosedPick} title="ניקוי הבחירה" aria-label="ניקוי הבחירה">
                      ×
                    </button>
                  )}
                </p>
              </div>
              <label>
                סיבה *
                <input
                  type="text"
                  value={closedDayReason}
                  placeholder="למשל: חג, חופשת חנוכה"
                  onChange={(event) => setClosedDayReason(event.target.value)}
                  required
                />
              </label>
              <button type="submit" disabled={closedDaySaving || !closedPickStart}>
                {closedDaySaving ? 'מוסיף…' : 'הוספת ימים סגורים'}
              </button>
            </form>
            {closedDays.length === 0 ? (
              <p className="closed-days-empty">אין ימים סגורים מוגדרים.</p>
            ) : (
              <ul className="closed-days-list">
                {closedDays.map((item) => (
                  <li key={item.id}>
                    <span>
                      <strong>{formatClosedRange(item.from || item.date, item.to || item.date)}</strong>
                      {item.reason ? ` — ${item.reason}` : ''}
                    </span>
                    <button
                      type="button"
                      className="closed-days-delete"
                      onClick={() => deleteClosedDay(item.id)}
                      aria-label={`מחיקת ימים סגורים ב-${formatClosedRange(item.from || item.date, item.to || item.date)}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      )}

      {!loading && tab === 'today' && (
        <section className="page-content manager-content">
          <h2 className="manager-section-title">
            {overviewDate ? new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${overviewDate}T12:00:00`)) : ''}
          </h2>
          {overviewSaturday && (
            <div className="saturday-note">היום שבת — הגן סגור</div>
          )}
          {overviewClosedDay && !overviewSaturday && (
            <div className="saturday-note">היום יום סגור — הגן סגור{overviewClosedReason ? ` — ${overviewClosedReason}` : ''}</div>
          )}
          <div className="today-list">
            {(overview || []).map((item) => (
              <article className="today-row" key={item.employeeId}>
                <div className="today-row-main">
                  <strong>{item.name}</strong>
                  <span className="today-row-sub">
                    {item.absenceType
                      ? `נעדרת (${item.absenceType})`
                      : item.shiftKindLabel
                        ? `משמרת: ${item.shiftKindLabel}`
                        : 'לא במשמרת היום'}
                  </span>
                </div>
                <div className="today-row-status">
                  {item.marked ? (
                    <>
                      <span>עבדה היום ✓</span>
                      <small>סומנה נוכחות</small>
                    </>
                  ) : item.start ? (
                    <>
                      <span>{item.start} – {item.end || '…'}</span>
                      <small>{item.total ? `${item.total} שעות` : 'בעבודה'}</small>
                    </>
                  ) : (
                    <span className="today-row-missing">לא דיווחה כניסה</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {!loading && tab === 'summary' && summary && (
        <section className="page-content manager-content">
          {selectedSummaryEmployee ? (
            <div className="summary-detail">
              <button
                type="button"
                className="summary-back"
                onClick={() => { setSelectedSummaryEmployee(null); scrollToTop() }}
              >
                ‹ חזרה לסיכום
              </button>
              {(() => {
                const employee = summary.employees.find((item) => item.employeeId === selectedSummaryEmployee)
                if (!employee) return null
                // שבוע אחד בכל פעם — לעולם לא רשימה אינסופית של ימים.
                const weekIndex = summaryWeekIndexFor(employee.employeeId)
                const week = summaryWeeks[weekIndex]
                const weekStart = week ? dateKey(week.sunday) : ''
                const weekEnd = week ? dateKey(week.saturday) : ''
                const weekRecords = week
                  ? employee.attendance.filter(
                    (record) => record.date >= weekStart && record.date <= weekEnd,
                  )
                  : []
                const weekAbsences = week
                  ? employee.absences.filter(
                    (absence) => absence.from <= weekEnd && absence.to >= weekStart,
                  )
                  : []
                const confirmation = confirmations[employee.employeeId]
                const confirmed = confirmation?.status === 'confirmed'
                return (
                  <article className="summary-card">
                    <div className="summary-card-head">
                      <strong>{employee.name}</strong>
                      <span className="summary-hours">{employee.payType === 'monthly' ? '—' : `${formatHours(employee.totalHours)} שעות`}</span>
                    </div>
                    <div className="summary-stats">
                      <div><span>ימי עבודה</span><strong>{employee.daysWorked}</strong></div>
                      <div><span>ימי חופשה</span><strong>{employee.vacationDays}</strong></div>
                      <div><span>ימי מחלה</span><strong>{employee.sickDays}</strong></div>
                      <div><span>ימי חג בתשלום</span><strong>{employee.closedPaidDays || 0}</strong></div>
                    </div>
                    <div className="summary-balances">
                      <span>יתרת חופשה (סוף החודש): <strong>{formatBalanceDays(employee.vacationBalance)} ימים</strong></span>
                      <span>יתרת מחלה (סוף החודש): <strong>{formatBalanceDays(employee.sickBalance)} ימים</strong></span>
                    </div>
                    <div className={`summary-confirmation ${confirmed ? 'confirmed' : 'pending'}`}>
                      {confirmed
                        ? `אישור שעות: אושר וננעל ✓ · ${formatConfirmedDate(confirmation.confirmedAt)}`
                        : 'אישור שעות: ממתין לאישור'}
                    </div>
                    {confirmed && (
                      <button
                        type="button"
                        className="unlock-button"
                        onClick={() => unlockSummaryMonth(employee.employeeId)}
                        disabled={unlockSaving}
                      >
                        {unlockSaving ? 'פותחת נעילה…' : '🔓 פתיחת נעילה'}
                      </button>
                    )}
                    <div className="summary-days">
                      <nav className="shifts-week-nav" aria-label="ימי נוכחות לפי שבוע">
                        <button
                          type="button"
                          className="week-nav-btn"
                          onClick={() => setSummaryWeekIndex((prev) => ({
                            ...prev,
                            [employee.employeeId]: Math.max(weekIndex - 1, 0),
                          }))}
                          aria-label="שבוע קודם"
                          disabled={weekIndex <= 0}
                        >
                          ‹
                        </button>
                        <h2>{week ? weekRangeLabel(week.sunday, week.saturday) : ''}</h2>
                        <button
                          type="button"
                          className="week-nav-btn"
                          onClick={() => setSummaryWeekIndex((prev) => ({
                            ...prev,
                            [employee.employeeId]: Math.min(weekIndex + 1, summaryWeeks.length - 1),
                          }))}
                          aria-label="שבוע הבא"
                          disabled={weekIndex >= summaryWeeks.length - 1}
                        >
                          ›
                        </button>
                      </nav>
                      {summary.month === currentMonthKey() && summaryCurrentWeekIndex >= 0 && weekIndex !== summaryCurrentWeekIndex && (
                        <button
                          type="button"
                          className="current-week-btn"
                          onClick={() => setSummaryWeekIndex((prev) => ({
                            ...prev,
                            [employee.employeeId]: summaryCurrentWeekIndex,
                          }))}
                        >
                          השבוע הנוכחי
                        </button>
                      )}
                      {weekRecords.length === 0 && weekAbsences.length === 0 && (
                        <p className="summary-empty">אין דיווחי נוכחות בשבוע זה</p>
                      )}
                      {weekRecords.map((record) => (
                        <div className="summary-day" key={record.id}>
                          <span>{formatDateLong(record.date)}</span>
                          {(!record.start && !record.end) ? (
                            <strong>סומנה כעבדה ✓</strong>
                          ) : (
                            <strong>{record.start || '—'} – {record.end || '…'}</strong>
                          )}
                          <span>{record.total || ''}</span>
                          <span className="summary-day-actions">
                            {employee.payType !== 'monthly' && (
                              <button
                                type="button"
                                className="summary-icon-button edit"
                                onClick={() => openManualEntry(employee, record.date, record)}
                                title="עריכת דיווח"
                                aria-label={`עריכת דיווח ${formatDateLong(record.date)}`}
                              >
                                <PencilIcon />
                              </button>
                            )}
                            <button
                              type="button"
                              className="summary-icon-button delete"
                              onClick={() => deleteWorkedMark(employee.employeeId, record)}
                              disabled={deleteMarkSavingId === record.id}
                              title="מחיקת דיווח"
                              aria-label={`מחיקת דיווח ${formatDateLong(record.date)}`}
                            >
                              <TrashIcon />
                            </button>
                          </span>
                        </div>
                      ))}
                      {weekAbsences.map((absence) => (
                        <div className={`summary-day absence ${absence.type === 'מחלה' ? 'sick' : 'vacation'}`} key={absence.id}>
                          <span>{absence.type} · {formatDateLong(absence.from)}{absence.to !== absence.from ? ` – ${formatDateLong(absence.to)}` : ''}</span>
                          <strong>{absence.note || ''}</strong>
                        </div>
                      ))}
                      {week && [0, 1, 2, 3, 4].map((offset) => {
                        const dayKey = dateKey(addDays(week.sunday, offset))
                        if (dayKey > dateKey(new Date())) return null
                        if (weekRecords.some((record) => record.date === dayKey)) return null
                        if (weekAbsences.some((absence) => absence.from <= dayKey && absence.to >= dayKey)) return null
                        if (isDateClosed(closedDays, dayKey)) return null
                        return (
                          <div className="summary-day missing" key={dayKey}>
                            <span>{formatDateLong(dayKey)}</span>
                            <strong>אין דיווח</strong>
                            <button
                              type="button"
                              className="summary-icon-button mark"
                              onClick={() => (employee.payType === 'monthly'
                                ? markWorkedForEmployee(employee.employeeId, dayKey)
                                : openManualEntry(employee, dayKey))}
                              disabled={markDaySavingId === dayKey}
                              title="סימון יום עבודה"
                              aria-label={`סימון יום עבודה ${formatDateLong(dayKey)}`}
                            >
                              {markDaySavingId === dayKey ? '…' : '＋'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                    <div className="export-row export-row-tight">
                      <button
                        type="button"
                        className="summary-share-button"
                        onClick={() => downloadHoursExcel(employee, true)}
                      >
                        שיתוף (Excel)
                      </button>
                    </div>
                  </article>
                )
              })()}
            </div>
          ) : auditOpen ? (
            <div className="audit-view">
              <button
                type="button"
                className="summary-back"
                onClick={() => { setAuditOpen(false); scrollToTop() }}
              >
                ‹ חזרה לסיכום
              </button>
              <h2 className="manager-section-title">היסטוריית שינויים</h2>
              <div className="audit-filters">
                <label className="audit-filter-field">
                  <span>עובדת</span>
                  <select
                    value={auditEmployee}
                    onChange={(event) => setAuditEmployee(event.target.value)}
                    aria-label="עובדת"
                  >
                    <option value="">כל העובדות</option>
                    {summary.employees.map((item) => (
                      <option key={item.employeeId} value={item.employeeId}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <label className="audit-filter-field">
                  <span>חודש</span>
                  <div className="audit-month-input">
                    <input
                      type="month"
                      value={auditMonth}
                      onChange={(event) => setAuditMonth(event.target.value)}
                      aria-label="חודש"
                    />
                    {auditMonth && (
                      <button type="button" className="audit-clear" onClick={() => setAuditMonth('')} aria-label="ניקוי חודש">×</button>
                    )}
                  </div>
                  <small>{auditMonth ? monthTitle(auditMonth) : 'כל החודשים'}</small>
                </label>
              </div>
              {!auditLoading && auditLog.length > 0 && (
                <p className="audit-count">
                  {auditLog.length} שינויים{auditMonth ? ` · ${monthTitle(auditMonth)}` : ''}
                </p>
              )}
              {auditLoading ? (
                <p className="summary-empty">טוענת…</p>
              ) : auditLog.length === 0 ? (
                <p className="summary-empty">אין שינויים מתועדים</p>
              ) : (
                <div className="audit-list">
                  {auditLog.map((entry) => (
                    <div className="audit-row" key={entry.id}>
                      <span className="audit-time">{formatAuditTime(entry.at)}</span>
                      <span className="audit-main"><strong>{entry.employeeName}</strong> · {entry.summary}</span>
                      <span className="audit-actor">{entry.actorRole === 'manager' ? `מנהל (${entry.actorName})` : entry.actorName}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="manager-week-nav">
                <button type="button" onClick={() => setSummaryMonth((value) => shiftMonth(value, -1))} aria-label="חודש קודם">‹</button>
                <h2>{monthTitle(summary.month)}</h2>
                <button type="button" onClick={() => setSummaryMonth((value) => shiftMonth(value, 1))} aria-label="חודש הבא">›</button>
              </div>

              <div className="export-row">
                <button type="button" className="payroll-share-button" onClick={() => downloadAllHoursExcel(true)}>
                  שיתוף (Excel)
                </button>
                <button type="button" className="audit-history-button" onClick={() => setAuditOpen(true)}>
                  היסטוריית שינויים
                </button>
              </div>

              <div className="summary-list">
                {summary.employees.map((employee) => {
                  const confirmation = confirmations[employee.employeeId]
                  const confirmed = confirmation?.status === 'confirmed'
                  return (
                    <button
                      type="button"
                      className="summary-row"
                      key={employee.employeeId}
                      onClick={() => setSelectedSummaryEmployee(employee.employeeId)}
                    >
                      <span className="summary-row-main">
                        <strong>{employee.name}</strong>
                        <small>{employee.daysWorked} ימי עבודה · {employee.vacationDays} חופשה · {employee.sickDays} מחלה</small>
                      </span>
                      <span className="summary-row-side">
                        <span className="summary-hours">{employee.payType === 'monthly' ? '—' : `${formatHours(employee.totalHours)} שעות`}</span>
                        <span className={`summary-row-tag ${confirmed ? 'confirmed' : 'pending'}`}>
                          {confirmed ? 'אושר ✓' : 'ממתין לאישור'}
                        </span>
                      </span>
                      <span className="summary-row-chevron" aria-hidden="true">‹</span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </section>
      )}

      {!loading && tab === 'employees' && (
        <section className="page-content manager-content">
          <h2 className="manager-section-title">ניהול עובדות</h2>

          {employeeForm ? (
            <form className="employee-form" onSubmit={saveEmployeeForm}>
              <div className="employee-form-header">
                <button
                  type="button"
                  className="employee-form-back"
                  onClick={() => { setEmployeeForm(null); scrollToTop() }}
                  aria-label="חזרה לרשימת העובדות"
                >
                  <ArrowBack />
                </button>
                <h3>{employeeForm.id ? `עריכת עובדת — ${employeeForm.name}` : 'עובדת חדשה'}</h3>
                <span className="employee-form-header-spacer" aria-hidden="true" />
              </div>
              <section className="employee-form-section">
                <h4>פרטים אישיים</h4>
              <label>
                שם מלא
                <input
                  type="text"
                  value={employeeForm.name}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, name: event.target.value })}
                  required
                />
              </label>
              <label>
                תעודת זהות (אופציונלי — לתלוש)
                <input
                  type="text"
                  inputMode="numeric"
                  value={employeeForm.idNumber}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, idNumber: event.target.value.replace(/\D/g, '').slice(0, 9) })}
                  placeholder="9 ספרות"
                />
              </label>
              <label>
                טלפון (אופציונלי)
                <input
                  type="tel"
                  value={employeeForm.phone}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, phone: event.target.value })}
                  placeholder="05x-xxxxxxx"
                />
              </label>
              </section>
              <section className="employee-form-section">
                <h4>עבודה ושכר</h4>
              <label>
                תאריך תחילת עבודה (לתלוש — ותק)
                <span className="date-input-wrap">
                  <input
                    type="date"
                    className="date-input"
                    value={employeeForm.startDate}
                    onChange={(event) => setEmployeeForm({
                      ...employeeForm,
                      startDate: event.target.value,
                    })}
                  />
                  <span
                    className={`date-display${employeeForm.startDate ? '' : ' date-display-empty'}`}
                    aria-hidden="true"
                  >
                    {formatStartDateHebrew(employeeForm.startDate) || 'בחירת תאריך'}
                  </span>
                </span>
              </label>
              <div className="employee-paytype">
                <span>סוג שכר</span>
                <div className="employee-paytype-buttons">
                  <button
                    type="button"
                    className={employeeForm.payType === 'hourly' ? 'active' : ''}
                    onClick={() => setEmployeeForm({ ...employeeForm, payType: 'hourly' })}
                  >
                    שעתי
                  </button>
                  <button
                    type="button"
                    className={employeeForm.payType === 'monthly' ? 'active' : ''}
                    onClick={() => setEmployeeForm({ ...employeeForm, payType: 'monthly' })}
                  >
                    חודשי קבוע
                  </button>
                </div>
              </div>
              {employeeForm.payType === 'hourly' ? (
                <label>
                  תעריף שעתי (₪)
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={employeeForm.hourlyRate}
                    onChange={(event) => setEmployeeForm({ ...employeeForm, hourlyRate: event.target.value })}
                    required
                  />
                </label>
              ) : (
                <label>
                  שכר חודשי קבוע (₪)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={employeeForm.monthlySalary}
                    onChange={(event) => setEmployeeForm({ ...employeeForm, monthlySalary: event.target.value })}
                    required
                  />
                </label>
              )}
              </section>
              <section className="employee-form-section">
                <h4>תלוש</h4>
              <label>
                נקודות זיכוי (מס הכנסה)
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.25"
                  value={employeeForm.creditPoints}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, creditPoints: event.target.value })}
                />
              </label>
              <label>
                אחוז פיצויים (%)
                <input
                  type="number"
                  min="0"
                  max="8.33"
                  step="0.5"
                  value={employeeForm.severancePct}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, severancePct: event.target.value })}
                />
              </label>
              <label>
                שם קופת הפנסיה (אופציונלי — מופיע בתלוש)
                <input
                  type="text"
                  value={employeeForm.pensionFund}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, pensionFund: event.target.value })}
                  placeholder="למשל: מגדל, הראל, כלל"
                />
              </label>
              <div className="employee-paytype">
                <span>קרן השתלמות</span>
                <div className="employee-paytype-buttons">
                  <button
                    type="button"
                    className={!employeeForm.hishtalmut ? 'active' : ''}
                    onClick={() => setEmployeeForm({ ...employeeForm, hishtalmut: false })}
                  >
                    ללא
                  </button>
                  <button
                    type="button"
                    className={employeeForm.hishtalmut ? 'active' : ''}
                    onClick={() => setEmployeeForm({ ...employeeForm, hishtalmut: true })}
                  >
                    עם קרן השתלמות
                  </button>
                </div>
              </div>
              {employeeForm.hishtalmut && (
                <>
                  <label>
                    קרן השתלמות — הפרשת עובדת (%)
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.5"
                      value={employeeForm.hishtalmutEmployeePct}
                      onChange={(event) => setEmployeeForm({ ...employeeForm, hishtalmutEmployeePct: event.target.value })}
                    />
                  </label>
                  <label>
                    קרן השתלמות — הפרשת מעסיק (%)
                    <input
                      type="number"
                      min="0"
                      max="15"
                      step="0.5"
                      value={employeeForm.hishtalmutEmployerPct}
                      onChange={(event) => setEmployeeForm({ ...employeeForm, hishtalmutEmployerPct: event.target.value })}
                    />
                  </label>
                </>
              )}

              {(() => {
                // יתרות מחושבות — תצוגה בלבד, לפי הנתונים שבטופס.
                // חופשה: זכאות שנתית לפי ותק חלקי 12 לחודש, יחסי
                // לימי העבודה השבועיים של עובדת שעתית; מחלה 1.5
                // ימים לחודש (יחסי) עד 90 ימים. יתרת פתיחה 0
                // לכולן; יתרת החופשה מוגבלת לזכאות השנתית.
                // מתעדכן לאחר השמירה אם משנים את תאריך
                // ההתחלה או את סוג השכר.
                const preview = computeBalances({
                  startDate: employeeForm.startDate || '',
                  vacationUsed: employeeForm.vacationUsed || 0,
                  sickUsed: employeeForm.sickUsed || 0,
                  weeklyWorkdays: Number(employeeForm.weeklyWorkdays) || 5,
                  weeklyWorkdaysSource: employeeForm.weeklyWorkdaysSource || 'default',
                  isPartTime: employeeForm.payType !== 'monthly',
                  asOf: new Date(),
                })
                return (
                  <>
                    <div className="employee-balance-box">
                      <span>זכאות חופשה שנתית (לפי חוק, לפי ותק) — לקריאה בלבד:</span>
                      <strong>
                        זכאות שנתית: {formatBalanceDays(preview.vacationCap)} ימים
                        {' · '}
                        צבירה: {formatBalanceDays(preview.vacationMonthlyRate)} לחודש
                      </strong>
                      <small>
                        מחלה: צבירה {formatBalanceDays(preview.sickMonthlyRate)} לחודש (עד 90 ימים)
                        {employeeForm.payType !== 'monthly' && (
                          <>
                            {' · '}
                            {weeklyWorkdaysSourceText(employeeForm.weeklyWorkdaysSource, employeeForm.weeklyWorkdays)}
                          </>
                        )}
                      </small>
                      <small>יתרת החופשה מוגבלת לזכאות השנתית — לא צוברים מעבר לשנה אחת.</small>
                    </div>
                    <div className="employee-balance-box">
                      <span>יתרה מחושבת (צבירה אוטומטית):</span>
                      <strong>
                        חופשה {formatBalanceDays(preview.vacationBalance)} ימים
                        {' · '}
                        מחלה {formatBalanceDays(preview.sickBalance)} ימים
                      </strong>
                      <small>
                        חופשה: נצברו {formatBalanceDays(preview.vacationAccrued)} · נוצלו {formatBalanceDays(preview.vacationUsed)}
                        {' · '}
                        מחלה: נצברו {formatBalanceDays(preview.sickAccrued)} · נוצלו {formatBalanceDays(preview.sickUsed)}
                      </small>
                    </div>
                  </>
                )
              })()}
              </section>
              <section className="employee-form-section">
                <h4>כניסה לאפליקציה</h4>
              <label>
                קוד כניסה (4 ספרות)
                <input
                  type="text"
                  inputMode="numeric"
                  value={employeeForm.pin}
                  onChange={(event) => setEmployeeForm({ ...employeeForm, pin: event.target.value.replace(/\D/g, '').slice(0, 4) })}
                  placeholder="••••"
                  required
                />
              </label>
              </section>

              {employeeFormError && <div className="employee-form-error">{employeeFormError}</div>}

              <div className="employee-form-actions">
                <button type="button" className="employee-cancel-button" onClick={() => { setEmployeeForm(null); scrollToTop() }}>
                  ביטול
                </button>
                <button type="submit" className="employee-save-button" disabled={employeeFormSaving}>
                  {employeeFormSaving ? 'שומר…' : 'שמירה'}
                </button>
              </div>
              {employeeForm.id && (
                <button
                  type="button"
                  className="employee-deactivate-button"
                  onClick={() => {
                    const target = employees.find((item) => item.id === employeeForm.id)
                    if (target) {
                      setEmployeeForm(null)
                      deactivateEmployee(target)
                    }
                  }}
                >
                  השבתת עובדת
                </button>
              )}
            </form>
          ) : (
            <>
              {employerSettings && (
                <section className="employer-settings-box">
                  <button
                    type="button"
                    className="employer-settings-toggle"
                    onClick={() => setEmployerOpen((value) => !value)}
                    aria-expanded={employerOpen}
                  >
                    <span>הגדרות מעסיק — מופיעות בתלוש</span>
                    <span aria-hidden="true">{employerOpen ? '▴' : '▾'}</span>
                  </button>
                  {employerOpen && (
                <form className="employer-settings" onSubmit={saveEmployerSettings}>
                  <h3>הגדרות מעסיק — מופיעות בתלוש</h3>
                  <label>
                    שם המעסיק
                    <input
                      type="text"
                      value={employerSettings.name || ''}
                      onChange={(event) => setEmployerSettings({ ...employerSettings, name: event.target.value })}
                    />
                  </label>
                  <label>
                    ת.ז. / ח.פ. של המעסיק
                    <input
                      type="text"
                      inputMode="numeric"
                      value={employerSettings.idNumber || ''}
                      onChange={(event) => setEmployerSettings({ ...employerSettings, idNumber: event.target.value.replace(/\D/g, '').slice(0, 9) })}
                      placeholder="9 ספרות"
                    />
                  </label>
                  <label>
                    כתובת המעסיק
                    <input
                      type="text"
                      value={employerSettings.address || ''}
                      onChange={(event) => setEmployerSettings({ ...employerSettings, address: event.target.value })}
                      placeholder="רחוב, מספר, עיר"
                    />
                  </label>
                  <label>
                    אופן התשלום
                    <input
                      type="text"
                      value={employerSettings.paymentMethod || ''}
                      onChange={(event) => setEmployerSettings({ ...employerSettings, paymentMethod: event.target.value })}
                      placeholder="העברה בנקאית"
                    />
                  </label>
                  <button type="submit" className="employer-save-button" disabled={employerSaving}>
                    {employerSaving ? 'שומר…' : 'שמירת הגדרות מעסיק'}
                  </button>
                </form>
                  )}
                </section>
              )}
              <button type="button" className="employee-add-button" onClick={openNewEmployee}>
                ＋ הוספת עובדת חדשה
              </button>
              <div className="employee-list">
                {employees.map((employee) => (
                  <article
                    className={`employee-card ${employee.active ? '' : 'inactive'}`}
                    key={employee.id}
                    onClick={() => openEditEmployee(employee)}
                  >
                    <div className="employee-card-main">
                      <strong>{employee.name}</strong>
                      <span>
                        {employee.payType === 'monthly'
                          ? `שכר חודשי קבוע · ${ils.format(employee.monthlySalary || 0)}`
                          : `שעתי · ${ils.format(employee.hourlyRate || 0)} לשעה`}
                      </span>
                      {(employee.phone || employee.idNumber) && (
                        <span>
                          {[
                            employee.phone ? `טלפון: ${employee.phone}` : null,
                            employee.idNumber ? `ת.ז.: ${employee.idNumber}` : null,
                          ].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      {!employee.active && <span className="employee-inactive-label">לא פעילה</span>}
                    </div>
                    <div className="employee-card-side">
                      <button
                        type="button"
                        className="employee-pin-button"
                        onClick={(event) => {
                          event.stopPropagation()
                          setShownPins((current) => ({ ...current, [employee.id]: !current[employee.id] }))
                        }}
                      >
                        קוד: {shownPins[employee.id] ? employee.pin : '••••'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {!loading && tab === 'payroll' && payroll && (
        <section className="page-content manager-content">
          {selectedPayrollEmployee ? (
            <div className="summary-detail">
              <button
                type="button"
                className="summary-back"
                onClick={() => { setSelectedPayrollEmployee(null); scrollToTop() }}
              >
                ‹ חזרה למשכורות
              </button>
              {(() => {
                const employee = payroll.employees.find((item) => item.employeeId === selectedPayrollEmployee)
                if (!employee) return null
                return (
                  <article className="payroll-card" key={employee.employeeId}>
                    <div className="payroll-card-head">
                      <strong>{employee.name}</strong>
                      <span className="payroll-pay">{ils.format(employee.pay)}</span>
                    </div>
                    <div className="payroll-card-rows">
                      <div><span>ימי עבודה</span><strong>{employee.daysWorked}</strong></div>
                      <div><span>סה״כ שעות</span><strong>{employee.payType === 'monthly' ? '—' : formatHours(employee.totalHours)}</strong></div>
                      <div>
                        <span>{employee.payType === 'monthly' ? 'שכר חודשי קבוע' : `תעריף שעתי · ${ils.format(employee.hourlyRate)}`}</span>
                        <strong>{employee.payType === 'monthly' ? ils.format(employee.monthlySalary) : `${employee.totalHours} שעות`}</strong>
                      </div>
                      <div><span>ימי חופשה</span><strong>{employee.vacationDays}</strong></div>
                      <div><span>ימי מחלה</span><strong>{employee.sickDays}</strong></div>
                      <div><span>ימי חג בתשלום</span><strong>{employee.closedPaidDays || 0}</strong></div>
                    </div>
                    <button
                      type="button"
                      className="payslip-open-button"
                      onClick={() => openPayslip(employee.employeeId, payroll.month)}
                      disabled={payslipLoading}
                    >
                      {payslipLoading ? 'טוען תלוש…' : 'תלוש שכר'}
                    </button>
                  </article>
                )
              })()}
            </div>
          ) : (
            <>
              <div className="manager-week-nav">
                <button type="button" onClick={() => setPayrollMonth((value) => shiftMonth(value, -1))} aria-label="חודש קודם">‹</button>
                <h2>{monthTitle(payroll.month)}</h2>
                <button type="button" onClick={() => setPayrollMonth((value) => shiftMonth(value, 1))} aria-label="חודש הבא">›</button>
              </div>

              <div className="export-row">
                <button type="button" className="payroll-share-button" onClick={() => downloadPayrollExcel(true)}>
                  שיתוף (Excel)
                </button>
              </div>

              <div className="payroll-list">
                {payroll.employees.map((employee) => (
                  <button
                    type="button"
                    className="summary-row"
                    key={employee.employeeId}
                    onClick={() => setSelectedPayrollEmployee(employee.employeeId)}
                  >
                    <span className="summary-row-main">
                      <strong>{employee.name}</strong>
                      <small>
                        {employee.daysWorked} ימי עבודה
                        {employee.payType === 'monthly' ? '' : ` · ${formatHours(employee.totalHours)} שעות`}
                      </small>
                    </span>
                    <span className="summary-row-side">
                      <span className="payroll-row-pay">{ils.format(employee.pay)}</span>
                      <span className="payroll-row-net">נטו {ils.format(employee.net ?? 0)}</span>
                    </span>
                    <span className="summary-row-chevron" aria-hidden="true">‹</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {payslip && (
        <div className="payslip-backdrop" role="dialog" aria-label="תלוש שכר">
          <div className="payslip-sheet" ref={payslipSheetRef}>
            <div className="payslip-topbar no-print">
              <span>תלוש שכר — {payslip.name}</span>
              <button type="button" className="payslip-topbar-close" onClick={() => { setPayslip(null); scrollToTop() }} aria-label="סגירת תלוש">
                ✕
              </button>
            </div>
            <div className="payslip-head">
              <strong>תלוש שכר</strong>
              <span>{monthTitle(payslip.month)}</span>
            </div>
            <div className="payslip-kindergarten">
              {payslip.employerDetails?.name || 'גן מקסים'}
            </div>
            <div className="payslip-rows">
              <div>
                <span>ת.ז. / ח.פ. של המעסיק</span>
                <strong>
                  {payslip.employerDetails?.idNumber || '— יש למלא בהגדרות מעסיק'}
                </strong>
              </div>
              <div>
                <span>כתובת המעסיק</span>
                <strong>
                  {payslip.employerDetails?.address || '— יש למלא בהגדרות מעסיק'}
                </strong>
              </div>
            </div>

            <h4 className="payslip-section-title">פרטי העובדת</h4>
            <div className="payslip-rows">
              <div><span>שם העובדת</span><strong>{payslip.name}</strong></div>
              <div><span>תעודת זהות</span><strong>{payslip.idNumber || '—'}</strong></div>
              <div><span>תאריך תחילת עבודה</span><strong>{payslip.startDate || '—'}</strong></div>
              <div><span>ותק</span><strong>{payslip.seniority || '—'}</strong></div>
              <div><span>היקף משרה</span><strong>{payslip.jobScope || '—'}</strong></div>
              <div><span>תקופת התשלום</span><strong>{monthTitle(payslip.month)}</strong></div>
            </div>

            <h4 className="payslip-section-title">תשלומים</h4>
            <div className="payslip-rows">
              <div><span>ימי עבודה בפועל</span><strong>{payslip.daysWorked}</strong></div>
              <div><span>סה״כ שעות עבודה</span><strong>{formatHours(payslip.totalHours)}</strong></div>
              {payslip.payType === 'hourly' ? (
                <div><span>תעריף שעתי</span><strong>{ils.format(payslip.hourlyRate)}</strong></div>
              ) : (
                <div><span>שכר חודשי קבוע</span><strong>{ils.format(payslip.monthlySalary)}</strong></div>
              )}
              <div>
                <span>שכר רגיל</span>
                <strong>
                  {payslip.payType === 'hourly'
                    ? `${payslip.totalHours} שעות × ${ils.format(payslip.hourlyRate)}`
                    : 'שכר חודשי קבוע'}
                </strong>
              </div>
              <div><span>ימי חג בתשלום</span><strong>{payslip.closedPaidDays || 0}</strong></div>
              {payslip.payType !== 'monthly' && (payslip.closedPay || 0) > 0 && (
                <div>
                  <span>תשלום ימי חג (שכר יומי ממוצע)</span>
                  <strong>{ils.format(payslip.closedPay)}</strong>
                </div>
              )}
              <div><span>סכום חייב במס הכנסה</span><strong>{ils.format(payslip.deductions.taxableForIncomeTax)}</strong></div>
              <div><span>סכום חייב בביטוח לאומי</span><strong>{ils.format(payslip.deductions.taxableForNationalInsurance)}</strong></div>
              <div><span>סכום חייב בפנסיה</span><strong>{ils.format(payslip.deductions.taxableForPension)}</strong></div>
            </div>
            <div className="payslip-gross">
              <span>שכר ברוטו</span>
              <strong>{ils.format(payslip.gross)}</strong>
            </div>

            <h4 className="payslip-section-title">ניכויים</h4>
            <div className="payslip-rows">
              <div>
                <span>מס הכנסה</span>
                <strong>−{ils.format(payslip.deductions.incomeTax)}</strong>
              </div>
              <div className="payslip-detail">
                <span>
                  חישוב: {ils.format(payslip.deductions.taxBeforeCredits)} לפי מדרגות
                  {' '}− נקודות זיכוי ({payslip.deductions.creditPoints} × {ils.format(242)} = {ils.format(payslip.deductions.creditPointsValue)})
                  {' '}− זיכוי פנסיה 35% ({ils.format(payslip.deductions.pensionCredit)})
                </span>
              </div>
              <div>
                <span>ביטוח לאומי (עובדת)</span>
                <strong>−{ils.format(payslip.deductions.nationalInsurance)}</strong>
              </div>
              <div>
                <span>מס בריאות</span>
                <strong>−{ils.format(payslip.deductions.healthInsurance)}</strong>
              </div>
              <div>
                <span>פנסיה — עובדת (6%){payslip.pensionFund ? ` · ${payslip.pensionFund}` : ''}</span>
                <strong>−{ils.format(payslip.deductions.pensionEmployee)}</strong>
              </div>
              {payslip.hishtalmut && (
                <div>
                  <span>קרן השתלמות — עובדת (2.5%)</span>
                  <strong>−{ils.format(payslip.deductions.hishtalmutEmployee)}</strong>
                </div>
              )}
            </div>
            <div className="payslip-total-row">
              <span>סה״כ ניכויים</span>
              <strong>−{ils.format(payslip.deductions.totalDeductions)}</strong>
            </div>

            <h4 className="payslip-section-title">תשלומי מעסיק (עלות מעסיק — לא ניכוי)</h4>
            <div className="payslip-rows">
              <div><span>פנסיה — מעסיק (6.5%)</span><strong>{ils.format(payslip.employer.pensionEmployer)}</strong></div>
              <div><span>פיצויים — מעסיק ({payslip.employer.severancePct}%)</span><strong>{ils.format(payslip.employer.severance)}</strong></div>
              <div><span>ביטוח לאומי — מעסיק</span><strong>{ils.format(payslip.employer.employerNationalInsurance)}</strong></div>
              {payslip.hishtalmut && (
                <div><span>קרן השתלמות — מעסיק (7.5%)</span><strong>{ils.format(payslip.employer.hishtalmutEmployer)}</strong></div>
              )}
            </div>
            <div className="payslip-total-row">
              <span>סה״כ עלות מעסיק</span>
              <strong>{ils.format(payslip.employer.totalCost)}</strong>
            </div>

            <h4 className="payslip-section-title">חופשה ומחלה</h4>
            <div className="payslip-rows">
              <div><span>ימי חופשה שנוצלו החודש</span><strong>{payslip.vacationDays}</strong></div>
              <div><span>יתרת חופשה</span><strong>{payslip.vacationBalance != null ? `${payslip.vacationBalance} ימים` : '—'}</strong></div>
              <div><span>ימי מחלה שנוצלו החודש</span><strong>{payslip.sickDays}</strong></div>
              <div><span>יתרת מחלה</span><strong>{payslip.sickBalance != null ? `${payslip.sickBalance} ימים` : '—'}</strong></div>
            </div>

            {payslip.ytd && (
              <>
                <h4 className="payslip-section-title">מצטבר מתחילת השנה</h4>
                <div className="payslip-rows">
                  <div><span>שכר ברוטו מצטבר</span><strong>{ils.format(payslip.ytd.gross)}</strong></div>
                  <div><span>מס הכנסה מצטבר</span><strong>{ils.format(payslip.ytd.incomeTax)}</strong></div>
                  <div><span>ביטוח לאומי מצטבר</span><strong>{ils.format(payslip.ytd.nationalInsurance)}</strong></div>
                  <div><span>מס בריאות מצטבר</span><strong>{ils.format(payslip.ytd.healthInsurance)}</strong></div>
                  <div><span>פנסיה מצטברת (עובדת)</span><strong>{ils.format(payslip.ytd.pensionEmployee)}</strong></div>
                  <div><span>שכר נטו מצטבר</span><strong>{ils.format(payslip.ytd.net)}</strong></div>
                </div>
                <p className="payslip-note">
                  המצטבר מחושב מחודשים שיש בהם דיווחי נוכחות באפליקציה
                  {payslip.ytd.months?.length ? ` (${payslip.ytd.months.join(', ')})` : ' — אין חודשים עם נתונים'}.
                </p>
              </>
            )}

            <div className="payslip-net">
              <span>שכר נטו לתשלום</span>
              <strong>{ils.format(payslip.deductions.net)}</strong>
            </div>
            <div className="payslip-rows">
              <div><span>אופן התשלום</span><strong>{payslip.employerDetails?.paymentMethod || 'העברה בנקאית'}</strong></div>
            </div>

            <p className="payslip-note">
              שכר מינימום (מ-1.4.2026): {ils.format(6443.85)} לחודש / {ils.format(35.4)} לשעה.
            </p>
            <p className="payslip-note payslip-disclaimer">
              חישוב חודשי משוער לפי שיעורי 2026 — יש לאמת מול רואה חשבון / תוכנת שכר
              לפני הפקת תלוש רשמי. מס הכנסה מחושב בפועל על בסיס שנתי/מצטבר.
            </p>
            <div className="payslip-actions no-print">
              <button type="button" className="payslip-close-button" onClick={() => { setPayslip(null); scrollToTop() }}>
                סגירה
              </button>
              <button type="button" className="payslip-print-button" onClick={printPayslip}>
                הדפסת תלוש
              </button>
              <button type="button" className="payslip-download-button" onClick={downloadPayslipHtml}>
                הורדת תלוש כקובץ HTML להדפסה
              </button>
            </div>
          </div>
        </div>
      )}

      {manualEntry && (
        <div className="confirm-modal-backdrop" role="dialog" aria-label={manualEntry.recordId ? 'עריכת דיווח' : 'הוספת דיווח'}>
          <div className="confirm-modal">
            <div className="confirm-modal-header">
              <h2>{manualEntry.recordId ? 'עריכת דיווח' : 'הוספת דיווח'} · {manualEntry.employeeName}</h2>
              <button type="button" className="confirm-modal-close" onClick={closeManualEntry} aria-label="סגירה">×</button>
            </div>
            <form className="calendar-editor" onSubmit={saveManualEntry}>
              <div className="calendar-editor-header">
                <span>{formatDateLong(manualEntry.date)}</span>
              </div>
              <div className="calendar-editor-row">
                <label>התחלה<input type="time" value={manualEntry.start} onChange={(event) => setManualEntry({ ...manualEntry, start: event.target.value })} required /></label>
                <label>סיום<input type="time" value={manualEntry.end} onChange={(event) => setManualEntry({ ...manualEntry, end: event.target.value })} required /></label>
              </div>
              <label>הערה<textarea value={manualEntry.note} placeholder="הערה (אופציונלי)" onChange={(event) => setManualEntry({ ...manualEntry, note: event.target.value })} /></label>
              {manualError && <div className="calendar-editor-error">{manualError}</div>}
              <div className="calendar-editor-actions">
                <button type="button" onClick={closeManualEntry}>ביטול</button>
                <button type="submit" disabled={manualSaving}>{manualSaving ? 'שומרת…' : 'שמירה'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className={`manager-toast ${toast.kind === 'error' ? 'error' : ''}`} role="status">
          {toast.text}
        </div>
      )}
    </main>
  )
}


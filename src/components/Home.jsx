import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'
import { ClockIcon, CalendarXIcon, ShiftsIcon } from './Icons'
import { useLang, absenceTypeLabel, displayNote, WEEKDAY_SHORT, fmtMonthYear, fmtFullDate, fmtShortDate } from '../i18n'

function isSaturdayKey(key) {
  const parts = String(key || '').split('-').map(Number)
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return false
  return new Date(parts[0], parts[1] - 1, parts[2]).getDay() === 6
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function dateKey(year, monthIndex, day) {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`
}

function formatDate(value, lang) {
  return fmtShortDate(value, lang)
}

function monthTitle(date, lang) {
  return fmtMonthYear(date, lang)
}

function dayTitle(key, lang) {
  const [year, month, day] = key.split('-').map(Number)
  return fmtFullDate(new Date(year, month - 1, day), lang)
}

function daysInclusive(from, to) {
  if (!from || !to) return []
  const start = new Date(`${from}T12:00:00`)
  const end = new Date(`${to}T12:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return []
  const result = []
  const cursor = new Date(start)
  while (cursor <= end) {
    result.push(`${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())}`)
    cursor.setDate(cursor.getDate() + 1)
  }
  return result
}

function minutesFromTime(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

function minutesFromTotal(value) {
  const match = String(value || '').match(/^(\d+):(\d{2})$/)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

function formatMinutes(minutes) {
  if (!Number.isFinite(minutes)) return '00:00'
  const safe = Math.max(0, Math.round(minutes))
  return `${pad(Math.floor(safe / 60))}:${pad(safe % 60)}`
}

function buildCalendar(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1).getDay()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDay; i += 1) {
    const day = new Date(year, monthIndex, -firstDay + i + 1)
    cells.push({ key: dateKey(day.getFullYear(), day.getMonth(), day.getDate()), day: day.getDate(), outside: true })
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ key: dateKey(year, monthIndex, day), day, outside: false })
  }
  const trailing = (7 - (cells.length % 7)) % 7
  for (let i = 1; i <= trailing; i += 1) {
    const day = new Date(year, monthIndex + 1, i)
    cells.push({ key: dateKey(day.getFullYear(), day.getMonth(), day.getDate()), day: day.getDate(), outside: true })
  }
  return cells
}

function getRecordsByDay(items) {
  const map = new Map()
  const add = (key, item) => {
    if (!key) return
    const current = map.get(key) || []
    current.push(item)
    map.set(key, current)
  }
  for (const item of items) {
    if (item.source === 'absence') {
      for (const key of daysInclusive(item.from, item.to || item.from)) add(key, item)
    } else if (item.date) {
      add(String(item.date), item)
    }
  }
  return map
}

function getStatusForDay(records) {
  if (!records?.length) return 'none'
  if (records.some(item => item.source === 'absence' && item.absenceType === 'מחלה')) return 'sick'
  if (records.some(item => item.source === 'absence' && item.absenceType === 'בתשלום על חשבון המערכת')) return 'systemPaid'
  if (records.some(item => item.source === 'absence')) return 'vacation'
  // רשומת נוכחות עם שעות — אחרת זה סימון נוכחות של עובדת גלובלית.
  if (records.some(item => item.source === 'attendance' && (item.start || item.end))) return 'attendance'
  return 'marked'
}

// רשומת סימון נוכחות (עובדת גלובלית): נוכחות בלי שעות.
function isMarkedRecord(item) {
  return item?.source === 'attendance' && !item.start && !item.end
}

function countAbsenceDays(items, type, year, monthIndex) {
  const wanted = new Set()
  for (const item of items) {
    if (item.source !== 'absence' || item.absenceType !== type) continue
    for (const key of daysInclusive(item.from, item.to || item.from)) {
      const [y, m] = key.split('-').map(Number)
      if (y === year && m === monthIndex + 1) wanted.add(key)
    }
  }
  return wanted.size
}

function emptyManual(date) {
  // ברירת מחדל לדיווח חדש: שעות הגן הרגילות, כדי שהתיבות לא ייראו ריקות.
  return { date, start: '07:30', end: '16:45', note: '' }
}

function emptyAbsence(date) {
  return { type: 'חופשה', from: date, to: date, note: '' }
}

export default function Home({
  session,
  status,
  statusLoading,
  loading,
  error,
  successMessage,
  onCloseSuccess,
  onCloseError,
  onStart,
  onEnd,
  onMarkWorked,
  onUnmarkWorked,
  onMenu,
  onShifts,
}) {
  const { lang, t } = useLang()
  const now = new Date()
  const [monthDate, setMonthDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1))
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [selectedDay, setSelectedDay] = useState(null)
  const [editor, setEditor] = useState(null)
  const [editorSaving, setEditorSaving] = useState(false)
  const [editorError, setEditorError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteSaving, setDeleteSaving] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  // ימים סגורים שהמנהל הגדיר (חגים, חופשות) — מתנהגים כמו שבת.
  const [closedDays, setClosedDays] = useState([])
  // מאיפה נפתח טופס העריכה: 'home' = מהכפתורים בעמוד הבית,
  // 'day' = מתוך גיליון היום. קובע לאן חוזרים בביטול/שמירה.
  const [editorReturn, setEditorReturn] = useState('day')
  // אישור שעות חודשי: מצב אישור לחודשים סגורים שיש בהם דיווחים.
  const [confirmations, setConfirmations] = useState([])
  const [confirmSaving, setConfirmSaving] = useState(false)
  const [confirmError, setConfirmError] = useState('')
  // פופאפ אישור חודשי: החודש שמוצג בפופאפ, או null כשהוא סגור.
  const [confirmModalMonth, setConfirmModalMonth] = useState(null)
  // סימון נוכחות של עובדת גלובלית (בלי שעות).
  const [markSaving, setMarkSaving] = useState(false)
  // עמוד ברשימת הימים של פופאפ האישור (7 ימים בעמוד).
  const [confirmPage, setConfirmPage] = useState(0)
  // משוב קצר אחרי שמירה/מחיקה — שמירה סוגרת את כל הפופאפים.
  const [savedToast, setSavedToast] = useState('')
  // סימון יום עבודה ידני מגיליון היום (עובדת גלובלית).
  const [markDaySaving, setMarkDaySaving] = useState(false)
  const [markDayError, setMarkDayError] = useState('')

  function showSavedToast(text) {
    setSavedToast(text)
    window.setTimeout(() => setSavedToast(''), 4000)
  }

  async function loadHistory() {
    if (!session?.session) return
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const result = await api('getHistory', { session: session.session, employeeId: session.employeeId })
      const next = Array.isArray(result.history) ? result.history : []
      setHistory(next)
      if (!next.length && history.length) setHistoryError(t('noRecordsFromServer'))
      await loadConfirmations()
    } catch (requestError) {
      setHistoryError(requestError.message === 'SESSION_EXPIRED' ? t('sessionExpired') : t('cannotLoadCalendar'))
    } finally {
      setHistoryLoading(false)
    }
  }

  // מצב אישור לחודשים סגורים (יש בהם דיווחים). נטען עם ההיסטוריה,
  // כדי שעריכת דיווח בחודש שאושר תעדכן מיד את הכרטיס ל"ממתין".
  async function loadConfirmations() {
    if (!session?.session) return
    try {
      const result = await api('getMyConfirmations', { session: session.session, employeeId: session.employeeId })
      setConfirmations(Array.isArray(result.confirmations) ? result.confirmations : [])
    } catch {
      // מצב האישור לא נטען — לא חוסם את המסך, הכרטיס פשוט לא יופיע.
      setConfirmations([])
    }
  }

  async function confirmDisplayedMonth(monthKey) {
    if (!monthKey || confirmSaving) return
    setConfirmSaving(true)
    setConfirmError('')
    try {
      await api('confirmMonth', { session: session.session, employeeId: session.employeeId, month: monthKey })
      await loadConfirmations()
    } catch (requestError) {
      setConfirmError(requestError.message === 'INVALID_MONTH' ? t('monthNotClosed') : t('cannotConfirmHours'))
    } finally {
      setConfirmSaving(false)
    }
  }

  useEffect(() => { loadHistory() }, [session?.session, session?.employeeId])
  useEffect(() => { if (successMessage) loadHistory() }, [successMessage])
  useEffect(() => { if (status?.start || status?.end || status?.marked) loadHistory() }, [status?.start, status?.end, status?.marked])

  // סימון / ביטול סימון נוכחות של היום (עובדת גלובלית בלבד).
  async function toggleMark() {
    if (markSaving) return
    setMarkSaving(true)
    try {
      if (status?.marked) await onUnmarkWorked?.()
      else await onMarkWorked?.()
      await loadHistory()
    } finally {
      setMarkSaving(false)
    }
  }

  // סימון יום עבודה ידני מגיליון היום (עובדת גלובלית, בלי שעות).
  // אחרי הסימון הגיליון נסגר, כמו אחרי שמירה.
  async function markWorkedOnDate() {
    if (!selectedDay || markDaySaving) return
    setMarkDaySaving(true)
    setMarkDayError('')
    try {
      await api('markWorkedOnDate', { session: session.session, date: selectedDay })
      await loadHistory()
      setSelectedDay(null)
      showSavedToast(t('reportSaved'))
    } catch (requestError) {
      setMarkDayError(
        requestError.message === 'ALREADY_STARTED'
          ? t('alreadyReportedDay')
          : requestError.message === 'NO_WORK_SATURDAY'
            ? t('noWorkSaturdaySave')
            : requestError.message === 'NO_WORK_CLOSED_DAY'
              ? t('closedDaySave')
              : requestError.message === 'MONTH_LOCKED'
                ? t('monthLockedError')
                : requestError.message === 'NOT_GLOBAL_EMPLOYEE'
                  ? t('globalNoHours')
                  : t('cannotMarkWork'),
      )
    } finally {
      setMarkDaySaving(false)
    }
  }

  async function loadClosedDays() {
    if (!session?.session) return
    try {
      const result = await api('getClosedDays', { session: session.session })
      setClosedDays(Array.isArray(result.closedDays) ? result.closedDays : [])
    } catch {
      setClosedDays([])
    }
  }

  useEffect(() => { loadClosedDays() }, [session?.session, session?.employeeId])

  const year = monthDate.getFullYear()
  const monthIndex = monthDate.getMonth()
  const todayKey = dateKey(now.getFullYear(), now.getMonth(), now.getDate())
  const recordsByDay = useMemo(() => getRecordsByDay(history), [history])
  // מפת תאריך ← סיבה, מורחבת מטווחים סגורים (יום בודד = טווח של יום אחד).
  const closedDaysMap = useMemo(() => {
    const map = new Map()
    for (const item of closedDays) {
      const from = String(item.from || item.date || '')
      const to = String(item.to || item.date || from)
      for (const key of daysInclusive(from, to)) map.set(key, item.reason || '')
    }
    return map
  }, [closedDays])
  const cells = useMemo(() => buildCalendar(year, monthIndex), [year, monthIndex])
  const monthAttendance = useMemo(() => {
    const keys = new Set()
    let totalMinutes = 0
    for (const item of history) {
      if (item.source !== 'attendance' || !item.date) continue
      if (String(item.date).slice(0, 7) !== `${year}-${pad(monthIndex + 1)}`) continue
      keys.add(item.date)
      const direct = minutesFromTime(item.start) != null && minutesFromTime(item.end) != null
        ? minutesFromTime(item.end) - minutesFromTime(item.start)
        : minutesFromTotal(item.total)
      if (Number.isFinite(direct) && direct >= 0) totalMinutes += direct
    }
    return { days: keys.size, totalMinutes }
  }, [history, year, monthIndex])
  const vacationDays = useMemo(() => countAbsenceDays(history, 'חופשה', year, monthIndex), [history, year, monthIndex])
  const sickDays = useMemo(() => countAbsenceDays(history, 'מחלה', year, monthIndex), [history, year, monthIndex])
  // ימים יום־אחר־יום לפופאפ האישור: תאריך, כניסה, יציאה וסך שעות.
  // אותה נוסחה כמו סיכום החודש והתלוש (יציאה פחות כניסה, או
  // הסך השמור) — כדי שהסכומים יתאימו.
  const modalDays = useMemo(() => {
    if (!confirmModalMonth) return []
    // שורה אחת לכל תאריך: דיווח ידני שנוסף על יום שכבר יש בו דיווח
    // יוצר רשומה שנייה לאותו תאריך, ולכן מאחדים לפי תאריך — כניסה
    // מוקדמת ביותר, יציאה מאוחרת ביותר, וסך דקות מצטבר. כך מספר
    // השורות ברשימה (כל העמודים יחד) תואם תמיד לספירת הימים בסיכום.
    const byDate = new Map()
    for (const item of history) {
      if (item.source !== 'attendance' || !item.date) continue
      if (String(item.date).slice(0, 7) !== confirmModalMonth) continue
      const direct = minutesFromTime(item.start) != null && minutesFromTime(item.end) != null
        ? minutesFromTime(item.end) - minutesFromTime(item.start)
        : minutesFromTotal(item.total)
      const minutes = Number.isFinite(direct) && direct >= 0 ? direct : null
      const marked = !item.start && !item.end
      const existing = byDate.get(item.date)
      if (!existing) {
        byDate.set(item.date, {
          date: item.date,
          start: item.start || '',
          end: item.end || '',
          minutes,
          marked,
        })
      } else {
        if (item.start && (!existing.start || item.start < existing.start)) existing.start = item.start
        if (item.end && (!existing.end || item.end > existing.end)) existing.end = item.end
        if (minutes != null) existing.minutes = (existing.minutes ?? 0) + minutes
        existing.marked = existing.marked && marked
      }
    }
    const days = [...byDate.values()]
    days.sort((a, b) => String(a.date).localeCompare(String(b.date)))
    return days
  }, [history, confirmModalMonth])
  // סיכום החודש של פופאפ האישור — מחושב לחודש של הפופאפ עצמו
  // (ולא לחודש המוצג בלוח), מאותו מקור בדיוק כמו רשימת הימים
  // (modalDays) וההיעדרויות — כדי שהסיכום למעלה, שורת הסה״כ
  // למטה וספירת השורות ברשימה יציגו את אותם מספרים.
  const modalSummary = useMemo(() => {
    if (!confirmModalMonth) return null
    const [modalYear, modalMonth] = confirmModalMonth.split('-').map(Number)
    let totalMinutes = 0
    for (const day of modalDays) {
      if (day.minutes != null) totalMinutes += day.minutes
    }
    return {
      // modalDays כבר מאוחד לפי תאריך — מספר השורות = מספר ימי העבודה.
      days: modalDays.length,
      totalMinutes,
      vacationDays: countAbsenceDays(history, 'חופשה', modalYear, modalMonth - 1),
      sickDays: countAbsenceDays(history, 'מחלה', modalYear, modalMonth - 1),
      systemPaidDays: countAbsenceDays(history, 'בתשלום על חשבון המערכת', modalYear, modalMonth - 1),
    }
  }, [history, confirmModalMonth, modalDays])
  const selectedRecords = selectedDay ? recordsByDay.get(selectedDay) || [] : []
  const working = Boolean(status?.start && !status?.end)
  // עובדת גלובלית (שכר חודשי קבוע) לא מזינה שעות — רק מסמנת נוכחות.
  const isGlobal = status?.payType === 'monthly'
  const markedToday = Boolean(status?.marked)
  const todayIsSaturday = now.getDay() === 6
  const selectedIsSaturday = selectedDay ? isSaturdayKey(selectedDay) : false
  // החודש הסגור האחרון שממתין לאישור (הרשימה ממוינת מהחדש לישן).
  const latestPending = confirmations.find((item) => item.status === 'pending')
  const todayIsClosed = closedDaysMap.has(todayKey)
  const selectedIsClosed = selectedDay ? closedDaysMap.has(selectedDay) : false
  // החודש של היום הנבחר אושר וננעל — העובדת לא יכולה לערוך בו דיווחים.
  const selectedLocked = selectedDay
    ? confirmations.some((item) => item.month === selectedDay.slice(0, 7) && item.status === 'confirmed')
    : false

  function moveMonth(offset) {
    setMonthDate(current => new Date(current.getFullYear(), current.getMonth() + offset, 1))
    setSelectedDay(null)
    setEditor(null)
    setEditorReturn('day')
  }

  function openConfirmModal(monthKey) {
    setConfirmPage(0)
    setConfirmError('')
    setConfirmModalMonth(monthKey)
  }

  function closeConfirmModal() {
    setConfirmModalMonth(null)
  }

  function openDay(key) {
    setSelectedDay(key)
    setEditor(null)
    setEditorError('')
    setEditorReturn('day')
  }

  function openNewManual() {
    setEditor({ mode: 'manual', source: 'new', data: emptyManual(selectedDay) })
    setEditorError('')
    setEditorReturn('day')
  }

  function openNewAbsence() {
    setEditor({ mode: 'absence', source: 'new', data: emptyAbsence(selectedDay) })
    setEditorError('')
    setEditorReturn('day')
  }

  function openNewManualToday() {
    setSelectedDay(todayKey)
    setEditor({ mode: 'manual', source: 'new', data: emptyManual(todayKey) })
    setEditorError('')
    setEditorReturn('home')
  }

  function openNewAbsenceToday() {
    setSelectedDay(todayKey)
    setEditor({ mode: 'absence', source: 'new', data: emptyAbsence(todayKey) })
    setEditorError('')
    setEditorReturn('home')
  }

  function openEdit(item) {
    if (item.source === 'absence') {
      setEditor({ mode: 'absence', source: 'edit', recordId: item.id, data: { type: item.absenceType || 'חופשה', from: item.from || selectedDay, to: item.to || selectedDay, note: item.note || '' } })
    } else {
      setEditor({ mode: 'manual', source: 'edit', recordId: item.id, data: { date: item.date || selectedDay, start: item.start || '', end: item.end || '', note: item.note || '' } })
    }
    setEditorError('')
    setEditorReturn('day')
  }

  // סגירת טופס העריכה: אם הטופס נפתח מהכפתורים בעמוד הבית, חוזרים
  // ישר לבית (סוגרים גם את גיליון היום שנפתח מתחת לטופס). אם נפתח
  // מתוך גיליון היום, חוזרים לגיליון היום.
  function closeEditor() {
    setEditor(null)
    setEditorError('')
    if (editorReturn === 'home') {
      setSelectedDay(null)
    }
  }

  function closeDaySheet() {
    setSelectedDay(null)
    setEditor(null)
    setEditorError('')
  }


  function requestDelete(item) {
    setDeleteTarget(item)
    setDeleteError('')
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteSaving) return
    setDeleteSaving(true)
    setDeleteError('')
    try {
      await api('deleteHistory', {
        session: session.session,
        employeeId: session.employeeId,
        recordId: deleteTarget.id,
        source: deleteTarget.source,
      })
      setDeleteTarget(null)
      setSelectedDay(null)
      setEditor(null)
      await loadHistory()
      showSavedToast(t('reportDeleted'))
    } catch (requestError) {
      setDeleteError(requestError.message === 'HISTORY_RECORD_NOT_FOUND'
        ? t('reportNotFound')
        : requestError.message === 'MONTH_LOCKED'
          ? t('monthLockedError')
          : t('cannotDeleteReport'))
    } finally {
      setDeleteSaving(false)
    }
  }

  function updateEditor(patch) {
    setEditor(current => ({ ...current, data: { ...current.data, ...patch } }))
  }

  async function saveEditor(event) {
    event.preventDefault()
    if (!editor || editorSaving) return
    setEditorSaving(true)
    setEditorError('')
    try {
      if (editor.mode === 'manual') {
        if (!editor.data.date || !editor.data.start || !editor.data.end) throw new Error(t('fillDateStartEnd'))
        if (editor.source === 'edit') {
          await api('updateHistory', { session: session.session, employeeId: session.employeeId, recordId: editor.recordId, source: 'attendance', ...editor.data })
        } else {
          await api('saveManual', { session: session.session, employeeId: session.employeeId, ...editor.data })
        }
      } else {
        if (!editor.data.from || !editor.data.to || !editor.data.type) throw new Error(t('fillAbsenceDetails'))
        if (editor.data.to < editor.data.from) throw new Error(t('endAfterStart'))
        if (editor.source === 'edit') {
          await api('updateHistory', { session: session.session, employeeId: session.employeeId, recordId: editor.recordId, source: 'absence', ...editor.data })
        } else {
          await api('saveAbsence', { session: session.session, employeeId: session.employeeId, ...editor.data })
        }
      }
      // שמירה סוגרת את כל הפופאפים וחוזרת למסך שמתחת —
      // מיקום הגלילה נשמר, לא קופצים לראש.
      setEditor(null)
      setSelectedDay(null)
      await loadHistory()
      showSavedToast(t('reportSaved'))
    } catch (requestError) {
      setEditorError(
        requestError.message === 'NO_WORK_SATURDAY'
          ? t('noWorkSaturdaySave')
          : requestError.message === 'NO_WORK_CLOSED_DAY'
            ? t('closedDaySave')
            : requestError.message === 'NOT_GLOBAL_EMPLOYEE'
              ? t('globalNoHours')
              : requestError.message === 'MONTH_LOCKED'
                ? t('monthLockedError')
                : requestError.message || t('cannotSaveReport'),
      )
    } finally {
      setEditorSaving(false)
    }
  }

  return (
    <main className="screen app-screen home-calendar-screen">
      <BrandHeader onMenu={onMenu} hideBack />

      <section className="home-calendar-content">
        <div className="home-calendar-greeting">
          <h1>{t('helloName', { name: session?.name || '' })}</h1>
          <p>{t('attendanceInOnePlace')}</p>
        </div>

        <section className={`work-card ${working ? 'is-working' : ''}`}>
          {isGlobal ? (
            markedToday ? (
              <div className="active-work-row">
                <div className="active-work-info marked-today-info">
                  <span>{t('markedToday')}</span>
                </div>
                <button
                  type="button"
                  className="unmark-button"
                  onClick={toggleMark}
                  disabled={loading || statusLoading || markSaving}
                >
                  {markSaving ? t('unmarking') : t('unmarkWorked')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="start-work-button"
                onClick={toggleMark}
                disabled={loading || statusLoading || markSaving || todayIsSaturday || todayIsClosed}
              >
                <span className="play-icon" aria-hidden="true">✓</span>
                {markSaving ? t('marking') : t('markWorkedButton')}
              </button>
            )
          ) : !working ? (
            <button
              type="button"
              className="start-work-button"
              onClick={onStart}
              disabled={loading || statusLoading || todayIsSaturday || todayIsClosed}
            >
              <span className="play-icon" aria-hidden="true">▶</span>
              {loading ? t('starting') : t('startWork')}
            </button>
          ) : (
            <div className="active-work-row">
              <div className="active-work-info">
                <span>{t('startedWork')}</span>
                <strong>{status.start}</strong>
              </div>
              <button
                type="button"
                className="stop-work-button"
                onClick={onEnd}
                disabled={loading}
              >
                <span className="stop-square" aria-hidden="true" />
                {loading ? t('ending') : t('endWork')}
              </button>
            </div>
          )}
        </section>

        {todayIsSaturday && (
          <div className="saturday-note">{isGlobal ? t('saturdayClosedNoteGlobal') : t('saturdayClosedNote')}</div>
        )}

        {todayIsClosed && !todayIsSaturday && (
          <div className="saturday-note">{isGlobal ? t('closedDayNoteGlobal') : t('closedDayNote')}{closedDaysMap.get(todayKey) ? ` — ${closedDaysMap.get(todayKey)}` : ''}</div>
        )}

        <div className="home-quick-actions">
          <button type="button" className="home-quick-button" onClick={onShifts}>
            <ShiftsIcon /> {t('myShifts')}
          </button>
          {!isGlobal && (
            <button type="button" className="home-quick-button" onClick={openNewManualToday}>
              <ClockIcon /> {t('enterHours')}
            </button>
          )}
          <button type="button" className="home-quick-button" onClick={openNewAbsenceToday}>
            <CalendarXIcon /> {t('enterAbsence')}
          </button>
        </div>

        {latestPending && (
          <button
            type="button"
            className="confirm-banner"
            onClick={() => openConfirmModal(latestPending.month)}
          >
            <span>✓ {isGlobal
              ? t('confirmDaysBanner', { month: fmtMonthYear(new Date(Number(latestPending.month.slice(0, 4)), Number(latestPending.month.slice(5, 7)) - 1, 1), lang) })
              : t('confirmMonthBanner', { month: fmtMonthYear(new Date(Number(latestPending.month.slice(0, 4)), Number(latestPending.month.slice(5, 7)) - 1, 1), lang) })}</span>
            <strong>{t('viewAndConfirm')} ›</strong>
          </button>
        )}

        {successMessage && (
          <button type="button" className="home-success-message" onClick={onCloseSuccess}>
            {successMessage}
          </button>
        )}

        {savedToast && (
          <button type="button" className="home-success-message" onClick={() => setSavedToast('')}>
            {savedToast}
          </button>
        )}

        <section className="home-month-section" aria-label={t('summaryOf', { month: fmtMonthYear(monthDate, lang) })}>
          <div className="calendar-month-header">
            <button type="button" className="calendar-arrow" onClick={() => moveMonth(-1)} aria-label={t('prevMonth')}>‹</button>
            <h2>{monthTitle(monthDate, lang)}</h2>
            <button type="button" className="calendar-arrow" onClick={() => moveMonth(1)} aria-label={t('nextMonth')}>›</button>
          </div>
          <div className="monthly-summary-grid">
            <div className="monthly-summary-stat">
              <strong>{monthAttendance.days}</strong>
              <small>{t('workDays')}</small>
            </div>
            <div className="monthly-summary-stat">
              <strong>{isGlobal ? '—' : formatMinutes(monthAttendance.totalMinutes)}</strong>
              <small>{t('workHours')}</small>
            </div>
            <div className="monthly-summary-stat">
              <strong>{vacationDays}</strong>
              <small>{t('vacationDays')}</small>
            </div>
            <div className="monthly-summary-stat">
              <strong>{sickDays}</strong>
              <small>{t('sickDays')}</small>
            </div>
          </div>

          <div className="calendar-weekdays">
            {WEEKDAY_SHORT[lang].map(day => <div key={day}>{day}</div>)}
          </div>

          <div className="calendar-grid">
            {cells.map(cell => {
              const records = recordsByDay.get(cell.key) || []
              const kind = getStatusForDay(records)
              const isToday = cell.key === todayKey
              const isSelected = cell.key === selectedDay
              const isSaturday = isSaturdayKey(cell.key)
              const isClosed = closedDaysMap.has(cell.key)
              return (
                <button
                  key={cell.key}
                  type="button"
                  className={`calendar-day ${cell.outside ? 'outside' : ''} ${kind} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isSaturday ? 'saturday' : ''} ${isClosed ? 'closed' : ''}`}
                  onClick={() => openDay(cell.key)}
                >
                  <span className="calendar-day-number">{cell.day}</span>
                  {isSaturday && !cell.outside && <span className="calendar-day-saturday">{t('legendSaturday')}</span>}
                  {isClosed && !isSaturday && !cell.outside && (
                    <span
                      className="calendar-day-closed"
                      title={closedDaysMap.get(cell.key) || t('closed')}
                    >
                      {closedDaysMap.get(cell.key) || t('closed')}
                    </span>
                  )}
                  {!isSaturday && !isClosed && kind === 'attendance' && <span className="calendar-day-dot attendance" />}
                  {!isSaturday && !isClosed && kind === 'marked' && <span className="calendar-day-symbol marked">✓</span>}
                  {!isSaturday && !isClosed && kind === 'none' && !cell.outside && <span className="calendar-day-dot none" />}
                  {!isSaturday && !isClosed && kind === 'vacation' && <span className="calendar-day-symbol vacation">☂</span>}
                  {!isSaturday && !isClosed && kind === 'sick' && <span className="calendar-day-symbol sick">✚</span>}
                  {!isSaturday && !isClosed && kind === 'systemPaid' && <span className="calendar-day-symbol system-paid">₪</span>}
                </button>
              )
            })}
          </div>

          <div className="calendar-legend">
            {isGlobal ? (
              <span><i className="legend-symbol marked">✓</i> {t('legendMarked')}</span>
            ) : (
              <span><i className="legend-dot attendance" /> {t('legendAttendance')}</span>
            )}
            <span><i className="legend-symbol vacation">☂</i> {t('legendVacation')}</span>
            <span><i className="legend-symbol sick">✚</i> {t('legendSick')}</span>
            <span><i className="legend-symbol system-paid">₪</i> {t('legendSystemPaid')}</span>
            <span><i className="legend-dot none" /> {t('legendNoReport')}</span>
            <span><i className="legend-swatch saturday" /> {t('legendSaturday')}</span>
            <span><i className="legend-swatch closed" /> {t('legendClosedDay')}</span>
          </div>
          {historyLoading && <div className="calendar-loading">{t('loadingHistory')}</div>}
          {!historyLoading && historyError && <div className="calendar-loading">{historyError}</div>}
        </section>
      </section>

      {error && (
        <div className="app-message-backdrop">
          <section className="app-message-modal error-modal" onClick={event => event.stopPropagation()}>
            <div className="app-message-icon">!</div>
            <h2>{error === t('alreadyStarted') ? t('alreadyStartedTitle') : t('cannotStartWorkTitle')}</h2>
            <p>{error}</p>
            {error === t('alreadyStarted') && status?.start && (
              <p className="app-message-extra">{t('yourStartTimeToday')} <strong>{status.start}</strong></p>
            )}
            <button type="button" onClick={onCloseError}>{t('gotIt')}</button>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="calendar-delete-backdrop" onClick={() => !deleteSaving && setDeleteTarget(null)}>
          <section className="calendar-delete-modal" onClick={event => event.stopPropagation()}>
            <div className="app-message-icon">!</div>
            <h2>{t('deleteReportTitle')}</h2>
            <p>{deleteTarget.source === 'absence' ? absenceTypeLabel(deleteTarget.absenceType, t) : t('workHours')}</p>
            <p className="calendar-delete-warning">{t('deleteWarning')}</p>
            {deleteError && <div className="calendar-editor-error">{deleteError}</div>}
            <div className="calendar-delete-actions">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleteSaving}>{t('cancel')}</button>
              <button type="button" className="danger" onClick={confirmDelete} disabled={deleteSaving}>{deleteSaving ? t('deleting') : t('confirmDelete')}</button>
            </div>
          </section>
        </div>
      )}

      {selectedDay && (
        <div className="calendar-day-backdrop" onClick={closeDaySheet}>
          <section className="calendar-day-modal" onClick={event => event.stopPropagation()}>
            <div className="calendar-modal-handle" />
            <button type="button" className="calendar-day-close" onClick={closeDaySheet}>×</button>
            {!editor && <h2>{dayTitle(selectedDay, lang)}</h2>}

            {!editor && (
              <>
                {selectedRecords.length === 0 ? (
                  <div className="calendar-empty-day"><span>○</span><strong>{t('noReportToday')}</strong></div>
                ) : selectedRecords.map((item, index) => (
                  <article className={`calendar-detail-card ${item.source === 'absence' ? 'absence-detail' : 'attendance-detail'}`} key={`${item.id || item.source}-${index}`}>
                    {item.source === 'absence' ? (
                      <>
                        <div className="detail-title"><span>{item.absenceType === 'מחלה' ? '✚' : item.absenceType === 'בתשלום על חשבון המערכת' ? '₪' : '☂'}</span><strong>{absenceTypeLabel(item.absenceType, t)}</strong></div>
                        <div className="detail-row"><span>{t('period')}</span><strong>{formatDate(item.from, lang)}{item.to && item.to !== item.from ? ` – ${formatDate(item.to, lang)}` : ''}</strong></div>
                        {item.note && <div className="detail-note">{displayNote(item.note, t)}</div>}
                      </>
                    ) : (
                      <>
                        {isMarkedRecord(item) ? (
                          <div className="detail-title"><span aria-hidden="true">✓</span><strong>{t('markedWorkLabel')}</strong></div>
                        ) : (
                          <>
                            <div className="detail-title"><ClockIcon className="detail-clock" /><strong>{t('workHours')}</strong></div>
                            <div className="detail-row"><span>{t('startTime')}</span><strong>{item.start || '—'}</strong></div>
                            <div className="detail-row"><span>{t('endTime')}</span><strong>{item.end || '—'}</strong></div>
                            <div className="detail-row"><span>{t('total')}</span><strong>{item.total || '—'}</strong></div>
                          </>
                        )}
                        {item.note && <div className="detail-note">{displayNote(item.note, t)}</div>}
                      </>
                    )}
                    {!selectedLocked && (
                      <div className="calendar-detail-actions">
                        {!(isGlobal && item.source === 'attendance') && !isMarkedRecord(item) && (
                          <button type="button" className="calendar-edit-button" onClick={() => openEdit(item)}>{t('edit')}</button>
                        )}
                        <button type="button" className="calendar-delete-button" onClick={() => requestDelete(item)}>{t('delete')}</button>
                      </div>
                    )}
                  </article>
                ))}

                {selectedLocked ? (
                  <div className="month-locked-note">🔒 {t('monthLockedNote')}</div>
                ) : (
                  <>
                    <div className="calendar-add-title">{t('addReportToday')}</div>
                    {selectedIsSaturday && (
                      <div className="saturday-note">{t('saturdayDayNote')}</div>
                    )}
                    {selectedIsClosed && !selectedIsSaturday && (
                      <div className="saturday-note">
                        {t('closedDayDayNote')}
                        {closedDaysMap.get(selectedDay) ? (
                          <> — <strong>{closedDaysMap.get(selectedDay)}</strong></>
                        ) : ''}
                      </div>
                    )}
                    <div className="calendar-add-actions">
                      {!isGlobal && (
                        <button type="button" className="calendar-add-button hours" onClick={openNewManual} disabled={selectedIsSaturday || selectedIsClosed}>{t('addHours')}</button>
                      )}
                      {isGlobal && selectedRecords.length === 0 && (
                        <button
                          type="button"
                          className="calendar-add-button mark"
                          onClick={markWorkedOnDate}
                          disabled={selectedIsSaturday || selectedIsClosed || selectedDay > todayKey || markDaySaving}
                        >
                          {markDaySaving ? t('markingWorkDay') : `✓ ${t('markWorkDay')}`}
                        </button>
                      )}
                      <button type="button" className="calendar-add-button absence" onClick={openNewAbsence}>{t('addAbsence')}</button>
                    </div>
                    {markDayError && <div className="calendar-editor-error">{markDayError}</div>}
                  </>
                )}
              </>
            )}

            {editor && (
              <form className="calendar-editor" onSubmit={saveEditor}>
                <div className="calendar-editor-header">
                  <h3>{editor.source === 'edit' ? t('editReport') : t('addReport')}</h3>
                  {(editor.data.date || editor.data.from) && <span>{dayTitle(editor.data.date || editor.data.from, lang)}</span>}
                </div>
                {editor.mode === 'manual' ? (
                  <>
                    <label>{t('date')}<input type="date" value={editor.data.date} onChange={e => updateEditor({ date: e.target.value })} required /></label>
                    <div className="calendar-editor-row">
                      <label>{t('start')}<input type="time" value={editor.data.start} onChange={e => updateEditor({ start: e.target.value })} required /></label>
                      <label>{t('end')}<input type="time" value={editor.data.end} onChange={e => updateEditor({ end: e.target.value })} required /></label>
                    </div>
                    <label>{t('note')}<textarea value={editor.data.note} placeholder={t('notePlaceholder')} onChange={e => updateEditor({ note: e.target.value })} /></label>
                    {isSaturdayKey(editor.data.date) && (
                      <div className="calendar-editor-error">{t('noWorkSaturdayDate')}</div>
                    )}
                    {closedDaysMap.has(editor.data.date) && (
                      <div className="calendar-editor-error">{t('closedDayDate')}</div>
                    )}
                  </>
                ) : (
                  <>
                    <label>{t('absenceTypeLabel')}<select value={editor.data.type} onChange={e => updateEditor({ type: e.target.value })}><option value="חופשה">{t('vacation')}</option><option value="מחלה">{t('sick')}</option><option value="בתשלום על חשבון המערכת">{t('systemPaid')}</option></select></label>
                    <div className="calendar-editor-row">
                      <label>{t('fromDate')}<input type="date" value={editor.data.from} onChange={e => updateEditor({ from: e.target.value, to: editor.data.to < e.target.value ? e.target.value : editor.data.to })} required /></label>
                      <label>{t('toDate')}<input type="date" min={editor.data.from} value={editor.data.to} onChange={e => updateEditor({ to: e.target.value })} required /></label>
                    </div>
                    <label>{t('note')}<textarea value={editor.data.note} placeholder={t('notePlaceholder')} onChange={e => updateEditor({ note: e.target.value })} /></label>
                  </>
                )}
                {editorError && <div className="calendar-editor-error">{editorError}</div>}
                <div className="calendar-editor-actions"><button type="button" onClick={closeEditor}>{t('cancel')}</button><button type="submit" disabled={editorSaving || (editor.mode === 'manual' && (isSaturdayKey(editor.data.date) || closedDaysMap.has(editor.data.date)))}>{editorSaving ? t('saving') : t('save')}</button></div>
              </form>
            )}
          </section>
        </div>
      )}

      {confirmModalMonth && (() => {
        const modalConfirmation = confirmations.find((item) => item.month === confirmModalMonth)
        if (!modalConfirmation || !modalSummary) return null
        const modalDate = new Date(
          Number(confirmModalMonth.slice(0, 4)),
          Number(confirmModalMonth.slice(5, 7)) - 1,
          1,
        )
        // רשימת הימים בעמודים של 7 — הסיכום והאישור נשארים קבועים.
        const pageSize = 7
        const pageCount = Math.max(1, Math.ceil(modalDays.length / pageSize))
        const page = Math.min(confirmPage, pageCount - 1)
        const pageDays = modalDays.slice(page * pageSize, page * pageSize + pageSize)
        const modalConfirmed = modalConfirmation.status === 'confirmed'
        return (
          <div
            className="confirm-modal-backdrop"
            role="presentation"
            onClick={() => !confirmSaving && closeConfirmModal()}
          >
            <div
              className="confirm-modal"
              role="dialog"
              aria-modal="true"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="confirm-modal-header">
                <h2>{isGlobal ? t('confirmDaysTitle') : t('confirmMonthTitle')} · {fmtMonthYear(modalDate, lang)}</h2>
                <button
                  type="button"
                  className="confirm-modal-close"
                  onClick={closeConfirmModal}
                  aria-label={t('close')}
                >
                  ×
                </button>
              </div>
              <div className="confirm-stats">
                <div className="confirm-stat confirm-stat-work">
                  <span className="confirm-stat-icon" aria-hidden="true">✓</span>
                  <strong>{modalSummary.days}</strong><small>{t('workDays')}</small>
                </div>
                {!isGlobal && (
                  <div className="confirm-stat confirm-stat-hours">
                    <span className="confirm-stat-icon" aria-hidden="true">●</span>
                    <strong>{formatMinutes(modalSummary.totalMinutes)}</strong><small>{t('workHours')}</small>
                  </div>
                )}
                <div className="confirm-stat confirm-stat-vacation">
                  <span className="confirm-stat-icon" aria-hidden="true">☂</span>
                  <strong>{modalSummary.vacationDays}</strong><small>{t('vacationDays')}</small>
                </div>
                <div className="confirm-stat confirm-stat-sick">
                  <span className="confirm-stat-icon" aria-hidden="true">✚</span>
                  <strong>{modalSummary.sickDays}</strong><small>{t('sickDays')}</small>
                </div>
                {modalSummary.systemPaidDays > 0 && (
                  <div className="confirm-stat confirm-stat-system">
                    <span className="confirm-stat-icon" aria-hidden="true">₪</span>
                    <strong>{modalSummary.systemPaidDays}</strong><small>{t('systemPaidShort')}</small>
                  </div>
                )}
              </div>
              {modalDays.length > 0 && (
                <div className="confirm-day-list">
                  {pageDays.map((day) => (
                    <div className="confirm-day-row" key={day.date}>
                      <span className="confirm-day-date">{fmtShortDate(day.date, lang)}</span>
                      {isGlobal || day.marked ? (
                        <span className="confirm-day-marked">{t('markedWorkLabel')}</span>
                      ) : (
                        <span className="confirm-day-times" dir="ltr">{day.start || '—'}–{day.end || '…'}</span>
                      )}
                      {!isGlobal && (
                        <strong className="confirm-day-total">
                          {day.minutes != null ? `${formatMinutes(day.minutes)} ${t('hours')}` : '—'}
                        </strong>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="confirm-modal-footer">
                {pageCount > 1 && (
                  <div className="confirm-pagination">
                    <button type="button" onClick={() => setConfirmPage((value) => Math.max(0, value - 1))} disabled={page === 0} aria-label={t('prevPage')}>‹</button>
                    <span>{t('confirmPageOf', { page: page + 1, total: pageCount })}</span>
                    <button type="button" onClick={() => setConfirmPage((value) => Math.min(pageCount - 1, value + 1))} disabled={page === pageCount - 1} aria-label={t('nextPage')}>›</button>
                  </div>
                )}
                <div className="confirm-day-total-row">
                  <span>{t('total')}</span>
                  <strong>
                    <span>{modalSummary.days} {t('workDays')}</span>
                    {!isGlobal && <span>{formatMinutes(modalSummary.totalMinutes)} {t('hours')}</span>}
                    <span>{modalSummary.vacationDays} {t('vacationDays')}</span>
                    <span>{modalSummary.sickDays} {t('sickDays')}</span>
                    {modalSummary.systemPaidDays > 0 && <span>{modalSummary.systemPaidDays} {t('systemPaidShort')}</span>}
                  </strong>
                </div>
                {modalConfirmed ? (
                  <>
                    <div className="confirm-done">
                      <strong>{isGlobal ? t('daysConfirmedTitle') : t('hoursConfirmedTitle')}</strong>
                      <span>{t('confirmedOn', { date: fmtShortDate(String(modalConfirmation.confirmedAt || '').slice(0, 10), lang) })}</span>
                    </div>
                    <button
                      type="button"
                      className="confirm-modal-close-button"
                      onClick={closeConfirmModal}
                    >
                      {t('close')}
                    </button>
                  </>
                ) : (
                  <>
                    <p>{isGlobal ? t('confirmDaysReview') : t('confirmMonthReview')}</p>
                    {confirmError && <div className="calendar-editor-error">{confirmError}</div>}
                    <button
                      type="button"
                      className="confirm-button"
                      onClick={() => confirmDisplayedMonth(confirmModalMonth)}
                      disabled={confirmSaving}
                    >
                      {confirmSaving ? t('confirmingHours') : (isGlobal ? t('confirmDaysButton') : t('confirmHoursButton'))}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })()}
    </main>
  )
}

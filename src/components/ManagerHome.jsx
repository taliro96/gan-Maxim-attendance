import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'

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

function formatHours(totalHours) {
  const hours = Math.floor(totalHours)
  const minutes = Math.round((totalHours - hours) * 60)
  return `${pad(hours)}:${pad(minutes)}`
}

export default function ManagerHome({ session, onLogout }) {
  const [tab, setTab] = useState('shifts')
  const [roster, setRoster] = useState([])
  const [shifts, setShifts] = useState([])
  const [weekOffset, setWeekOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savedNote, setSavedNote] = useState('')
  const [overview, setOverview] = useState(null)
  const [overviewDate, setOverviewDate] = useState('')
  const [overviewSaturday, setOverviewSaturday] = useState(false)
  const [payroll, setPayroll] = useState(null)
  const [payrollMonth, setPayrollMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
  })

  const weekSunday = useMemo(() => addDays(sundayOf(new Date()), weekOffset * 7), [weekOffset])
  const weekDays = useMemo(() => [0, 1, 2, 3, 4].map((day) => addDays(weekSunday, day)), [weekSunday])

  async function loadBoard() {
    setLoading(true)
    setError('')
    try {
      const [rosterResult, shiftsResult] = await Promise.all([
        api('getRoster', { session: session.session }),
        api('getShifts', {
          session: session.session,
          from: dateKey(weekDays[0]),
          to: dateKey(weekDays[4]),
        }),
      ])
      setRoster(rosterResult.employees || [])
      setShifts(shiftsResult.shifts || [])
    } catch {
      setError('לא ניתן לטעון את נתוני המשמרות')
    } finally {
      setLoading(false)
    }
  }

  async function loadToday() {
    setLoading(true)
    setError('')
    try {
      const result = await api('getTodayOverview', { session: session.session })
      setOverview(result.overview || [])
      setOverviewDate(result.date || '')
      setOverviewSaturday(Boolean(result.isSaturday))
    } catch {
      setError('לא ניתן לטעון את נוכחות היום')
    } finally {
      setLoading(false)
    }
  }

  async function loadPayroll(month) {
    setLoading(true)
    setError('')
    try {
      const result = await api('getPayroll', { session: session.session, month })
      setPayroll(result)
    } catch {
      setError('לא ניתן לטעון את נתוני המשכורות')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'shifts') loadBoard()
    if (tab === 'today') loadToday()
    if (tab === 'payroll') loadPayroll(payrollMonth)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, weekOffset, payrollMonth])

  function shiftFor(employeeId, key) {
    return shifts.find((item) => item.employeeId === employeeId && item.date === key)
  }

  async function cycleShift(employeeId, key) {
    const current = shiftFor(employeeId, key)
    const currentIndex = KIND_ORDER.indexOf(current ? current.kind : null)
    const nextKind = KIND_ORDER[(currentIndex + 1) % KIND_ORDER.length]
    setSavedNote('')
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
      setSavedNote('נשמר ✓')
      setTimeout(() => setSavedNote(''), 1500)
    } catch {
      setError('לא ניתן לשמור את המשמרת')
    }
  }

  const weekTitle = `${formatDay(weekDays[0])}–${formatDay(weekDays[4])} ${new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(weekDays[0])}`

  return (
    <main className="screen app-screen manager-screen">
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

      {savedNote && <div className="manager-saved">{savedNote}</div>}
      {error && <div className="manager-error">{error}</div>}
      {loading && <div className="history-state">טוען…</div>}

      {!loading && tab === 'shifts' && (
        <section className="page-content manager-content">
          <div className="manager-week-nav">
            <button type="button" onClick={() => setWeekOffset((value) => value - 1)} aria-label="שבוע קודם">‹</button>
            <h2>{weekTitle}</h2>
            <button type="button" onClick={() => setWeekOffset((value) => value + 1)} aria-label="שבוע הבא">›</button>
          </div>
          <p className="manager-hint">לחיצה על משבצת מחליפה משמרת: מלאה ← בוקר ← צהריים ← בלי משמרת</p>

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
        </section>
      )}

      {!loading && tab === 'today' && (
        <section className="page-content manager-content">
          <h2 className="manager-section-title">
            נוכחות היום · {overviewDate ? new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${overviewDate}T12:00:00`)) : ''}
          </h2>
          {overviewSaturday && (
            <div className="saturday-note">היום שבת — הגן סגור</div>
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
                  {item.start ? (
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

      {!loading && tab === 'payroll' && payroll && (
        <section className="page-content manager-content">
          <div className="manager-week-nav">
            <button type="button" onClick={() => setPayrollMonth((value) => shiftMonth(value, -1))} aria-label="חודש קודם">‹</button>
            <h2>משכורות · {monthTitle(payroll.month)}</h2>
            <button type="button" onClick={() => setPayrollMonth((value) => shiftMonth(value, 1))} aria-label="חודש הבא">›</button>
          </div>

          <div className="payroll-list">
            {payroll.employees.map((employee) => (
              <article className="payroll-card" key={employee.employeeId}>
                <div className="payroll-card-head">
                  <strong>{employee.name}</strong>
                  <span className="payroll-pay">{ils.format(employee.pay)}</span>
                </div>
                <div className="payroll-card-rows">
                  <div><span>ימי עבודה</span><strong>{employee.daysWorked}</strong></div>
                  <div><span>סה״כ שעות</span><strong>{formatHours(employee.totalHours)}</strong></div>
                  <div>
                    <span>{employee.payType === 'monthly' ? 'שכר חודשי קבוע' : `תעריף שעתי · ${ils.format(employee.hourlyRate)}`}</span>
                    <strong>{employee.payType === 'monthly' ? ils.format(employee.monthlySalary) : `${employee.totalHours} שעות`}</strong>
                  </div>
                  <div><span>ימי חופשה</span><strong>{employee.vacationDays}</strong></div>
                  <div><span>ימי מחלה</span><strong>{employee.sickDays}</strong></div>
                </div>
              </article>
            ))}
          </div>

          <div className="payroll-total">
            <span>סה״כ לתשלום החודש</span>
            <strong>{ils.format(payroll.totalPay)}</strong>
          </div>
        </section>
      )}
    </main>
  )
}

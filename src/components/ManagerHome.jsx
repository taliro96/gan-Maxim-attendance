import { useEffect, useMemo, useRef, useState } from 'react'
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

function currentMonthKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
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
  }
}

export default function ManagerHome({ session, onLogout }) {
  const [tab, setTab] = useState('shifts')
  const [roster, setRoster] = useState([])
  const [shifts, setShifts] = useState([])
  const [weekOffset, setWeekOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [overview, setOverview] = useState(null)
  const [overviewDate, setOverviewDate] = useState('')
  const [overviewSaturday, setOverviewSaturday] = useState(false)
  const [payroll, setPayroll] = useState(null)
  const [payrollMonth, setPayrollMonth] = useState(currentMonthKey)
  const [summary, setSummary] = useState(null)
  const [summaryMonth, setSummaryMonth] = useState(currentMonthKey)
  const [expandedSummary, setExpandedSummary] = useState({})
  const [employees, setEmployees] = useState([])
  const [employeeForm, setEmployeeForm] = useState(null)
  const [employeeFormError, setEmployeeFormError] = useState('')
  const [employeeFormSaving, setEmployeeFormSaving] = useState(false)
  const [shownPins, setShownPins] = useState({})
  const [payslip, setPayslip] = useState(null)
  const toastTimer = useRef(null)

  const weekSunday = useMemo(() => addDays(sundayOf(new Date()), weekOffset * 7), [weekOffset])
  const weekDays = useMemo(() => [0, 1, 2, 3, 4].map((day) => addDays(weekSunday, day)), [weekSunday])

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
  }, [])

  function showToast(text, kind = 'success') {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ text, kind })
    toastTimer.current = window.setTimeout(() => setToast(null), 2500)
  }

  async function loadBoard() {
    setLoading(true)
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
      showToast('לא ניתן לטעון את נתוני המשמרות', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadToday() {
    setLoading(true)
    try {
      const result = await api('getTodayOverview', { session: session.session })
      setOverview(result.overview || [])
      setOverviewDate(result.date || '')
      setOverviewSaturday(Boolean(result.isSaturday))
    } catch {
      showToast('לא ניתן לטעון את נוכחות היום', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadPayroll(month) {
    setLoading(true)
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
    setLoading(true)
    try {
      const result = await api('getEmployeeSummary', { session: session.session, month })
      setSummary(result)
    } catch {
      showToast('לא ניתן לטעון את סיכום העובדות', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function loadEmployees() {
    setLoading(true)
    try {
      const result = await api('getEmployees', { session: session.session })
      setEmployees(result.employees || [])
    } catch {
      showToast('לא ניתן לטעון את רשימת העובדות', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'shifts') loadBoard()
    if (tab === 'today') loadToday()
    if (tab === 'payroll') loadPayroll(payrollMonth)
    if (tab === 'summary') loadSummary(summaryMonth)
    if (tab === 'employees') loadEmployees()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, weekOffset, payrollMonth, summaryMonth])

  function shiftFor(employeeId, key) {
    return shifts.find((item) => item.employeeId === employeeId && item.date === key)
  }

  async function cycleShift(employeeId, key) {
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

  function toggleSummary(employeeId) {
    setExpandedSummary((current) => ({ ...current, [employeeId]: !current[employeeId] }))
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
      }
      if (employeeForm.id) {
        await api('updateEmployee', { ...payload, employeeId: employeeForm.id })
        showToast('העובדת עודכנה ✓')
      } else {
        await api('addEmployee', payload)
        showToast('העובדת נוספה ✓')
      }
      setEmployeeForm(null)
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

  function employeeDetails(employeeId) {
    return employees.find((item) => item.id === employeeId) || null
  }

  function downloadPayrollCsv() {
    if (!payroll) return
    const header = ['שם', 'ת.ז.', 'ימי עבודה', 'סה״כ שעות', 'תעריף שעתי', 'שכר חודשי קבוע', 'ימי חופשה', 'ימי מחלה', 'שכר ברוטו']
    const rows = payroll.employees.map((employee) => {
      const details = employeeDetails(employee.employeeId)
      return [
        employee.name,
        details?.idNumber || '',
        employee.daysWorked,
        formatHours(employee.totalHours),
        employee.payType === 'hourly' ? employee.hourlyRate : '',
        employee.payType === 'monthly' ? employee.monthlySalary : '',
        employee.vacationDays,
        employee.sickDays,
        employee.pay,
      ]
    })
    const csv = '\uFEFF' + [header, ...rows].map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `משכורות-${payroll.month}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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

      {!loading && tab === 'summary' && summary && (
        <section className="page-content manager-content">
          <div className="manager-week-nav">
            <button type="button" onClick={() => setSummaryMonth((value) => shiftMonth(value, -1))} aria-label="חודש קודם">‹</button>
            <h2>סיכום עובדות · {monthTitle(summary.month)}</h2>
            <button type="button" onClick={() => setSummaryMonth((value) => shiftMonth(value, 1))} aria-label="חודש הבא">›</button>
          </div>

          <div className="summary-list">
            {summary.employees.map((employee) => (
              <article className="summary-card" key={employee.employeeId}>
                <div className="summary-card-head">
                  <strong>{employee.name}</strong>
                  <span className="summary-hours">{formatHours(employee.totalHours)} שעות</span>
                </div>
                <div className="summary-stats">
                  <div><span>ימי עבודה</span><strong>{employee.daysWorked}</strong></div>
                  <div><span>ימי חופשה</span><strong>{employee.vacationDays}</strong></div>
                  <div><span>ימי מחלה</span><strong>{employee.sickDays}</strong></div>
                </div>
                <button
                  type="button"
                  className="summary-toggle"
                  onClick={() => toggleSummary(employee.employeeId)}
                  aria-expanded={Boolean(expandedSummary[employee.employeeId])}
                >
                  {expandedSummary[employee.employeeId] ? 'הסתרת ימי נוכחות ▴' : `הצגת ימי נוכחות (${employee.attendance.length}) ▾`}
                </button>
                {expandedSummary[employee.employeeId] && (
                  <div className="summary-days">
                    {employee.attendance.length === 0 && (
                      <p className="summary-empty">אין דיווחי נוכחות החודש</p>
                    )}
                    {employee.attendance.map((record) => (
                      <div className="summary-day" key={record.id}>
                        <span>{formatDateLong(record.date)}</span>
                        <strong>{record.start || '—'} – {record.end || '…'}</strong>
                        <span>{record.total || ''}</span>
                      </div>
                    ))}
                    {employee.absences.map((absence) => (
                      <div className="summary-day absence" key={absence.id}>
                        <span>{absence.type} · {formatDateLong(absence.from)}{absence.to !== absence.from ? ` – ${formatDateLong(absence.to)}` : ''}</span>
                        <strong>{absence.note || ''}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {!loading && tab === 'employees' && (
        <section className="page-content manager-content">
          <h2 className="manager-section-title">ניהול עובדות</h2>

          {employeeForm ? (
            <form className="employee-form" onSubmit={saveEmployeeForm}>
              <h3>{employeeForm.id ? `עריכת עובדת — ${employeeForm.name}` : 'עובדת חדשה'}</h3>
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

              {employeeFormError && <div className="employee-form-error">{employeeFormError}</div>}

              <div className="employee-form-actions">
                <button type="button" className="employee-cancel-button" onClick={() => setEmployeeForm(null)}>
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
              <button type="button" className="employee-add-button" onClick={openNewEmployee}>
                ＋ הוספת עובדת חדשה
              </button>
              <div className="employee-list">
                {employees.map((employee) => (
                  <article className={`employee-card ${employee.active ? '' : 'inactive'}`} key={employee.id}>
                    <div className="employee-card-main">
                      <strong>{employee.name}</strong>
                      <span>
                        {employee.payType === 'monthly'
                          ? `שכר חודשי קבוע · ${ils.format(employee.monthlySalary || 0)}`
                          : `שעתי · ${ils.format(employee.hourlyRate || 0)} לשעה`}
                      </span>
                      {employee.phone && <span>טלפון: {employee.phone}</span>}
                      {employee.idNumber && <span>ת.ז.: {employee.idNumber}</span>}
                      {!employee.active && <span className="employee-inactive-label">לא פעילה</span>}
                    </div>
                    <div className="employee-card-side">
                      <button
                        type="button"
                        className="employee-pin-button"
                        onClick={() => setShownPins((current) => ({ ...current, [employee.id]: !current[employee.id] }))}
                      >
                        קוד: {shownPins[employee.id] ? employee.pin : '••••'}
                      </button>
                      <button type="button" className="employee-edit-button" onClick={() => openEditEmployee(employee)}>
                        עריכה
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
          <div className="manager-week-nav">
            <button type="button" onClick={() => setPayrollMonth((value) => shiftMonth(value, -1))} aria-label="חודש קודם">‹</button>
            <h2>משכורות · {monthTitle(payroll.month)}</h2>
            <button type="button" onClick={() => setPayrollMonth((value) => shiftMonth(value, 1))} aria-label="חודש הבא">›</button>
          </div>

          <button type="button" className="payroll-csv-button" onClick={downloadPayrollCsv}>
            הורדת טבלת משכורות (CSV)
          </button>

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
                <button
                  type="button"
                  className="payslip-open-button"
                  onClick={() => setPayslip({ ...employee, month: payroll.month })}
                >
                  תלוש שכר
                </button>
              </article>
            ))}
          </div>

          <div className="payroll-total">
            <span>סה״כ לתשלום החודש</span>
            <strong>{ils.format(payroll.totalPay)}</strong>
          </div>
        </section>
      )}

      {payslip && (
        <div className="payslip-backdrop" role="dialog" aria-label="תלוש שכר">
          <div className="payslip-sheet">
            <div className="payslip-head">
              <strong>תלוש שכר</strong>
              <span>{monthTitle(payslip.month)}</span>
            </div>
            <div className="payslip-kindergarten">גן מקום · בית שטוב לגדול בו</div>
            <div className="payslip-rows">
              <div><span>שם העובדת</span><strong>{payslip.name}</strong></div>
              <div>
                <span>תעודת זהות</span>
                <strong>{employeeDetails(payslip.employeeId)?.idNumber || '—'}</strong>
              </div>
              <div><span>ימי עבודה</span><strong>{payslip.daysWorked}</strong></div>
              <div><span>סה״כ שעות</span><strong>{formatHours(payslip.totalHours)}</strong></div>
              {payslip.payType === 'hourly' ? (
                <div>
                  <span>חישוב שכר</span>
                  <strong>{payslip.totalHours} שעות × {ils.format(payslip.hourlyRate)} = {ils.format(payslip.pay)}</strong>
                </div>
              ) : (
                <div>
                  <span>חישוב שכר</span>
                  <strong>שכר חודשי קבוע · {ils.format(payslip.monthlySalary)}</strong>
                </div>
              )}
              <div><span>ימי חופשה</span><strong>{payslip.vacationDays}</strong></div>
              <div><span>ימי מחלה</span><strong>{payslip.sickDays}</strong></div>
            </div>
            <div className="payslip-gross">
              <span>שכר ברוטו לתשלום</span>
              <strong>{ils.format(payslip.pay)}</strong>
            </div>
            <p className="payslip-note">
              שכר ברוטו בלבד — ללא ניכויים. מס הכנסה, ביטוח לאומי, פנסיה וניכויים
              אחרים אינם מחושבים כאן ויש להוסיפם בעת הפקת התלוש הסופי.
            </p>
            <div className="payslip-actions no-print">
              <button type="button" className="payslip-close-button" onClick={() => setPayslip(null)}>
                סגירה
              </button>
              <button type="button" className="payslip-print-button" onClick={() => window.print()}>
                הדפסת תלוש
              </button>
            </div>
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

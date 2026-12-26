import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'

const KIND_LABELS = { full: 'מלאה', morning: 'בוקר', afternoon: 'צהריים' }
const WEEKDAY_NAMES = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת']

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

function formatDay(date) {
  return new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric' }).format(date)
}

function weekTitle(sunday) {
  const thursday = addDays(sunday, 4)
  const sameMonth = sunday.getMonth() === thursday.getMonth()
  const monthYear = new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(sunday)
  if (sameMonth) return `${sunday.getDate()}–${thursday.getDate()} ${monthYear}`
  const startLabel = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long' }).format(sunday)
  const endLabel = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }).format(thursday)
  return `${startLabel} – ${endLabel}`
}

export default function MyShifts({ session, onBack, onMenu }) {
  const [shifts, setShifts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const weeks = useMemo(() => {
    const thisSunday = sundayOf(new Date())
    return [thisSunday, addDays(thisSunday, 7)]
  }, [])

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        const from = dateKey(weeks[0])
        const to = dateKey(addDays(weeks[1], 4))
        const result = await api('getShifts', {
          session: session.session,
          from,
          to,
        })
        setShifts(Array.isArray(result.shifts) ? result.shifts : [])
      } catch {
        setError('לא ניתן לטעון את המשמרות')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [session?.session])

  const byDate = useMemo(() => {
    const map = new Map()
    for (const shift of shifts) map.set(shift.date, shift)
    return map
  }, [shifts])

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content shifts-page">
        <h1 className="page-title">המשמרות שלי</h1>
        <p className="shifts-subtitle">המשמרות המתוכננות שלך לשבועיים הקרובים</p>

        {loading && <div className="history-state">טוענת את המשמרות…</div>}
        {error && <div className="error">{error}</div>}

        {!loading && !error && weeks.map((sunday, weekIndex) => (
          <section className="shifts-week" key={dateKey(sunday)}>
            <h2>{weekIndex === 0 ? 'השבוע' : 'שבוע הבא'} · {weekTitle(sunday)}</h2>
            <div className="shifts-list">
              {[0, 1, 2, 3, 4].map((weekday) => {
                const day = addDays(sunday, weekday)
                const key = dateKey(day)
                const shift = byDate.get(key)
                return (
                  <div className="shift-row" key={key}>
                    <div className="shift-day">
                      <strong>{WEEKDAY_NAMES[weekday]}</strong>
                      <span>{formatDay(day)}</span>
                    </div>
                    {shift ? (
                      <span className={`shift-kind-badge kind-${shift.kind}`}>
                        {KIND_LABELS[shift.kind] || shift.kind}
                      </span>
                    ) : (
                      <span className="shift-kind-badge kind-none">אין משמרת</span>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))}

        {!loading && !error && (
          <p className="shifts-note">בשישי ובשבת הגן סגור — אין משמרות מתוכננות.</p>
        )}
      </section>
    </main>
  )
}

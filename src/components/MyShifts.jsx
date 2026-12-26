import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'
import { useLang, WEEKDAY_LONG, fmtDayMonth } from '../i18n'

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

// טווח השבוע לתצוגה: "27.12–31.12.2026" (שנה שונה בשני הקצוות: "28.12.2026 – 01.01.2027").
function weekRange(sunday, lang) {
  const thursday = addDays(sunday, 4)
  const start = fmtDayMonth(sunday, lang)
  const end = fmtDayMonth(thursday, lang)
  if (sunday.getFullYear() === thursday.getFullYear()) {
    return `${start}–${end}.${thursday.getFullYear()}`
  }
  return `${start}.${sunday.getFullYear()} – ${end}.${thursday.getFullYear()}`
}

export default function MyShifts({ session, onBack, onMenu }) {
  const { lang, t } = useLang()
  const [shifts, setShifts] = useState([])
  const [closedDays, setClosedDays] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // 0 = השבוע הנוכחי, 1 = שבוע הבא, -1 = שבוע שעבר, וכך הלאה.
  // מוצג שבוע אחד בכל פעם — לעולם לא רשימה אינסופית.
  const [weekOffset, setWeekOffset] = useState(0)

  const KIND_LABELS = { full: t('kindFull'), morning: t('kindMorning'), afternoon: t('kindAfternoon') }

  const sunday = useMemo(
    () => sundayOf(addDays(new Date(), weekOffset * 7)),
    [weekOffset],
  )

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        const from = dateKey(sunday)
        const to = dateKey(addDays(sunday, 4))
        const result = await api('getShifts', {
          session: session.session,
          from,
          to,
        })
        setShifts(Array.isArray(result.shifts) ? result.shifts : [])
        setClosedDays(Array.isArray(result.closedDays) ? result.closedDays : [])
      } catch {
        setError(t('cannotLoadShifts'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [session?.session, sunday])

  const byDate = useMemo(() => {
    const map = new Map()
    for (const shift of shifts) map.set(shift.date, shift)
    return map
  }, [shifts])

  // מפת תאריך ← יום סגור, מורחבת מטווחים (יום בודד = טווח של יום אחד).
  const closedByDate = useMemo(() => {
    const map = new Map()
    for (const item of closedDays) {
      const from = String(item.from || item.date || '')
      const to = String(item.to || item.date || from)
      if (!from || !to || from > to) continue
      const start = new Date(`${from}T12:00:00`)
      const end = new Date(`${to}T12:00:00`)
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue
      const cursor = new Date(start)
      while (cursor <= end) {
        map.set(dateKey(cursor), { reason: item.reason || '' })
        cursor.setDate(cursor.getDate() + 1)
      }
    }
    return map
  }, [closedDays])

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content shifts-page">
        <h1 className="page-title">{t('myShifts')}</h1>
        <p className="shifts-subtitle">{t('myShiftsSubtitle')}</p>

        <nav className="shifts-week-nav" aria-label={t('myShifts')}>
          <button
            type="button"
            className="week-nav-btn"
            onClick={() => setWeekOffset((offset) => offset - 1)}
            aria-label={t('prevWeek')}
          >
            ‹
          </button>
          <h2>{t('weekLabel', { range: weekRange(sunday, lang) })}</h2>
          <button
            type="button"
            className="week-nav-btn"
            onClick={() => setWeekOffset((offset) => offset + 1)}
            aria-label={t('nextWeek')}
          >
            ›
          </button>
        </nav>

        {weekOffset !== 0 && (
          <button
            type="button"
            className="current-week-btn"
            onClick={() => setWeekOffset(0)}
          >
            {t('currentWeek')}
          </button>
        )}

        {loading && <div className="history-state">{t('loadingShifts')}</div>}
        {error && <div className="error">{error}</div>}

        {!loading && !error && (
          <section className="shifts-week">
            <div className="shifts-list">
              {[0, 1, 2, 3, 4].map((weekday) => {
                const day = addDays(sunday, weekday)
                const key = dateKey(day)
                const shift = byDate.get(key)
                const closed = closedByDate.get(key)
                return (
                  <div className="shift-row" key={key}>
                    <div className="shift-day">
                      <strong>{WEEKDAY_LONG[lang][weekday]}</strong>
                      <span>{fmtDayMonth(day, lang)}</span>
                    </div>
                    {closed ? (
                      <span className="shift-kind-badge kind-closed">
                        {t('closed')}{closed.reason ? ` · ${closed.reason}` : ''}
                      </span>
                    ) : shift ? (
                      <span className={`shift-kind-badge kind-${shift.kind}`}>
                        {KIND_LABELS[shift.kind] || shift.kind}
                      </span>
                    ) : (
                      <span className="shift-kind-badge kind-none">{t('noShift')}</span>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {!loading && !error && (
          <p className="shifts-note">{t('noShiftsWeekend')}</p>
        )}
      </section>
    </main>
  )
}

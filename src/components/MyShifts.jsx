import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'
import { useLang, WEEKDAY_LONG, localeFor, fmtMonthYear, fmtDayMonth, fmtDayMonthLong } from '../i18n'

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

function formatDay(date, lang) {
  return fmtDayMonth(date, lang)
}

function weekTitle(sunday, lang) {
  const thursday = addDays(sunday, 4)
  const sameMonth = sunday.getMonth() === thursday.getMonth()
  const monthYear = fmtMonthYear(sunday, lang)
  if (sameMonth) return `${sunday.getDate()}–${thursday.getDate()} ${monthYear}`
  const startLabel = fmtDayMonthLong(sunday, lang)
  const endLabel = new Intl.DateTimeFormat(localeFor(lang), { day: 'numeric', month: 'long', year: 'numeric' }).format(thursday)
  return `${startLabel} – ${endLabel}`
}

export default function MyShifts({ session, onBack, onMenu }) {
  const { lang, t } = useLang()
  const [shifts, setShifts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const KIND_LABELS = { full: t('kindFull'), morning: t('kindMorning'), afternoon: t('kindAfternoon') }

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
        setError(t('cannotLoadShifts'))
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
        <h1 className="page-title">{t('myShifts')}</h1>
        <p className="shifts-subtitle">{t('myShiftsSubtitle')}</p>

        {loading && <div className="history-state">{t('loadingShifts')}</div>}
        {error && <div className="error">{error}</div>}

        {!loading && !error && weeks.map((sunday, weekIndex) => (
          <section className="shifts-week" key={dateKey(sunday)}>
            <h2>{weekIndex === 0 ? t('thisWeek') : t('nextWeek')} · {weekTitle(sunday, lang)}</h2>
            <div className="shifts-list">
              {[0, 1, 2, 3, 4].map((weekday) => {
                const day = addDays(sunday, weekday)
                const key = dateKey(day)
                const shift = byDate.get(key)
                return (
                  <div className="shift-row" key={key}>
                    <div className="shift-day">
                      <strong>{WEEKDAY_LONG[lang][weekday]}</strong>
                      <span>{formatDay(day, lang)}</span>
                    </div>
                    {shift ? (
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
        ))}

        {!loading && !error && (
          <p className="shifts-note">{t('noShiftsWeekend')}</p>
        )}
      </section>
    </main>
  )
}

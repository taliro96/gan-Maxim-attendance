import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'
import { useLang, absenceTypeLabel, countWord, fmtMonthYear, fmtShortDate, SYSTEM_PAID_TYPE } from '../i18n'

const PAGE_SIZE = 8

function formatDate(value, lang) {
  return fmtShortDate(value, lang)
}

function getItemDate(item) {
  return item.source === 'absence' ? item.from : item.date
}

function absenceIcon(type) {
  if (type === 'מחלה') return '♟'
  if (type === 'חופשה') return '☀'
  return '•'
}

function itemMonth(item) {
  const date = getItemDate(item)
  return date ? String(date).slice(0, 7) : ''
}

export default function History({ session, onBack, onMenu }) {
  const { lang, t } = useLang()
  // עובדת גלובלית (שכר חודשי קבוע) לא מזינה שעות — רק מסמנת נוכחות.
  const isGlobal = session?.payType === 'monthly'
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [month, setMonth] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  // חודשים שאושרו וננעלו — רשומות בהם לא ניתנות לעריכה.
  const [lockedMonths, setLockedMonths] = useState([])

  function monthLabel(value) {
    if (!value) return t('allMonths')
    const [year, month] = value.split('-').map(Number)
    if (!year || !month) return value
    return fmtMonthYear(new Date(year, month - 1, 1), lang)
  }

  async function loadHistory() {
    setLoading(true)
    setError('')

    try {
      const result = await api('getHistory', {
        session: session.session,
        employeeId: session.employeeId,
      })
      setItems(result.history || [])
    } catch {
      setError(t('cannotLoadHistory'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
    loadLockedMonths()
  }, [session.session, session.employeeId])

  const filteredItems = useMemo(() => {
    return [...items]
      .filter(item => {
        if (filter === 'attendance') return item.source !== 'absence'
        if (filter === 'absence') return item.source === 'absence'
        return true
      })
      .filter(item => !month || itemMonth(item) === month)
      .sort((a, b) => String(getItemDate(b)).localeCompare(String(getItemDate(a))))
  }, [items, filter, month])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE))
  const visibleItems = filteredItems.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  )

  useEffect(() => {
    setPage(1)
  }, [filter, month])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  async function loadLockedMonths() {
    try {
      const result = await api('getMyConfirmations', {
        session: session.session,
        employeeId: session.employeeId,
      })
      setLockedMonths(
        (result.confirmations || [])
          .filter((item) => item.status === 'confirmed')
          .map((item) => item.month),
      )
    } catch {
      setLockedMonths([])
    }
  }

  // האם הרשומה בחודש שאושר וננעל (היעדרות יכולה לחצות חודשים).
  function isItemLocked(item) {
    if (!lockedMonths.length) return false
    const from = getItemDate(item)
    const to = item.source === 'absence' ? (item.to || item.from) : item.date
    if (!from || !to) return false
    const start = new Date(`${from}T12:00:00`)
    const end = new Date(`${to}T12:00:00`)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false
    const cursor = new Date(start)
    while (cursor <= end) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
      if (lockedMonths.includes(key)) return true
      cursor.setDate(cursor.getDate() + 1)
    }
    return false
  }

  function openEdit(item) {
    // חודש שאושר וננעל — הרשומה לא ניתנת לעריכה.
    if (isItemLocked(item)) return
    // רשומת סימון (בלי שעות) ורשומת שעות של עובדת גלובלית לא נערכות.
    if (item.source === 'attendance' && (isGlobal || (!item.start && !item.end))) return
    setSaveError('')
    setEditing({
      ...item,
      date: item.date || '',
      start: item.start || '',
      end: item.end || '',
      from: item.from || '',
      to: item.to || '',
      absenceType: item.absenceType || 'חופשה',
      note: item.note || '',
    })
  }

  async function saveEdit(event) {
    event.preventDefault()
    if (!editing || saving) return

    setSaving(true)
    setSaveError('')

    try {
      await api('updateHistory', {
        session: session.session,
        employeeId: session.employeeId,
        recordId: editing.id,
        source: editing.source,
        date: editing.date,
        start: editing.start,
        end: editing.end,
        from: editing.from,
        to: editing.to,
        type: editing.absenceType,
        note: editing.note,
      })

      setEditing(null)
      await loadHistory()
    } catch (requestError) {
      setSaveError(
        requestError.message === 'NO_WORK_SATURDAY'
          ? t('noWorkSaturdaySave')
          : requestError.message === 'MONTH_LOCKED'
            ? t('monthLockedError')
            : t('cannotSaveChanges'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="screen app-screen history-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content history-content">
        <h1 className="page-title">{t('history')}</h1>

        <section className="history-filters" aria-label={t('historyFilters')}>
          <div className="history-filter-label">{t('recordType')}</div>
          <div className="history-filter-buttons">
            {[
              ['all', t('all')],
              ['attendance', t('attendance')],
              ['absence', t('absence')],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`history-filter-button ${filter === value ? 'active' : ''}`}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="history-month-field">
            <span>{t('chooseMonth')}</span>
            <div className="history-month-input">
              <input
                type="month"
                value={month}
                onChange={event => setMonth(event.target.value)}
                aria-label={t('chooseMonth')}
              />
              {month && (
                <button type="button" onClick={() => setMonth('')} aria-label={t('clearMonth')}>
                  ×
                </button>
              )}
            </div>
            <small>{monthLabel(month)}</small>
          </label>
        </section>

        {loading && <div className="history-state">{t('loading')}</div>}
        {error && <div className="error">{error}</div>}

        {!loading && !error && filteredItems.length === 0 && (
          <div className="history-empty-card">
            <div className="history-empty-icon">⌕</div>
            <strong>{t('noRecords')}</strong>
            <span>{t('tryOtherFilter')}</span>
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && (
          <>
            <div className="history-results-title">
              <span>{filteredItems.length} {countWord(filteredItems.length, [t('recordOne'), t('recordFew'), t('recordMany')], lang)}</span>
              {month && <span>{monthLabel(month)}</span>}
            </div>

            <div className="history-list">
              {visibleItems.map((item, index) => {
                const key = item.id || `${item.source}-${index}`

                if (item.source === 'absence') {
                  return (
                    <article className="history-card absence-card" key={key}>
                      <div className="history-card-main">
                        <div className="history-card-date">
                          {formatDate(item.from, lang)}
                          {item.to && item.to !== item.from && ` – ${formatDate(item.to, lang)}`}
                        </div>
                        <div className="history-badge absence-badge">
                          <span>{absenceIcon(item.absenceType)}</span>
                          {absenceTypeLabel(item.absenceType, t)}
                        </div>
                        {item.from && item.to && item.from !== item.to && (
                          <div className="history-secondary">{daysBetween(item.from, item.to)} {countWord(daysBetween(item.from, item.to), [t('dayOne'), t('dayFew'), t('dayMany')], lang)}</div>
                        )}
                      </div>
                      {!isItemLocked(item) && (
                        <button
                          className="history-edit-button"
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={t('editAbsenceRecord')}
                        >
                          ✎
                        </button>
                      )}
                    </article>
                  )
                }

                return (
                  <article className="history-card attendance-card" key={key}>
                    <div className="history-card-main">
                      <div className="history-card-topline">
                        <div className="history-card-date">{formatDate(item.date, lang)}</div>
                        <div className="history-badge attendance-badge">{t('attendance')}</div>
                      </div>
                      {(!item.start && !item.end) ? (
                        <div className="history-marked">{t('markedWorkLabel')}</div>
                      ) : (
                        <>
                          <div className="history-attendance-times">
                            <span>{item.start || '—'}</span>
                            <b>–</b>
                            <span>{item.end || '—'}</span>
                          </div>
                          <div className="history-total">{item.total || '—'} <small>{t('hours')}</small></div>
                        </>
                      )}
                    </div>
                    {(!isGlobal && (item.start || item.end) && !isItemLocked(item)) && (
                      <button
                        className="history-edit-button"
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={t('editAttendanceRecord')}
                      >
                        ✎
                      </button>
                    )}
                  </article>
                )
              })}
            </div>

            {totalPages > 1 && (
              <nav className="history-pagination" aria-label={t('historyPages')}>
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(value => value - 1)}
                >
                  {t('prev')}
                </button>
                <span>{t('pageOf', { page, total: totalPages })}</span>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage(value => value + 1)}
                >
                  {t('next')}
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {editing && (
        <div className="history-modal-backdrop" role="presentation">
          <div className="history-modal" role="dialog" aria-modal="true">
            <button
              type="button"
              className="history-modal-close"
              onClick={() => !saving && setEditing(null)}
              aria-label={t('close')}
            >
              ×
            </button>

            <div className="history-modal-handle" />
            <h2>{editing.source === 'absence' ? t('editAbsenceRecord') : t('editAttendanceRecord')}</h2>

            <form onSubmit={saveEdit}>
              {editing.source === 'absence' ? (
                <>
                  <div className="history-form-grid">
                    <label>
                      {t('fromDate')}
                      <input
                        type="date"
                        value={editing.from}
                        onChange={event => setEditing({ ...editing, from: event.target.value })}
                        required
                      />
                    </label>
                    <label>
                      {t('toDate')}
                      <input
                        type="date"
                        value={editing.to}
                        onChange={event => setEditing({ ...editing, to: event.target.value })}
                        required
                      />
                    </label>
                  </div>

                  <label className="history-form-full">
                    {t('absenceTypeLabel')}
                    <select
                      value={editing.absenceType}
                      onChange={event => setEditing({ ...editing, absenceType: event.target.value })}
                    >
                      <option value="חופשה">{t('vacation')}</option>
                      <option value="מחלה">{t('sick')}</option>
                      <option value={SYSTEM_PAID_TYPE}>{t('systemPaid')}</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label className="history-form-full">
                    {t('date')}
                    <input
                      type="date"
                      value={editing.date}
                      onChange={event => setEditing({ ...editing, date: event.target.value })}
                      required
                    />
                  </label>

                  <div className="history-form-grid">
                    <label>
                      {t('startTime')}
                      <input
                        type="time"
                        value={editing.start}
                        onChange={event => setEditing({ ...editing, start: event.target.value })}
                        required
                      />
                    </label>
                    <label>
                      {t('endTime')}
                      <input
                        type="time"
                        value={editing.end}
                        onChange={event => setEditing({ ...editing, end: event.target.value })}
                        required
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="history-form-full">
                {t('notePlaceholder')}
                <textarea
                  value={editing.note}
                  onChange={event => setEditing({ ...editing, note: event.target.value })}
                  placeholder={t('notePlaceholderIfNeeded')}
                />
              </label>

              {saveError && <div className="history-save-error">{saveError}</div>}

              <div className="history-modal-actions">
                <button
                  type="button"
                  className="history-cancel-button"
                  disabled={saving}
                  onClick={() => setEditing(null)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="history-save-button" disabled={saving}>
                  {saving ? t('saving') : t('saveChanges')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  )
}

function daysBetween(from, to) {
  const start = new Date(`${from}T00:00:00`)
  const end = new Date(`${to}T00:00:00`)
  const days = Math.round((end - start) / 86400000) + 1
  return days > 0 ? days : 1
}

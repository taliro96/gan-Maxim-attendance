import { useState } from 'react'
import BrandHeader from './BrandHeader'
import { useLang } from '../i18n'

export default function LeaveRequest({ session, onBack, onMenu, onSave }) {
  const { t } = useLang()
  const [kind, setKind] = useState('חופשה')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (saving) return

    setSaving(true)

    try {
      if (!fromDate || !toDate) {
        setSaving(false)
        return
      }

      if (toDate < fromDate) {
        setSaving(false)
        return
      }

      await onSave({
        type: kind,
        from: fromDate,
        to: toDate,
        note,
      })
    } catch {
      setSaving(false)
    }
  }

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content leave-page">
        <h1 className="page-title">{t('enterAbsence')}</h1>

        <form onSubmit={submit} className="leave-form">
          <label>{t('fromDate')}</label>
          <div className="field-shell">
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              required
            />
            <span>▣</span>
          </div>

          <label>{t('toDate')}</label>
          <div className="field-shell">
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(event) => setToDate(event.target.value)}
              required
            />
            <span>▣</span>
          </div>

          <label>{t('absenceTypeLabel')}</label>
          <div className="field-shell select-shell">
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value="חופשה">{t('vacation')}</option>
              <option value="מחלה">{t('sick')}</option>
            </select>
          </div>

          <label>{t('notesOptional')}</label>
          <textarea
            placeholder={t('notePlaceholderIfNeeded')}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />

          <button className="pink-button" type="submit" disabled={saving}>
            {saving ? t('saving') : t('saveAbsence')}
          </button>
        </form>
      </section>
    </main>
  )
}

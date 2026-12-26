import { useState } from 'react'
import { useLang } from '../i18n'

export default function Absence({
  onBack,
  onSave,
}) {
  const { t } = useLang()
  const [type, setType] = useState('מחלה')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)

  async function submit(event) {
    event.preventDefault()

    await onSave({
      type,
      from,
      to,
      note,
    })

    setSaved(true)
  }

  return (
    <main className="app-shell">
      <header className="page-header">
        <button onClick={onBack}>{t('back')}</button>
        <h1>{t('absenceReport')}</h1>
      </header>

      <section className="content form-card">
        {saved ? (
          <div className="success">
            {t('reportSaved')}
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              {t('absenceTypeLabel')}
              <select
                value={type}
                onChange={(event) =>
                  setType(event.target.value)
                }
              >
                <option value="מחלה">{t('sick')}</option>
                <option value="חופשה">{t('vacation')}</option>
                <option value="אחר">{t('other')}</option>
              </select>
            </label>

            <label>
              {t('fromDate')}
              <input
                type="date"
                required
                value={from}
                onChange={(event) =>
                  setFrom(event.target.value)
                }
              />
            </label>

            <label>
              {t('toDate')}
              <input
                type="date"
                required
                value={to}
                onChange={(event) =>
                  setTo(event.target.value)
                }
              />
            </label>

            <label>
              {t('note')}
              <textarea
                value={note}
                onChange={(event) =>
                  setNote(event.target.value)
                }
              />
            </label>

            <button
              className="primary-button big"
              type="submit"
            >
              {t('save')}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}

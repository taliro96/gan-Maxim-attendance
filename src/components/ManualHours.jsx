import { useState } from 'react'
import { useLang } from '../i18n'

export default function ManualHours({
  onBack,
  onSave,
}) {
  const { t } = useLang()
  const [date, setDate] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)

  async function submit(event) {
    event.preventDefault()

    await onSave({
      date,
      start,
      end,
      note,
    })

    setSaved(true)
  }

  return (
    <main className="app-shell">
      <header className="page-header">
        <button onClick={onBack}>{t('back')}</button>
        <h1>{t('manualHoursReport')}</h1>
      </header>

      <section className="content form-card">
        {saved ? (
          <div className="success">
            {t('reportSaved')}
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              {t('date')}
              <input
                type="date"
                required
                value={date}
                onChange={(event) =>
                  setDate(event.target.value)
                }
              />
            </label>

            <label>
              {t('entryTime')}
              <input
                type="time"
                required
                value={start}
                onChange={(event) =>
                  setStart(event.target.value)
                }
              />
            </label>

            <label>
              {t('exitTime')}
              <input
                type="time"
                required
                value={end}
                onChange={(event) =>
                  setEnd(event.target.value)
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

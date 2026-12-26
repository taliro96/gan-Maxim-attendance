import { useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'

function pinErrorMessage(code) {
  if (code === 'INVALID_CURRENT_PIN') return 'הקוד הנוכחי שגוי'
  if (code === 'INVALID_PIN_FORMAT') return 'הקוד החדש חייב להיות 4 ספרות'
  if (code === 'PIN_IN_USE') return 'הקוד החדש כבר בשימוש על ידי עובדת אחרת'
  if (code === 'NETWORK' || code === 'TIMEOUT') return 'לא ניתן להתחבר לשרת כרגע'
  return 'לא ניתן לשנות את הקוד'
}

export default function ChangePin({ session, onBack, onMenu }) {
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  function digitsOnly(value) {
    return value.replace(/\D/g, '').slice(0, 4)
  }

  async function submit(event) {
    event.preventDefault()
    setError('')

    if (!/^\d{4}$/.test(currentPin)) {
      setError('יש להזין את הקוד הנוכחי (4 ספרות)')
      return
    }
    if (!/^\d{4}$/.test(newPin)) {
      setError('הקוד החדש חייב להיות 4 ספרות')
      return
    }
    if (newPin !== confirmPin) {
      setError('הקוד החדש והאישור לא תואמים')
      return
    }
    if (newPin === currentPin) {
      setError('הקוד החדש זהה לקוד הנוכחי')
      return
    }

    setSaving(true)
    try {
      await api('changePin', {
        session: session.session,
        currentPin,
        newPin,
      })
      setDone(true)
    } catch (requestError) {
      setError(pinErrorMessage(requestError.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content settings-page">
        <h1 className="page-title">שינוי קוד אימות</h1>
        <p className="settings-subtitle">הקוד החדש ישמש לכניסה הבאה לאפליקציה.</p>

        {done ? (
          <div className="pin-success">
            <strong>הקוד הוחלף בהצלחה ✓</strong>
            <span>בכניסה הבאה יש להשתמש בקוד החדש.</span>
            <button type="button" className="pin-back-button" onClick={onBack}>
              חזרה לפרופיל
            </button>
          </div>
        ) : (
          <form className="pin-form" onSubmit={submit}>
            <label>
              קוד נוכחי
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={currentPin}
                onChange={(event) => setCurrentPin(digitsOnly(event.target.value))}
                placeholder="••••"
                required
              />
            </label>
            <label>
              קוד חדש (4 ספרות)
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={newPin}
                onChange={(event) => setNewPin(digitsOnly(event.target.value))}
                placeholder="••••"
                required
              />
            </label>
            <label>
              אישור קוד חדש
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={confirmPin}
                onChange={(event) => setConfirmPin(digitsOnly(event.target.value))}
                placeholder="••••"
                required
              />
            </label>

            {error && <div className="pin-error">{error}</div>}

            <button type="submit" className="pin-save-button" disabled={saving}>
              {saving ? 'שומר…' : 'שמירת הקוד החדש'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}

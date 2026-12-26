import { useState } from 'react'
import { api } from '../api'
import BrandHeader from './BrandHeader'
import { useLang } from '../i18n'

export default function ChangePin({ session, onBack, onMenu }) {
  const { t } = useLang()
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  function pinErrorMessage(code) {
    if (code === 'INVALID_CURRENT_PIN') return t('wrongCurrentPin')
    if (code === 'INVALID_PIN_FORMAT') return t('pinMustBe4')
    if (code === 'PIN_IN_USE') return t('pinInUse')
    if (code === 'NETWORK' || code === 'TIMEOUT') return t('cannotConnectNow')
    return t('cannotChangePin')
  }

  function digitsOnly(value) {
    return value.replace(/\D/g, '').slice(0, 4)
  }

  async function submit(event) {
    event.preventDefault()
    setError('')

    if (!/^\d{4}$/.test(currentPin)) {
      setError(t('enterCurrentPin'))
      return
    }
    if (!/^\d{4}$/.test(newPin)) {
      setError(t('pinMustBe4'))
      return
    }
    if (newPin !== confirmPin) {
      setError(t('pinsDontMatch'))
      return
    }
    if (newPin === currentPin) {
      setError(t('pinSameAsCurrent'))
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
        <h1 className="page-title">{t('changePin')}</h1>
        <p className="settings-subtitle">{t('newPinNote')}</p>

        {done ? (
          <div className="pin-success">
            <strong>{t('pinChanged')}</strong>
            <span>{t('useNewPinNext')}</span>
            <button type="button" className="pin-back-button" onClick={onBack}>
              {t('backToProfile')}
            </button>
          </div>
        ) : (
          <form className="pin-form" onSubmit={submit}>
            <label>
              {t('currentPin')}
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
              {t('newPin')}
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
              {t('confirmNewPin')}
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
              {saving ? t('saving') : t('saveNewPin')}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}

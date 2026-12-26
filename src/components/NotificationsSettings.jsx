import { useState } from 'react'
import BrandHeader from './BrandHeader'
import { useLang } from '../i18n'

const SETTINGS_KEY = 'gan_notification_settings'

const DEFAULTS = {
  remindStart: true,
  remindEnd: true,
  remindTomorrowShift: true,
}

function loadSettings(employeeId) {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
    return { ...DEFAULTS, ...(all[employeeId] || {}) }
  } catch {
    return { ...DEFAULTS }
  }
}

function saveSettings(employeeId, settings) {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')
    all[employeeId] = settings
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(all))
  } catch {
    // localStorage לא זמין — ההגדרות נשמרות לזמן השימוש בלבד.
  }
}

const OPTIONS = [
  {
    key: 'remindStart',
    titleKey: 'remindStartTitle',
    descriptionKey: 'remindStartDesc',
  },
  {
    key: 'remindEnd',
    titleKey: 'remindEndTitle',
    descriptionKey: 'remindEndDesc',
  },
  {
    key: 'remindTomorrowShift',
    titleKey: 'remindTomorrowTitle',
    descriptionKey: 'remindTomorrowDesc',
  },
]

export default function NotificationsSettings({ session, onBack, onMenu }) {
  const { t } = useLang()
  const [settings, setSettings] = useState(() =>
    loadSettings(session?.employeeId || 'unknown'),
  )
  const [savedNote, setSavedNote] = useState('')

  function toggle(key) {
    const next = { ...settings, [key]: !settings[key] }
    setSettings(next)
    saveSettings(session?.employeeId || 'unknown', next)
    setSavedNote(t('saved'))
    window.setTimeout(() => setSavedNote(''), 1500)
  }

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content settings-page">
        <h1 className="page-title">{t('notifications')}</h1>
        <p className="settings-subtitle">{t('notifSubtitle')}</p>

        <div className="settings-list">
          {OPTIONS.map((option) => (
            <div className="settings-row" key={option.key}>
              <div className="settings-row-text">
                <strong>{t(option.titleKey)}</strong>
                <span>{t(option.descriptionKey)}</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings[option.key])}
                aria-label={t(option.titleKey)}
                className={`toggle-switch ${settings[option.key] ? 'on' : ''}`}
                onClick={() => toggle(option.key)}
              >
                <span className="toggle-knob" />
              </button>
            </div>
          ))}
        </div>

        <div className="settings-saved" aria-live="polite">{savedNote}</div>
      </section>
    </main>
  )
}

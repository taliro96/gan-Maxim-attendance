import { useState } from 'react'
import BrandHeader from './BrandHeader'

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
    title: 'תזכורת להתחיל עבודה',
    description: 'תזכורת בבוקר, לפני תחילת המשמרת',
  },
  {
    key: 'remindEnd',
    title: 'תזכורת לסיים עבודה',
    description: 'תזכורת בסוף המשמרת לסמן יציאה',
  },
  {
    key: 'remindTomorrowShift',
    title: 'תזכורת משמרת מחר',
    description: 'תזכורת בערב על המשמרת של מחר',
  },
]

export default function NotificationsSettings({ session, onBack, onMenu }) {
  const [settings, setSettings] = useState(() =>
    loadSettings(session?.employeeId || 'unknown'),
  )
  const [savedNote, setSavedNote] = useState('')

  function toggle(key) {
    const next = { ...settings, [key]: !settings[key] }
    setSettings(next)
    saveSettings(session?.employeeId || 'unknown', next)
    setSavedNote('נשמר ✓')
    window.setTimeout(() => setSavedNote(''), 1500)
  }

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content settings-page">
        <h1 className="page-title">התראות</h1>
        <p className="settings-subtitle">בחרי אילו תזכורות לקבל. ההגדרות נשמרות במכשיר זה.</p>

        <div className="settings-list">
          {OPTIONS.map((option) => (
            <div className="settings-row" key={option.key}>
              <div className="settings-row-text">
                <strong>{option.title}</strong>
                <span>{option.description}</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings[option.key])}
                aria-label={option.title}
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

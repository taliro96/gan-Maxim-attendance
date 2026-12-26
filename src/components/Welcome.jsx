import { useRef, useState } from 'react'
import { useLang } from '../i18n'

export default function Welcome({ onLogin, loading, error }) {
  const { lang, setLang, t } = useLang()
  const [code, setCode] = useState('')
  const inputRef = useRef(null)

  function handleChange(event) {
    const next = event.target.value
      .replace(/\D/g, '')
      .slice(0, 4)

    setCode(next)
  }

  function submit(event) {
    event.preventDefault()

    if (code.length === 4 && !loading) {
      onLogin(code)
    }
  }

  return (
    <main className="screen welcome-screen">
      <section className="welcome-content">
        <img
          className="welcome-logo"
          src="./logo.png"
          alt={t('kindergartenName')}
        />

        <h1>{t('welcomeTitle')}</h1>
        <p>{t('appName')}</p>

        <form
          className="personal-code-form"
          onSubmit={submit}
        >
          <div className="personal-code-title">
            {t('personalCode')}
          </div>

          <div className="personal-code-help">
            {t('enterPin')}
          </div>

          <div
            className="personal-code-row"
            onClick={() => inputRef.current?.focus()}
            aria-label={t('personalCode')}
          >
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={`personal-code-box ${
                  index < code.length ? 'filled' : ''
                }`}
              >
                {code[index] ? '•' : ''}
              </span>
            ))}
          </div>

          <input
            ref={inputRef}
            className="personal-code-hidden"
            value={code}
            onChange={handleChange}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            aria-label={t('personalCode')}
          />

          <div className="langs">
            <button
              type="button"
              className={lang === 'he' ? 'active' : ''}
              onClick={() => setLang('he')}
            >
              עברית 🇮🇱
            </button>

            <button
              type="button"
              className={lang === 'ru' ? 'active' : ''}
              onClick={() => setLang('ru')}
            >
              Русский 🇷🇺
            </button>
          </div>

          <button
            className="pink-button"
            type="submit"
            disabled={code.length !== 4 || loading}
          >
            {loading ? t('connecting') : t('confirm')}
          </button>

          {error && (
            <div className="form-error">
              {error}
            </div>
          )}
        </form>
      </section>
    </main>
  )
}

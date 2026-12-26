import { ArrowBack } from './Icons'
import { useLang } from '../i18n'

export default function BrandHeader({ onBack, onMenu, hideBack = false }) {
  const { lang, setLang, t } = useLang()

  return (
    <header className={`brand-header${hideBack ? ' home-header' : ''}`}>
      {hideBack ? (
        <span className="header-spacer" aria-hidden="true" />
      ) : (
        <button
          className="header-icon-button back"
          onClick={onBack}
          aria-label={t('back')}
        >
          <ArrowBack />
        </button>
      )}

      <img
        className="header-logo"
        src="./logo.png"
        alt={t('kindergartenName')}
        style={{ width: '140px', height: '68px', objectFit: 'contain' }}
      />

      <div className="header-actions">
        <div className="header-lang-toggle" role="group" aria-label={t('language')}>
          <button
            type="button"
            className={lang === 'he' ? 'active' : ''}
            onClick={() => setLang('he')}
            aria-label="עברית"
          >
            עב
          </button>
          <button
            type="button"
            className={lang === 'ru' ? 'active' : ''}
            onClick={() => setLang('ru')}
            aria-label="Русский"
          >
            RU
          </button>
        </div>

        <button
          className="header-icon-button"
          onClick={onMenu}
          aria-label={t('profile')}
        >
          <img
            src="./profile-icon.png"
            alt={t('profile')}
            style={{ width: '48px', height: '48px', objectFit: 'contain' }}
          />
        </button>
      </div>
    </header>
  )
}

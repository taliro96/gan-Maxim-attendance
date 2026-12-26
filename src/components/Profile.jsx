import BrandHeader from './BrandHeader'
import { PersonIcon, ShiftsIcon, BellIcon, KeyIcon, InfoIcon } from './Icons'
import { useLang } from '../i18n'

export default function Profile({
  session,
  onBack,
  onMenu,
  onLogout,
  onShifts,
  onNotifications,
  onAbout,
  onChangePin,
}) {
  const { lang, setLang, t } = useLang()

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content profile-page">
        <h1 className="page-title">{t('myProfile')}</h1>

        <div className="profile-card">
          <div className="profile-avatar"><PersonIcon /></div>
          <div>
            <strong>{session.name}</strong>
            {session.phone ? <span>{session.phone}</span> : null}
          </div>
        </div>

        <div className="settings-list">
          {onShifts && (
            <button type="button" onClick={onShifts}>
              <ShiftsIcon /> {t('myShifts')} <b>›</b>
            </button>
          )}
          <button type="button" onClick={onNotifications}>
            <BellIcon /> {t('notifications')} <b>›</b>
          </button>
          <button type="button" onClick={onChangePin}>
            <KeyIcon /> {t('changePin')} <b>›</b>
          </button>
          <button type="button" onClick={onAbout}>
            <InfoIcon /> {t('about')} <b>›</b>
          </button>
          <div className="language-setting">
            <span>{t('language')}</span>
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
          </div>
        </div>

        <button className="logout-button" onClick={onLogout}>{t('logout')}</button>
      </section>
    </main>
  )
}

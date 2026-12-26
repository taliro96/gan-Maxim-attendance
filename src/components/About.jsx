import BrandHeader from './BrandHeader'
import { useLang } from '../i18n'

export const APP_VERSION = '1.4.0'

export default function About({ onBack, onMenu }) {
  const { t } = useLang()

  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content about-page">
        <h1 className="page-title">{t('about')}</h1>

        <div className="about-card">
          <img className="about-logo" src="./logo.png" alt={t('kindergartenName')} />
          <strong className="about-name">{t('appName')}</strong>
          <span className="about-kindergarten">{t('kindergartenName')} · {t('slogan')}</span>
        </div>

        <div className="about-rows">
          <div><span>{t('version')}</span><strong>{APP_VERSION}</strong></div>
          <div><span>{t('appNameLabel')}</span><strong>{t('appName')}</strong></div>
          <div><span>{t('kindergarten')}</span><strong>{t('kindergartenName')}</strong></div>
        </div>

        <p className="about-text">
          {t('aboutText')}
        </p>
      </section>
    </main>
  )
}

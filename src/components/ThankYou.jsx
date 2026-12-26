import BrandHeader from './BrandHeader'
import { Clock } from './Icons'
import { useLang, fmtFullDate } from '../i18n'

export default function ThankYou({ status, onHome, onMenu }) {
  const { lang, t } = useLang()

  return (
    <main className="screen app-screen centered-screen">
      <BrandHeader onBack={onHome} onMenu={onMenu} />

      <section className="thank-content">
        <img className="thank-logo" src="./logo.png" alt={t('kindergartenName')} />
        <h1>{t('thanksForToday')}</h1>
        <p>{t('seeYouTomorrow')}</p>

        <div className="end-summary">
          <Clock />
          <div>
            <span>{t('endWorkLabel')}</span>
            <strong>{status?.end || '16:02'}</strong>
            <small>{fmtFullDate(new Date(), lang)}</small>
          </div>
        </div>

        <button className="soft-blue-button" onClick={onHome}>{t('backHome')}</button>
      </section>
    </main>
  )
}

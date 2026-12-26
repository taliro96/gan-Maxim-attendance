import BrandHeader from './BrandHeader'
import { Play } from './Icons'
import { useLang, fmtFullDate } from '../i18n'

export default function Working({ status, onEnd, onHome, onMenu }) {
  const { lang, t } = useLang()

  return (
    <main className="screen app-screen centered-screen">
      <BrandHeader onBack={onHome} onMenu={onMenu} />

      <section className="state-content">
        <div className="success-orb">
          <span>✓</span>
        </div>
        <h1 className="green-title">{t('startedWorkSuccess')}</h1>
        <div className="state-time">{status?.start || '08:17'}</div>
        <div className="state-date">{fmtFullDate(new Date(), lang)}</div>
        <button className="pink-button state-button" onClick={onEnd}>
          <Play />
          {t('breakTitle')}
        </button>
        <button className="soft-blue-button" onClick={onHome}>{t('backHome')}</button>
      </section>
    </main>
  )
}

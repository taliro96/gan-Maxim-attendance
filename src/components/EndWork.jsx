import BrandHeader from './BrandHeader'
import { Stop } from './Icons'
import { useLang } from '../i18n'

export default function EndWork({ status, onHome, onMenu }) {
  const { t } = useLang()

  return (
    <main className="screen app-screen centered-screen">
      <BrandHeader onBack={onHome} onMenu={onMenu} />

      <section className="state-content end-state">
        <div className="door-icon">⇥</div>
        <h1>{t('endWork')}</h1>
        <p>{t('tapToEndDay')}</p>
        <button className="pink-button state-button">
          <Stop />
          {t('endWork')}
        </button>
        <div className="state-note">{t('endTimeSavedNote')}</div>
      </section>
    </main>
  )
}

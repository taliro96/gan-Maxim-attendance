import BrandHeader from './BrandHeader'
import { Play, Stop } from './Icons'
import { useLang } from '../i18n'

export default function Break({ onBack, onMenu, onEndBreak }) {
  const { t } = useLang()

  return (
    <main className="screen app-screen centered-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="break-content">
        <div className="break-cup">☕</div>
        <h1>{t('breakTitle')}</h1>
        <p>{t('tapToStartBreak')}</p>

        <button className="pink-button break-action" onClick={onEndBreak}>
          <Play />
          {t('startBreak')}
        </button>

        <button className="disabled-button" disabled>
          <Stop />
          {t('endBreak')}
        </button>
      </section>
    </main>
  )
}

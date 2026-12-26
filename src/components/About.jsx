import BrandHeader from './BrandHeader'

export const APP_VERSION = '1.4.0'

export default function About({ onBack, onMenu }) {
  return (
    <main className="screen app-screen">
      <BrandHeader onBack={onBack} onMenu={onMenu} />

      <section className="page-content about-page">
        <h1 className="page-title">אודות המערכת</h1>

        <div className="about-card">
          <img className="about-logo" src="./logo.png" alt="גן מקסים" />
          <strong className="about-name">נוכחות צוות הגן</strong>
          <span className="about-kindergarten">גן מקסים · בית שטוב לגדול בו</span>
        </div>

        <div className="about-rows">
          <div><span>גרסה</span><strong>{APP_VERSION}</strong></div>
          <div><span>שם האפליקציה</span><strong>נוכחות צוות הגן</strong></div>
          <div><span>הגן</span><strong>גן מקסים</strong></div>
        </div>

        <p className="about-text">
          אפליקציית נוכחות לצוות הגן: כניסה ויציאה לעבודה, הזנת שעות ידנית,
          דיווח היעדרות, צפייה במשמרות המתוכננות וסיכום חודשי — ולמנהל גם
          תכנון משמרות, מעקב נוכחות וניהול משכורות.
        </p>
      </section>
    </main>
  )
}

// אייקוני SVG מעוצבים בקו אחיד: קו נקי (stroke), צבע נוכחי (currentColor),
// בלי תווי טקסט ובלי אימוג'י.
function Svg({ children, viewBox = '0 0 24 24', className }) {
  return (
    <svg
      className={className}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function ArrowBack() {
  return <span className="icon icon-arrow">‹</span>
}

export function Menu() {
  return <span className="icon icon-menu">☰</span>
}

export function Play() {
  return <span className="circle-icon play">▶</span>
}

export function Stop() {
  return <span className="circle-icon stop">■</span>
}

// שעון עם מחוגים — "הזנת שעות"
export function ClockIcon({ className }) {
  return (
    <span className={`home-action-icon clock-icon ${className || ''}`}>
      <Svg>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5.2l3.4 2" />
      </Svg>
    </span>
  )
}

// לוח שנה כחול-נייבי מלא עם תג עגול — "הזנת היעדרות".
// היעדרות בצבע ניטרלי כהה (נייבי), לא בוורוד של יום סגור.
export function CalendarXIcon({ className }) {
  return (
    <span className={`home-action-icon calendar-x-icon ${className || ''}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="4" fill="#e8eef5" stroke="#173456" strokeWidth="1.6" />
        <path d="M3 9a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v1H3V9z" fill="#173456" />
        <path d="M8 2.8v3M16 2.8v3" stroke="#173456" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="8" cy="14" r="1.1" fill="#173456" />
        <circle cx="11.5" cy="14" r="1.1" fill="#173456" />
        <circle cx="8" cy="17.5" r="1.1" fill="#173456" />
        <circle cx="17.5" cy="17.5" r="5" fill="#ffffff" stroke="#173456" strokeWidth="1.6" />
        <path d="M15.8 15.8l3.4 3.4M19.2 15.8l-3.4 3.4" stroke="#173456" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  )
}

// לוח שנה עם רשימת משמרות — "המשמרות שלי"
export function ShiftsIcon({ className }) {
  return (
    <span className={`home-action-icon shifts-icon ${className || ''}`}>
      <Svg>
        <rect x="3.5" y="5" width="17" height="16" rx="3" />
        <path d="M3.5 10h17" />
        <path d="M8 3v4M16 3v4" />
        <path d="M8 14h8" />
        <path d="M8 17.5h5" />
      </Svg>
    </span>
  )
}

// עיפרון — עריכה
export function PencilIcon({ className }) {
  return (
    <span className={`action-icon ${className || ''}`}>
      <Svg>
        <path d="M4 20l1.2-4.2L16.6 4.4a2.1 2.1 0 0 1 3 3L8.2 18.8 4 20z" />
        <path d="M13.5 7.5l3 3" />
      </Svg>
    </span>
  )
}

// פח — מחיקה
export function TrashIcon({ className }) {
  return (
    <span className={`action-icon ${className || ''}`}>
      <Svg>
        <path d="M4 7h16" />
        <path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
        <path d="M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7" />
        <path d="M10 11v6M14 11v6" />
      </Svg>
    </span>
  )
}

// פעמון — התראות
export function BellIcon({ className }) {
  return (
    <span className={`settings-icon ${className || ''}`}>
      <Svg>
        <path d="M6 9.6a6 6 0 1 1 12 0c0 3.8 1.6 5.4 2.1 5.9H3.9c.5-.5 2.1-2.1 2.1-5.9" />
        <path d="M10 19.4a2.2 2.2 0 0 0 4 0" />
      </Svg>
    </span>
  )
}

// מפתח — שינוי קוד אימות
export function KeyIcon({ className }) {
  return (
    <span className={`settings-icon ${className || ''}`}>
      <Svg>
        <circle cx="8" cy="12" r="4" />
        <path d="M12 12h8.5" />
        <path d="M17.5 12v3M20.5 12v2.2" />
      </Svg>
    </span>
  )
}

// מידע — אודות המערכת
export function InfoIcon({ className }) {
  return (
    <span className={`settings-icon ${className || ''}`}>
      <Svg>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 7.6h.01" strokeWidth="2.6" />
      </Svg>
    </span>
  )
}

// אדם — אווטאר פרופיל
export function PersonIcon({ className }) {
  return (
    <span className={`profile-avatar-icon ${className || ''}`}>
      <Svg>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
      </Svg>
    </span>
  )
}

// תאימות לאחור — שמות ישנים
export function Person() {
  return <PersonIcon />
}

export function Clock() {
  return <ClockIcon />
}

export function Calendar() {
  return <ShiftsIcon />
}

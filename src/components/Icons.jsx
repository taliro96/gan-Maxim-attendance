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

// לוח שנה עם X — "הזנת היעדרות"
export function CalendarXIcon({ className }) {
  return (
    <span className={`home-action-icon calendar-x-icon ${className || ''}`}>
      <Svg>
        <rect x="3.5" y="5" width="17" height="16" rx="3" />
        <path d="M3.5 10h17" />
        <path d="M8 3v4M16 3v4" />
        <path d="M9.6 15.2l4.8 4.8M14.4 15.2l-4.8 4.8" />
      </Svg>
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

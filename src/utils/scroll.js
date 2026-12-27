// גלילה לראש העמוד — רק במעבר אמיתי בין מסכים / חזרה למסך אחר
// (מעבר מסך, מעבר טאב, סגירת טופס עריכה וחזרה לרשימה).
// פעולות בתוך אותו מסך (מחיקת דיווח, סימון יום, עריכת שעות,
// סגירת פופאפ או גיליון) אינן קוראות לכאן — מיקום הגלילה נשמר.
// אותה נוסחה כמו ב-App.jsx — גלילה של החלון ושל שני האלמנטים,
// כדי שזה יעבוד גם כשהגלילה היא על ה-documentElement וגם על ה-body.
// לא נוגע בפיצוי ה-visualViewport (משתנה CSS נפרד), רק בגלילה.
export function scrollToTop() {
  window.scrollTo(0, 0)
  if (document.documentElement) document.documentElement.scrollTop = 0
  if (document.body) document.body.scrollTop = 0
}

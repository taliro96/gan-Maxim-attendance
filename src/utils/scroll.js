// גלילה לראש העמוד — כלל אוניברסלי: כל מעבר מסך וחזרה
// (טופס, פרטי עובדת, תלוש, גיליון יום, פופאפ) מחזיר לראש.
// אותה נוסחה כמו ב-App.jsx — גלילה של החלון ושל שני האלמנטים,
// כדי שזה יעבוד גם כשהגלילה היא על ה-documentElement וגם על ה-body.
// לא נוגע בפיצוי ה-visualViewport (משתנה CSS נפרד), רק בגלילה.
export function scrollToTop() {
  window.scrollTo(0, 0)
  if (document.documentElement) document.documentElement.scrollTop = 0
  if (document.body) document.body.scrollTop = 0
}

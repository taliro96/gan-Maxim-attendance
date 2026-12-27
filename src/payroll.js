// חישובי שכר לפי דיני 2026 — מנוע חישוב טהור (בלי React), כדי שאפשר
// יהיה לבדוק אותו ולייבא אותו גם מהמוקאפ וגם מהפרונט.
//
// מקורות: חוק הגנת השכר סעיף 24 + התוספת; שכר מינימום מ-1.4.2026;
// מדרגות מס הכנסה 2026; ביטוח לאומי + מס בריאות 2026; פנסיית חובה.
// מס הכנסה מחושב כאן כהערכה חודשית (בפועל החישוב שנתי/מצטבר) —
// התלוש מסומן בהתאם, ויש לאמת מול רואה חשבון / תוכנת שכר.

export const MIN_WAGE = { monthly: 6443.85, hourly: 35.4 }
export const CREDIT_POINT_MONTHLY = 242
export const NI_LOW_CEILING = 7703
export const NI_HIGH_CEILING = 51910

// מדרגות מס הכנסה חודשיות 2026 (בקירוב, לפי פרסומי רשות המסים).
export const TAX_BRACKETS = [
  { upTo: 7010, rate: 0.1 },
  { upTo: 10060, rate: 0.14 },
  { upTo: 19000, rate: 0.2 },
  { upTo: 25100, rate: 0.31 },
  { upTo: 46690, rate: 0.35 },
  { upTo: Infinity, rate: 0.47 },
]

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

// מס הכנסה ברוטו (לפני נקודות זיכוי וזיכוי פנסיה) לפי המדרגות.
export function bracketTax(gross) {
  let tax = 0
  let previousLimit = 0
  for (const bracket of TAX_BRACKETS) {
    const taxableInBracket = Math.min(Math.max(gross - previousLimit, 0), bracket.upTo - previousLimit)
    tax += taxableInBracket * bracket.rate
    previousLimit = bracket.upTo
    if (gross <= bracket.upTo) break
  }
  return round2(tax)
}

// פיצול שכר לפי שני תחומי הביטוח הלאומי (עד 7,703 ו-7,703–51,910).
function niSplit(gross) {
  const low = Math.min(Math.max(gross, 0), NI_LOW_CEILING)
  const high = Math.min(Math.max(gross - NI_LOW_CEILING, 0), NI_HIGH_CEILING - NI_LOW_CEILING)
  return { low, high }
}

// כל הניכויים מהעובדת, לפי שכר ברוטו חודשי.
export function computeDeductions({
  gross,
  creditPoints = 2.25,
  hishtalmut = false,
} = {}) {
  const safeGross = Math.max(0, round2(gross || 0))
  const points = Number(creditPoints) || 0

  // פנסיית חובה — עובדת 6%. זיכוי מס 35% מההפרשה נותן הנחה במס.
  const pensionEmployee = round2(safeGross * 0.06)
  const pensionCredit = round2(pensionEmployee * 0.35)
  const creditPointsValue = round2(points * CREDIT_POINT_MONTHLY)
  const taxBeforeCredits = bracketTax(safeGross)
  const incomeTax = Math.max(0, round2(taxBeforeCredits - creditPointsValue - pensionCredit))

  const { low, high } = niSplit(safeGross)
  // עובדת (18 עד גיל פרישה): עד 7,703 — ב"ל 1.04% + בריאות 3.23%;
  // מעל — ב"ל 7% + בריאות 5.17%; מעל 51,910 — אין.
  const nationalInsurance = round2(low * 0.0104 + high * 0.07)
  const healthInsurance = round2(low * 0.0323 + high * 0.0517)

  // קרן השתלמות — אופציונלי, עובדת 2.5%.
  const hishtalmutEmployee = hishtalmut ? round2(safeGross * 0.025) : 0

  const totalDeductions = round2(
    incomeTax + nationalInsurance + healthInsurance + pensionEmployee + hishtalmutEmployee,
  )
  const net = round2(safeGross - totalDeductions)

  return {
    gross: safeGross,
    // סכומים החייבים (כאן כולם = הברוטו, כי אין רכיבים פטורים).
    taxableForIncomeTax: safeGross,
    taxableForNationalInsurance: Math.min(safeGross, NI_HIGH_CEILING),
    taxableForPension: safeGross,
    pensionEmployee,
    pensionCredit,
    creditPoints: points,
    creditPointsValue,
    taxBeforeCredits,
    incomeTax,
    nationalInsurance,
    healthInsurance,
    hishtalmutEmployee,
    totalDeductions,
    net,
  }
}

// תשלומי המעסיק (עלות מעסיק — לא ניכוי מהעובדת).
export function computeEmployer({
  gross,
  severancePct = 6,
  hishtalmut = false,
} = {}) {
  const safeGross = Math.max(0, round2(gross || 0))
  const { low, high } = niSplit(safeGross)
  // מעסיק: פנסיה 6.5%, פיצויים (ברירת מחדל 6%), ביטוח לאומי מעסיק
  // 4.51% מופחת / 7.6% מלא, קרן השתלמות 7.5% אם מופעלת.
  const pensionEmployer = round2(safeGross * 0.065)
  const severance = round2(safeGross * (Number(severancePct) || 0) / 100)
  const employerNationalInsurance = round2(low * 0.0451 + high * 0.076)
  const hishtalmutEmployer = hishtalmut ? round2(safeGross * 0.075) : 0
  const totalEmployer = round2(
    pensionEmployer + severance + employerNationalInsurance + hishtalmutEmployer,
  )
  const totalCost = round2(safeGross + totalEmployer)

  return {
    pensionEmployer,
    severance,
    severancePct: Number(severancePct) || 0,
    employerNationalInsurance,
    hishtalmutEmployer,
    totalEmployer,
    totalCost,
  }
}

// =========================================================
// צבירת ימי חופשה ומחלה — לפי חוק חופשה שנתית וחוק דמי מחלה.
// חופשה: נצברת לפי ימי החופשה החודשיים שהוגדרו לעובדת
// (ברירת מחדל 1 יום בחודש = 12 ימים בשנה, המינימום לשבוע
// עבודה של 5 ימים). מחלה: 1.5 ימים לחודש, עד צבירה כוללת
// של 90 ימים לכל היותר.
// הצבירה היא לפי חודשי עבודה מלאים בלבד: חודש נספר רק אם
// תאריך היעד חל ביום החודש של תאריך התחלה או אחריו
// (למשל התחלה ב-15.9 — ב-10.10 עדיין 0 חודשים מלאים,
// ב-15.10 כבר חודש מלא אחד). ימי חופשה/מחלה שנוצלו מקוזזים
// מהצבירה; היתרה לעולם לא שלילית.
// =========================================================

// מספר חודשי עבודה מלאים מתאריך התחלה (ISO) עד תאריך יעד.
export function fullMonthsBetween(startDate, asOf = new Date()) {
  if (!startDate) return 0
  const start = new Date(`${startDate}T12:00:00`)
  const target = asOf instanceof Date ? asOf : new Date(`${asOf}T12:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(target.getTime())) return 0
  let months =
    (target.getFullYear() - start.getFullYear()) * 12 +
    (target.getMonth() - start.getMonth())
  if (target.getDate() < start.getDate()) months -= 1
  return Math.max(0, months)
}

// יתרת חופשה ומחלה מחושבת לעובדת, נכון לתאריך יעד.
// vacationUsed / sickUsed — סך ימי החופשה/מחלה שנוצלו עד כה
// (מכל ההיעדרויות שנרשמו, לא רק מהחודש הנוכחי).
export function computeBalances({
  startDate = '',
  vacationAccrualPerMonth = 1,
  vacationOpeningBalance = 0,
  sickOpeningBalance = 0,
  vacationUsed = 0,
  sickUsed = 0,
  asOf = new Date(),
} = {}) {
  const rate = Number(vacationAccrualPerMonth)
  const accrualRate = Number.isFinite(rate) && rate >= 0 ? rate : 1
  const openingVacation = Math.max(0, Number(vacationOpeningBalance) || 0)
  const openingSick = Math.max(0, Number(sickOpeningBalance) || 0)
  const fullMonths = fullMonthsBetween(startDate, asOf)
  const vacationAccrued = round2(fullMonths * accrualRate)
  const vacationBalance = Math.max(0, round2(openingVacation + vacationAccrued - (Number(vacationUsed) || 0)))
  // מחלה: צבירה 1.5 ימים לחודש, עד סך צבירה של 90 ימים
  // (יתרת פתיחה קיימת שמעל 90 לא מופחתת).
  const sickCap = Math.max(90, openingSick)
  const sickAccrued = round2(Math.min(openingSick + fullMonths * 1.5, sickCap) - openingSick)
  const sickBalance = Math.max(0, round2(openingSick + sickAccrued - (Number(sickUsed) || 0)))
  return {
    fullMonths,
    vacationAccrualPerMonth: accrualRate,
    vacationOpeningBalance: openingVacation,
    sickOpeningBalance: openingSick,
    vacationAccrued,
    sickAccrued,
    vacationUsed: Number(vacationUsed) || 0,
    sickUsed: Number(sickUsed) || 0,
    vacationBalance,
    sickBalance,
  }
}

// ותק בתאריך נתון: "X שנים ו-Y חודשים" (או "פחות מחודש").
export function seniorityText(startDate, asOf = new Date()) {
  if (!startDate) return '—'
  const start = new Date(`${startDate}T12:00:00`)
  if (Number.isNaN(start.getTime())) return '—'
  let months =
    (asOf.getFullYear() - start.getFullYear()) * 12 +
    (asOf.getMonth() - start.getMonth())
  if (asOf.getDate() < start.getDate()) months -= 1
  if (months < 0) return '—'
  if (months < 1) return 'פחות מחודש'
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (years === 0) return `${rest} ${rest === 1 ? 'חודש' : 'חודשים'}`
  if (rest === 0) return `${years} ${years === 1 ? 'שנה' : 'שנים'}`
  return `${years} ${years === 1 ? 'שנה' : 'שנים'} ו-${rest} ${rest === 1 ? 'חודש' : 'חודשים'}`
}

// תלוש מלא לעובדת לחודש נתון — מרכיב את כל הנתונים במקום אחד.
export function buildPayslip({
  employee,
  employer,
  month,
  monthSummary,
  ytd,
}) {
  const gross = round2(monthSummary?.pay || 0)
  const deductions = computeDeductions({
    gross,
    creditPoints: employee.creditPoints ?? 2.25,
    hishtalmut: Boolean(employee.hishtalmut),
  })
  const employerPart = computeEmployer({
    gross,
    severancePct: employee.severancePct ?? 6,
    hishtalmut: Boolean(employee.hishtalmut),
  })
  const monthEnd = new Date(
    Number(String(month).slice(0, 4)),
    Number(String(month).slice(5, 7)),
    0,
  )
  return {
    employeeId: employee.id,
    name: employee.name,
    idNumber: employee.idNumber || '',
    phone: employee.phone || '',
    payType: employee.payType,
    hourlyRate: employee.hourlyRate || null,
    monthlySalary: employee.monthlySalary || null,
    startDate: employee.startDate || '',
    seniority: seniorityText(employee.startDate, monthEnd),
    jobScopePercent: employee.jobScopePercent ?? 100,
    // היקף משרה נגזר מסוג השכר — שעתי = חלקית, חודשי קבוע = מלאה.
    // אין בחירה נפרדת של מלאה/חלקית בטופס העובדת.
    jobScope: employee.payType === 'monthly' ? 'משרה מלאה' : 'משרה חלקית',
    creditPoints: employee.creditPoints ?? 2.25,
    pensionFund: employee.pensionFund || '',
    hishtalmut: Boolean(employee.hishtalmut),
    month,
    daysWorked: monthSummary?.daysWorked || 0,
    totalHours: monthSummary?.totalHours || 0,
    totalMinutes: monthSummary?.totalMinutes || 0,
    vacationDays: monthSummary?.vacationDays || 0,
    sickDays: monthSummary?.sickDays || 0,
    vacationBalance: employee.vacationBalance ?? null,
    sickBalance: employee.sickBalance ?? null,
    gross,
    deductions,
    employer: employerPart,
    employerDetails: employer || null,
    ytd: ytd || null,
  }
}

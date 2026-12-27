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

// סוגי היעדרות — בדיוק שניים: חופשה ומחלה. אין סוג "לא בתשלום":
// יום בלי עבודה פשוט לא משולם (אין שעות = אין תשלום). יום חג הוא
// יום סגור בלוח השנה, לא סוג היעדרות — הוא בתשלום מעצם היותו
// סגור. הערך נשמר בעברית בנתונים.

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

// עיגול ל-4 ספרות — לשיעורי צבירה (למשל 1.5 × 0.6 = 0.9 בדיוק,
// לא 0.8999999999999999).
function round4(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000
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
// חופשה (שבוע עבודה של 5 ימים, א׳–ה׳): הזכאות השנתית לפי
// ותק אצל המעסיק (ימי עבודה): שנים 1–5: 12 ימים בשנה;
// שנה 6: 13; שנה 7: 15; שנה 8: 16; שנה 9: 17; שנה 10: 18;
// שנה 11: 19; שנה 12 ואילך: 20 (מקסימום). הצבירה החודשית
// = הזכאות השנתית / 12, לפי חודשי עבודה מלאים. עובדת חלקית
// (שעתית): באופן יחסי לימי העבודה השבועיים הרגילים שלה
// (ימי עבודה בשבוע / 5). יתרת פתיחה 0 לכולן — היתרות
// נצברות לפי החוק מתאריך ההתחלה בלבד.
// התקרה היא על הצבירה, לא על התצוגה: בכל חודש היתרה עולה
// בקצב החודשי עד הזכאות השנתית — ואז הצבירה נעצרת. כשנוצל
// יום חופשה, היתרה יורדת, והצבירה מתחדשת בחודש הבא.
// היתרה לעולם לא שלילית.
// מחלה: 1.5 ימים לחודש עבודה מלא, עד צבירה כוללת של 90
// ימים. חודש חלקי או משרה חלקית — באופן יחסי: ימי העבודה
// בפועל בחודש / 21⅔ × 1.5.
// הצבירה היא לפי חודשי עבודה מלאים בלבד: חודש נספר רק אם
// תאריך היעד חל ביום החודש של תאריך התחלה או אחריו
// (למשל התחלה ב-15.9 — ב-10.10 עדיין 0 חודשים מלאים,
// ב-15.10 כבר חודש מלא אחד). ימי חופשה/מחלה שנוצלו מקוזזים
// מהצבירה; היתרה לעולם לא שלילית.
// =========================================================

export const SICK_DAYS_PER_MONTH = 1.5
export const SICK_ACCRUAL_CAP = 90
// ימי עבודה בחודש מלא, בשבוע עבודה של 5 ימים (21 ושני שליש).
export const FULL_MONTH_WORKDAYS = 65 / 3

// שנות ותק מלאות מתאריך התחלה (ISO) עד תאריך יעד.
export function fullYearsBetween(startDate, asOf = new Date()) {
  if (!startDate) return 0
  const start = new Date(`${startDate}T12:00:00`)
  const target = asOf instanceof Date ? asOf : new Date(`${asOf}T12:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(target.getTime())) return 0
  let years = target.getFullYear() - start.getFullYear()
  if (
    target.getMonth() < start.getMonth() ||
    (target.getMonth() === start.getMonth() && target.getDate() < start.getDate())
  ) years -= 1
  return Math.max(0, years)
}

// זכאות חופשה שנתית (ימי עבודה) לפי ותק — חוק חופשה שנתית,
// שבוע עבודה של 5 ימים. בלי תאריך התחלה — המינימום, 12 ימים.
export function annualVacationEntitlement(startDate, asOf = new Date()) {
  const years = fullYearsBetween(startDate, asOf)
  if (years <= 4) return 12
  if (years === 5) return 13
  if (years === 6) return 15
  if (years === 7) return 16
  if (years === 8) return 17
  if (years === 9) return 18
  if (years === 10) return 19
  return 20
}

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

// יתרת חופשה ומחלה מחושבת לעובדת, נכון לתאריך יעד — לפי החוק.
// יתרת פתיחה 0 לכולן. vacationUsed / sickUsed — סך ימי
// החופשה/מחלה שנוצלו עד כה (מכל ההיעדרויות שנרשמו, לא רק
// מהחודש הנוכחי).
// weeklyWorkdays — ימי העבודה השבועיים הרגילים (מהמשמרות
// המתוכננות, או מימי עבודה בפועל); isPartTime — עובדת שעתית,
// שהצבירה שלה יחסית לימי השבוע (מתוך 5). partialMonthWorkdays —
// ימי עבודה בפועל בחודש היעד, כשהוא עוד לא חודש מלא (לצבירת
// מחלה יחסית); 0 כשהחודש כבר נספר כמלא.
// vacationUsedByMonth — פילוג ימי החופשה שנוצלו לפי חודש
// ({ 'YYYY-MM': ימים }); אם לא נמסר, כל הניצול מיוחס לחודש
// היעד (המקרה הבטוח: ניצול בחודש האחרון מוריד את היתרה).
export function computeBalances({
  startDate = '',
  vacationUsed = 0,
  sickUsed = 0,
  weeklyWorkdays = 5,
  weeklyWorkdaysSource = 'default',
  isPartTime = false,
  partialMonthWorkdays = 0,
  vacationUsedByMonth = null,
  asOf = new Date(),
} = {}) {
  const fullMonths = fullMonthsBetween(startDate, asOf)
  const annualEntitlement = annualVacationEntitlement(startDate, asOf)
  // עובדת חלקית: הצבירה יחסית לימי העבודה השבועיים הרגילים (מתוך 5).
  const weekDays = Math.min(5, Math.max(0, Number(weeklyWorkdays) || 0))
  const partTimeFactor = isPartTime ? weekDays / 5 : 1
  const vacationMonthlyRate = (annualEntitlement / 12) * partTimeFactor
  const vacationAccrued = round2(fullMonths * vacationMonthlyRate)
  // תקרה על הצבירה: יתרת החופשה מוגבלת לזכאות השנתית (לעובדת
  // חלקית — הזכאות השנתית היחסית). הסימולציה חודש־אחר־חודש:
  // בכל חודש היתרה עולה בקצב החודשי עד התקרה, ואז מופחתים
  // הימים שנוצלו באותו חודש (רצפה 0). כך ניצול יום מוריד את
  // היתרה גם כשהצבירה המצטברת מעל התקרה, והצבירה מתחדשת
  // בחודש הבא. חודש צובר רק כשהוא חודש עבודה מלא.
  const vacationCap = round2(annualEntitlement * partTimeFactor)
  const vacationBalance = round2(
    simulateVacationBalance({
      startDate,
      monthlyRate: vacationMonthlyRate,
      cap: vacationCap,
      usedByMonth: vacationUsedByMonth,
      usedTotal: Number(vacationUsed) || 0,
      asOf,
    }),
  )
  // מחלה: 1.5 ימים לחודש מלא (יחסי למשרה חלקית), ועוד החודש
  // החלקי הנוכחי — ימי עבודה בפועל בו / 21⅔ × 1.5, לכל היותר
  // כמו חודש מלא. סך הצבירה עד 90 ימים.
  const sickMonthlyRate = SICK_DAYS_PER_MONTH * partTimeFactor
  const partialSickAccrual = round2(
    Math.min(
      (Math.max(0, Number(partialMonthWorkdays) || 0) / FULL_MONTH_WORKDAYS) * SICK_DAYS_PER_MONTH,
      SICK_DAYS_PER_MONTH,
    ),
  )
  const sickCap = SICK_ACCRUAL_CAP
  const sickAccrued = round2(
    Math.min(fullMonths * sickMonthlyRate + partialSickAccrual, sickCap),
  )
  const sickBalance = Math.max(0, round2(sickAccrued - (Number(sickUsed) || 0)))
  return {
    fullMonths,
    annualVacationEntitlement: annualEntitlement,
    vacationMonthlyRate: round4(vacationMonthlyRate),
    sickMonthlyRate: round4(sickMonthlyRate),
    partTimeFactor: round4(partTimeFactor),
    weeklyWorkdays: weekDays,
    weeklyWorkdaysSource,
    vacationCap,
    sickCap,
    vacationAccrued,
    sickAccrued,
    vacationUsed: Number(vacationUsed) || 0,
    sickUsed: Number(sickUsed) || 0,
    vacationBalance,
    sickBalance,
  }
}

// סימולציית יתרת חופשה חודש־אחר־חודש, מתאריך ההתחלה עד תאריך
// היעד. בכל חודש: אם החודש הוא חודש עבודה מלא, היתרה עולה
// בקצב החודשי עד התקרה; אחר כך מופחתים הימים שנוצלו באותו
// חודש (רצפה 0). usedByMonth — פילוג הניצול לפי חודש; אם לא
// נמסר, כל הניצול מיוחס לחודש היעד.
function simulateVacationBalance({
  startDate,
  monthlyRate,
  cap,
  usedByMonth,
  usedTotal,
  asOf,
}) {
  const target = asOf instanceof Date ? asOf : new Date(`${asOf}T12:00:00`)
  if (Number.isNaN(target.getTime())) return 0
  const start = startDate ? new Date(`${startDate}T12:00:00`) : null
  if (start && Number.isNaN(start.getTime())) return 0
  const rate = Number(monthlyRate) || 0
  const limit = Number(cap) || 0
  if (rate <= 0 || limit <= 0) return 0
  // פילוג הניצול לפי חודש; בלי פילוג — הכול בחודש היעד.
  const used = {}
  if (usedByMonth && typeof usedByMonth === 'object') {
    for (const [key, value] of Object.entries(usedByMonth)) {
      if (/^\d{4}-\d{2}$/.test(key)) used[key] = Math.max(0, Number(value) || 0)
    }
  } else if (usedTotal > 0) {
    used[`${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`] = usedTotal
  }
  // חודש התחלה: החודש של תאריך ההתחלה (או החודש הנוכחי אם אין).
  const first = start
    ? new Date(start.getFullYear(), start.getMonth(), 1)
    : new Date(target.getFullYear(), target.getMonth(), 1)
  const last = new Date(target.getFullYear(), target.getMonth(), 1)
  let balance = 0
  let prevFullMonths = 0
  const cursor = new Date(first)
  while (cursor <= last) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
    // בחודש היעד לא צוברים מעבר לתאריך היעד עצמו.
    const effectiveEnd = monthEnd > target ? target : monthEnd
    const fullMonthsAtEnd = start ? fullMonthsBetween(startDate, effectiveEnd) : 0
    if (fullMonthsAtEnd > prevFullMonths) {
      balance = Math.min(balance + rate, limit)
      prevFullMonths = fullMonthsAtEnd
    }
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
    if (used[key]) balance = Math.max(0, balance - used[key])
    // עיגול ביניים — למנוע שגיאות ציפה (למשל 0.6 × 27).
    balance = Math.round((balance + Number.EPSILON) * 10000) / 10000
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return Math.max(0, balance)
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
    closedPaidDays: monthSummary?.closedPaidDays || 0,
    closedPay: monthSummary?.closedPay || 0,
    vacationBalance: employee.vacationBalance ?? null,
    sickBalance: employee.sickBalance ?? null,
    gross,
    deductions,
    employer: employerPart,
    employerDetails: employer || null,
    ytd: ytd || null,
  }
}

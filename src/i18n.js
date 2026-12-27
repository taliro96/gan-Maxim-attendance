// מערכת שפות לאפליקציית הנוכחות — עברית / Русский.
// השפה חלה רק על מסכי העובדות. מסכי הניהול של אלכס נשארים בעברית תמיד
// (App.jsx מחשב שפת תצוגה אפקטיבית: מנהל = 'he' תמיד).
// התלוש עצמו נשאר בעברית — הוא מסמך משפטי ישראלי.
// הבחירה נשמרת ב-localStorage (gan_lang) ונטענת בכל כניסה.

import { createContext, useContext } from 'react'
import { SYSTEM_PAID_TYPE } from './payroll.js'

export { SYSTEM_PAID_TYPE }

export const LANG_KEY = 'gan_lang'

export const LOCALES = { he: 'he-IL', ru: 'ru-RU' }

export const translations = {
  he: {
    appName: 'נוכחות צוות הגן',
    welcomeTitle: 'ברוכה הבאה',
    enterPin: 'הזיני את הקוד האישי שלך',
    pinCode: 'קוד PIN',
    personalCode: 'קוד אישי',
    connecting: 'מתחברת...',
    confirm: 'אישור',
    clear: 'נקה',
    wrongPin: 'קוד אישי שגוי',
    cannotConnect: 'לא ניתן להתחבר לשרת',
    cannotConnectNow: 'לא ניתן להתחבר לשרת כרגע.',
    sessionExpired: 'החיבור פג. התחברי מחדש.',
    statusLoadError: 'לא ניתן לטעון את מצב הנוכחות',
    alreadyStarted: 'כבר התחלת עבודה היום',
    alreadyStartedTitle: 'כבר התחלת עבודה',
    cannotStartWorkTitle: 'לא ניתן להתחיל עבודה',
    cannotStartWork: 'לא ניתן להתחיל את העבודה.',
    noWorkSaturday: 'בשבת לא עובדים — הגן סגור',
    noWorkClosedDay: 'ביום סגור לא עובדים — הגן סגור',
    noOpenShift: 'לא נמצאה התחלת עבודה פתוחה',
    cannotEndWork: 'לא ניתן לסיים את העבודה',
    absenceSaved: 'ההיעדרות נשמרה בהצלחה ✓',
    reportSaved: 'הדיווח נשמר בהצלחה ✓',
    yourStartTimeToday: 'שעת ההתחלה שלך היום:',
    gotIt: 'הבנתי',
    helloName: 'שלום, {name} 👋',
    attendanceInOnePlace: 'הנוכחות שלך במקום אחד',
    starting: 'מתחילה…',
    ending: 'מסיים…',
    startWork: 'התחל עבודה',
    startedWork: 'התחלת עבודה',
    endWork: 'סיום עבודה',
    markWorkedButton: 'סימון נוכחות',
    marking: 'מסמנת…',
    markedToday: 'סומן שעבדת היום ✓',
    markWorkDay: 'סימון יום עבודה',
    markShort: '＋ סמן',
    markingWorkDay: 'מסמנת…',
    alreadyReportedDay: 'כבר קיים דיווח ליום הזה',
    cannotMarkFuture: 'לא ניתן לסמן יום עתידי',
    reportDeleted: 'הדיווח נמחק ✓',
    unmarkWorked: 'ביטול הסימון',
    unmarking: 'מבטלת סימון…',
    markedWorkLabel: 'נוכחות סומנה ✓',
    legendMarked: 'נוכחות סומנה',
    cannotMarkWork: 'לא ניתן לסמן נוכחות',
    alreadyMarked: 'כבר סימנת נוכחות היום',
    globalNoHours: 'עובדת בשכר חודשי קבוע לא מזינה שעות',
    saturdayClosedNoteGlobal: 'היום שבת — הגן סגור, לא ניתן לסמן נוכחות',
    closedDayNoteGlobal: 'היום יום סגור — הגן סגור, לא ניתן לסמן נוכחות',
    saturdayClosedNote: 'היום שבת — הגן סגור, לא ניתן להתחיל עבודה',
    closedDayNote: 'היום יום סגור — הגן סגור, לא ניתן להתחיל עבודה',
    enterHours: 'הזנת שעות',
    enterAbsence: 'הזנת היעדרות',
    myShifts: 'המשמרות שלי',
    summaryOf: 'סיכום {month}',
    workDays: 'ימי עבודה',
    workHours: 'שעות עבודה',
    vacationDays: 'ימי חופשה',
    sickDays: 'ימי מחלה',
    monthlyCalendar: 'לוח נוכחות חודשי',
    prevMonth: 'חודש קודם',
    nextMonth: 'חודש הבא',
    closed: 'סגור',
    legendAttendance: 'נוכחות',
    legendVacation: 'חופשה',
    legendSick: 'מחלה',
    legendSystemPaid: 'בתשלום על חשבון המערכת',
    legendSaturday: 'שבת',
    legendNoReport: 'ללא דיווח',
    legendClosedDay: 'יום סגור',
    loadingHistory: 'טוענת את נתוני ההיסטוריה…',
    noRecordsFromServer: 'לא התקבלו רשומות מהשרת',
    cannotLoadCalendar: 'לא ניתן לטעון את נתוני הלוח',
    fillDateStartEnd: 'יש למלא תאריך, שעת התחלה ושעת סיום',
    fillAbsenceDetails: 'יש למלא את פרטי ההיעדרות',
    endAfterStart: 'תאריך הסיום חייב להיות אחרי תאריך ההתחלה',
    noWorkSaturdaySave: 'בשבת לא עובדים — לא ניתן לשמור שעות עבודה',
    noWorkSaturdayDate: 'בשבת לא עובדים — לא ניתן לשמור שעות עבודה לתאריך הזה',
    closedDaySave: 'ביום סגור לא עובדים — לא ניתן לשמור שעות עבודה',
    closedDayDate: 'ביום סגור לא עובדים — לא ניתן לשמור שעות עבודה לתאריך הזה',
    cannotSaveReport: 'לא ניתן לשמור את הדיווח',
    reportNotFound: 'הדיווח כבר לא קיים בגיליון.',
    cannotDeleteReport: 'לא ניתן למחוק את הדיווח כרגע.',
    deleteReportTitle: 'למחוק את הדיווח?',
    deleteWarning: 'הדיווח יימחק מהגיליון ולא יופיע יותר בלוח השנה.',
    confirmDelete: 'כן, למחוק',
    deleting: 'מוחקת…',
    noReportToday: 'אין דיווח ליום הזה',
    addReportToday: 'הוספת דיווח ליום הזה',
    saturdayDayNote: 'בשבת הגן סגור — ניתן לדווח היעדרות, אך לא שעות עבודה',
    closedDayDayNote: 'ביום סגור הגן סגור — ניתן לדווח היעדרות, אך לא שעות עבודה',
    addHours: '＋ שעות עבודה',
    addAbsence: '＋ היעדרות',
    editReport: 'עריכת דיווח',
    addReport: 'הוספת דיווח',
    notePlaceholder: 'הערה (אופציונלי)',
    notePlaceholderIfNeeded: 'אם צריך, הוסיפי הערה',
    absenceTypeLabel: 'סוג היעדרות',
    vacation: 'חופשה',
    sick: 'מחלה',
    systemPaid: 'בתשלום על חשבון המערכת',
    systemPaidShort: 'ימי מערכת',
    absence: 'היעדרות',
    attendance: 'נוכחות',
    cancel: 'ביטול',
    save: 'שמירה',
    saving: 'שומרת…',
    back: 'חזרה',
    close: 'סגירה',
    edit: 'עריכה',
    delete: 'מחיקה',
    date: 'תאריך',
    note: 'הערה',
    noteForgottenCheckout: 'חסרה שעת יציאה',
    confirmMonthTitle: 'אישור שעות חודשיות',
    confirmMonthBanner: 'נותר לאשר את שעות {month}',
    confirmMonthReview: 'בדקי את הסיכום למעלה. אם משהו לא נכון — תקני את הדיווחים ואז אשרי.',
    confirmHoursButton: 'אני מאשרת את השעות',
    confirmingHours: 'מאשרת…',
    hoursConfirmedTitle: 'השעות אושרו וננעלו ✓',
    confirmDaysTitle: 'אישור ימי עבודה',
    confirmDaysBanner: 'נותר לאשר את ימי {month}',
    confirmDaysReview: 'בדקי את הימים למטה. אם משהו לא נכון — תקני את הדיווחים ואז אשרי.',
    confirmDaysButton: 'אני מאשרת את הימים',
    confirmPageOf: 'עמוד {page} מתוך {total}',
    prevPage: 'עמוד קודם',
    nextPage: 'עמוד הבא',
    daysConfirmedTitle: 'הימים אושרו וננעלו ✓',
    confirmedOn: 'אושר ב־{date}',
    pendingConfirmation: 'ממתין לאישור',
    confirmedStatus: 'אושר',
    viewAndConfirm: 'לצפייה ואישור',
    cannotConfirmHours: 'לא ניתן לאשר את השעות',
    cannotLoadConfirmations: 'לא ניתן לטעון את מצב האישור',
    monthNotClosed: 'אפשר לאשר רק חודש שהסתיים',
    monthLockedNote: 'החודש אושר וננעל — לשינויים פני למנהל',
    monthLockedError: 'החודש נעול לאחר אישור — רק המנהל יכול לפתוח אותו',
    unlockMonth: 'פתיחת נעילה',
    unlockingMonth: 'פותחת נעילה…',
    cannotUnlockMonth: 'לא ניתן לפתוח את הנעילה',
    monthUnlocked: 'הנעילה נפתחה — יש לאשר את החודש מחדש',
    auditHistory: 'היסטוריית שינויים',
    auditEmpty: 'אין שינויים מתועדים',
    auditAllEmployees: 'כל העובדות',
    auditAllMonths: 'כל החודשים',
    auditCannotLoad: 'לא ניתן לטעון את היסטוריית השינויים',
    auditManager: 'מנהל',
    start: 'התחלה',
    end: 'סיום',
    startTime: 'שעת התחלה',
    endTime: 'שעת סיום',
    total: 'סה״כ',
    period: 'תקופה',
    fromDate: 'מתאריך',
    toDate: 'עד תאריך',
    hours: 'שעות',
    history: 'היסטוריה',
    historyFilters: 'סינון היסטוריה',
    historyPages: 'עמודי היסטוריה',
    recordType: 'סוג רשומה',
    all: 'הכול',
    chooseMonth: 'בחירת חודש',
    allMonths: 'כל החודשים',
    clearMonth: 'ניקוי חודש',
    loading: 'טוענת...',
    cannotLoadHistory: 'לא ניתן לטעון את ההיסטוריה',
    noRecords: 'אין רשומות להצגה',
    tryOtherFilter: 'נסי לבחור חודש או סוג רשומה אחר.',
    cannotSaveChanges: 'לא ניתן לשמור את השינויים',
    saveChanges: 'שמירת שינויים',
    editAbsenceRecord: 'עריכת רשומת היעדרות',
    editAttendanceRecord: 'עריכת רשומת נוכחות',
    pageOf: 'עמוד {page} מתוך {total}',
    prev: '‹ הקודם',
    next: 'הבא ›',
    recordOne: 'רשומה',
    recordFew: 'רשומות',
    recordMany: 'רשומות',
    dayOne: 'יום',
    dayFew: 'ימים',
    dayMany: 'ימים',
    myShiftsSubtitle: 'המשמרות המתוכננות שלך לשבוע הנבחר',
    loadingShifts: 'טוענת את המשמרות…',
    cannotLoadShifts: 'לא ניתן לטעון את המשמרות',
    thisWeek: 'השבוע',
    nextWeek: 'שבוע הבא',
    prevWeek: 'שבוע קודם',
    weekLabel: 'שבוע {range}',
    currentWeek: 'השבוע הנוכחי',
    noShift: 'אין משמרת',
    noShiftsWeekend: 'בשישי ובשבת הגן סגור — אין משמרות מתוכננות.',
    kindFull: 'מלאה',
    kindMorning: 'בוקר',
    kindAfternoon: 'צהריים',
    myProfile: 'הפרופיל שלי',
    changePin: 'שינוי קוד אימות',
    about: 'אודות המערכת',
    logout: '⇥ התנתקות',
    language: 'שפה',
    version: 'גרסה',
    appNameLabel: 'שם האפליקציה',
    kindergarten: 'הגן',
    kindergartenName: 'גן מקסים',
    slogan: 'בית שטוב לגדול בו',
    aboutText: 'אפליקציית נוכחות לצוות הגן: כניסה ויציאה לעבודה, הזנת שעות ידנית, דיווח היעדרות, צפייה במשמרות המתוכננות וסיכום חודשי — ולמנהל גם תכנון משמרות, מעקב נוכחות וניהול משכורות.',
    wrongCurrentPin: 'הקוד הנוכחי שגוי',
    pinMustBe4: 'הקוד החדש חייב להיות 4 ספרות',
    pinInUse: 'הקוד החדש כבר בשימוש על ידי עובדת אחרת',
    cannotChangePin: 'לא ניתן לשנות את הקוד',
    enterCurrentPin: 'יש להזין את הקוד הנוכחי (4 ספרות)',
    pinsDontMatch: 'הקוד החדש והאישור לא תואמים',
    pinSameAsCurrent: 'הקוד החדש זהה לקוד הנוכחי',
    newPinNote: 'הקוד החדש ישמש לכניסה הבאה לאפליקציה.',
    pinChanged: 'הקוד הוחלף בהצלחה ✓',
    useNewPinNext: 'בכניסה הבאה יש להשתמש בקוד החדש.',
    backToProfile: 'חזרה לפרופיל',
    currentPin: 'קוד נוכחי',
    newPin: 'קוד חדש (4 ספרות)',
    confirmNewPin: 'אישור קוד חדש',
    saveNewPin: 'שמירת הקוד החדש',
    notesOptional: 'הערות (לא חובה)',
    saveAbsence: 'שמירת היעדרות',
    startedWorkSuccess: 'התחלת עבודה בהצלחה!',
    breakTitle: 'הפסקה',
    backHome: 'חזרה למסך הבית',
    tapToEndDay: 'לחצי לסיום יום העבודה',
    endTimeSavedNote: 'שעת סיום תישמר במערכת',
    tapToStartBreak: 'לחצי כדי להתחיל הפסקה',
    startBreak: 'התחל הפסקה',
    endBreak: 'סיום הפסקה',
    thanksForToday: 'תודה על היום!',
    seeYouTomorrow: 'נפגש מחר 🌸',
    endWorkLabel: 'סיום עבודה:',
    absenceReport: 'דיווח היעדרות',
    manualHoursReport: 'דיווח שעות ידני',
    entryTime: 'שעת כניסה',
    exitTime: 'שעת יציאה',
    profile: 'פרופיל',
    logoAlt: 'לוגו הגן',
  },
  ru: {
    appName: 'Посещаемость персонала сада',
    welcomeTitle: 'Добро пожаловать',
    enterPin: 'Введите свой личный код',
    pinCode: 'PIN-код',
    personalCode: 'Личный код',
    connecting: 'Вход…',
    confirm: 'Подтвердить',
    clear: 'Очистить',
    wrongPin: 'Неверный личный код',
    cannotConnect: 'Не удаётся подключиться к серверу',
    cannotConnectNow: 'Не удаётся подключиться к серверу.',
    sessionExpired: 'Сеанс истёк. Войдите снова.',
    statusLoadError: 'Не удаётся загрузить статус посещаемости',
    alreadyStarted: 'Вы уже начали работу сегодня',
    alreadyStartedTitle: 'Работа уже начата',
    cannotStartWorkTitle: 'Не удаётся начать работу',
    cannotStartWork: 'Не удаётся начать работу.',
    noWorkSaturday: 'В субботу не работаем — сад закрыт',
    noWorkClosedDay: 'В закрытый день не работаем — сад закрыт',
    noOpenShift: 'Не найдено начатой смены',
    cannotEndWork: 'Не удаётся завершить работу',
    absenceSaved: 'Отсутствие успешно сохранено ✓',
    reportSaved: 'Запись успешно сохранена ✓',
    yourStartTimeToday: 'Время вашего начала сегодня:',
    gotIt: 'Понятно',
    helloName: 'Здравствуйте, {name} 👋',
    attendanceInOnePlace: 'Ваша посещаемость — в одном месте',
    starting: 'Начинаю…',
    ending: 'Завершаю…',
    startWork: 'Начать работу',
    startedWork: 'Начало работы',
    endWork: 'Завершить работу',
    markWorkedButton: 'Отметить присутствие',
    marking: 'Отмечаю…',
    markedToday: 'Присутствие отмечено ✓',
    markWorkDay: 'Отметить рабочий день',
    markShort: '+ Отметить',
    markingWorkDay: 'Отмечаю…',
    alreadyReportedDay: 'За этот день уже есть запись',
    cannotMarkFuture: 'Нельзя отметить будущий день',
    reportDeleted: 'Запись удалена ✓',
    unmarkWorked: 'Отменить отметку',
    unmarking: 'Отмена отметки…',
    markedWorkLabel: 'Присутствие отмечено ✓',
    legendMarked: 'Присутствие отмечено',
    cannotMarkWork: 'Не удаётся отметить присутствие',
    alreadyMarked: 'Вы уже отметили присутствие сегодня',
    globalNoHours: 'Сотрудница с фиксированной зарплатой не вводит часы',
    saturdayClosedNoteGlobal: 'Сегодня суббота — сад закрыт, отметить присутствие нельзя',
    closedDayNoteGlobal: 'Сегодня сад закрыт, отметить присутствие нельзя',
    saturdayClosedNote: 'Сегодня суббота — сад закрыт, начать работу нельзя',
    closedDayNote: 'Сегодня сад закрыт, начать работу нельзя',
    enterHours: 'Ввод часов',
    enterAbsence: 'Отсутствие',
    myShifts: 'Мои смены',
    summaryOf: 'Итоги: {month}',
    workDays: 'Рабочие дни',
    workHours: 'Рабочие часы',
    vacationDays: 'Дни отпуска',
    sickDays: 'Дни болезни',
    monthlyCalendar: 'Календарь посещаемости на месяц',
    prevMonth: 'Предыдущий месяц',
    nextMonth: 'Следующий месяц',
    closed: 'Закрыто',
    legendAttendance: 'Присутствие',
    legendVacation: 'Отпуск',
    legendSick: 'Болезнь',
    legendSystemPaid: 'Оплачиваемый день',
    legendSaturday: 'Суббота',
    legendNoReport: 'Нет записи',
    legendClosedDay: 'Закрытый день',
    loadingHistory: 'Загрузка истории…',
    noRecordsFromServer: 'С сервера не получено записей',
    cannotLoadCalendar: 'Не удаётся загрузить данные календаря',
    fillDateStartEnd: 'Заполните дату, время начала и время окончания',
    fillAbsenceDetails: 'Заполните данные об отсутствии',
    endAfterStart: 'Дата окончания должна быть позже даты начала',
    noWorkSaturdaySave: 'В субботу не работаем — нельзя сохранить рабочие часы',
    noWorkSaturdayDate: 'В субботу не работаем — нельзя сохранить рабочие часы на эту дату',
    closedDaySave: 'В закрытый день не работаем — нельзя сохранить рабочие часы',
    closedDayDate: 'В этот день сад закрыт — нельзя сохранить рабочие часы на эту дату',
    cannotSaveReport: 'Не удаётся сохранить запись',
    reportNotFound: 'Запись больше не существует.',
    cannotDeleteReport: 'Не удаётся удалить запись.',
    deleteReportTitle: 'Удалить запись?',
    deleteWarning: 'Запись будет удалена и больше не появится в календаре.',
    confirmDelete: 'Да, удалить',
    deleting: 'Удаление…',
    noReportToday: 'Нет записей за этот день',
    addReportToday: 'Добавить запись за этот день',
    saturdayDayNote: 'В субботу сад закрыт — можно сообщить об отсутствии, но не о рабочих часах',
    closedDayDayNote: 'В этот день сад закрыт — можно сообщить об отсутствии, но не о рабочих часах',
    addHours: '+ Часы работы',
    addAbsence: '+ Отсутствие',
    editReport: 'Редактирование записи',
    addReport: 'Новая запись',
    notePlaceholder: 'Примечание (необязательно)',
    notePlaceholderIfNeeded: 'При необходимости добавьте примечание',
    absenceTypeLabel: 'Тип отсутствия',
    vacation: 'Отпуск',
    sick: 'Болезнь',
    systemPaid: 'Оплачиваемый день (за счёт системы)',
    systemPaidShort: 'Дни системы',
    absence: 'Отсутствие',
    attendance: 'Присутствие',
    cancel: 'Отмена',
    save: 'Сохранить',
    saving: 'Сохранение…',
    back: 'Назад',
    close: 'Закрыть',
    edit: 'Изменить',
    delete: 'Удалить',
    date: 'Дата',
    note: 'Примечание',
    noteForgottenCheckout: 'Время выхода не указано',
    confirmMonthTitle: 'Подтверждение часов за месяц',
    confirmMonthBanner: 'Осталось подтвердить часы за {month}',
    confirmMonthReview: 'Проверьте итоги выше. Если что-то неверно — исправьте записи, а затем подтвердите.',
    confirmHoursButton: 'Подтверждаю часы',
    confirmingHours: 'Подтверждение…',
    hoursConfirmedTitle: 'Часы подтверждены и заблокированы ✓',
    confirmDaysTitle: 'Подтверждение рабочих дней',
    confirmDaysBanner: 'Осталось подтвердить дни за {month}',
    confirmDaysReview: 'Проверьте дни ниже. Если что-то неверно — исправьте записи, а затем подтвердите.',
    confirmDaysButton: 'Подтверждаю дни',
    confirmPageOf: 'Страница {page} из {total}',
    prevPage: 'Предыдущая страница',
    nextPage: 'Следующая страница',
    daysConfirmedTitle: 'Дни подтверждены и заблокированы ✓',
    confirmedOn: 'Подтверждено {date}',
    pendingConfirmation: 'Ожидает подтверждения',
    confirmedStatus: 'Подтверждено',
    viewAndConfirm: 'Просмотреть и подтвердить',
    cannotConfirmHours: 'Не удаётся подтвердить часы',
    cannotLoadConfirmations: 'Не удаётся загрузить статус подтверждения',
    monthNotClosed: 'Подтверждать можно только завершившийся месяц',
    monthLockedNote: 'Месяц подтверждён и заблокирован — для изменений обратитесь к руководителю',
    monthLockedError: 'Месяц заблокирован после подтверждения — разблокировать его может только руководитель',
    unlockMonth: 'Разблокировать',
    unlockingMonth: 'Разблокировка…',
    cannotUnlockMonth: 'Не удаётся разблокировать месяц',
    monthUnlocked: 'Блокировка снята — месяц нужно подтвердить заново',
    auditHistory: 'История изменений',
    auditEmpty: 'Нет записанных изменений',
    auditAllEmployees: 'Все сотрудницы',
    auditAllMonths: 'Все месяцы',
    auditCannotLoad: 'Не удаётся загрузить историю изменений',
    auditManager: 'Руководитель',
    start: 'Начало',
    end: 'Окончание',
    startTime: 'Время начала',
    endTime: 'Время окончания',
    total: 'Итого',
    period: 'Период',
    fromDate: 'С даты',
    toDate: 'По дату',
    hours: 'ч.',
    history: 'История',
    historyFilters: 'Фильтр истории',
    historyPages: 'Страницы истории',
    recordType: 'Тип записи',
    all: 'Все',
    chooseMonth: 'Выбор месяца',
    allMonths: 'Все месяцы',
    clearMonth: 'Очистить месяц',
    loading: 'Загрузка…',
    cannotLoadHistory: 'Не удаётся загрузить историю',
    noRecords: 'Нет записей для показа',
    tryOtherFilter: 'Попробуйте выбрать другой месяц или тип записи.',
    cannotSaveChanges: 'Не удаётся сохранить изменения',
    saveChanges: 'Сохранить изменения',
    editAbsenceRecord: 'Редактирование записи об отсутствии',
    editAttendanceRecord: 'Редактирование записи о присутствии',
    pageOf: 'Страница {page} из {total}',
    prev: '‹ Назад',
    next: 'Далее ›',
    recordOne: 'запись',
    recordFew: 'записи',
    recordMany: 'записей',
    dayOne: 'день',
    dayFew: 'дня',
    dayMany: 'дней',
    myShiftsSubtitle: 'Ваши запланированные смены на выбранную неделю',
    loadingShifts: 'Загрузка смен…',
    cannotLoadShifts: 'Не удаётся загрузить смены',
    thisWeek: 'Эта неделя',
    nextWeek: 'Следующая неделя',
    prevWeek: 'Предыдущая неделя',
    weekLabel: 'Неделя {range}',
    currentWeek: 'Текущая неделя',
    noShift: 'Нет смены',
    noShiftsWeekend: 'В пятницу и субботу сад закрыт — запланированных смен нет.',
    kindFull: 'Полная',
    kindMorning: 'Утренняя',
    kindAfternoon: 'Дневная',
    myProfile: 'Мой профиль',
    changePin: 'Сменить код доступа',
    about: 'О приложении',
    logout: '⇥ Выйти',
    language: 'Язык',
    version: 'Версия',
    appNameLabel: 'Название приложения',
    kindergarten: 'Сад',
    kindergartenName: 'גן מקסים',
    slogan: 'Дом, где хорошо расти',
    aboutText: 'Приложение для учёта посещаемости персонала сада: отметка прихода и ухода, ручной ввод часов, сообщения об отсутствии, просмотр запланированных смен и итоги месяца — а для руководителя также планирование смен, контроль посещаемости и расчёт зарплат.',
    wrongCurrentPin: 'Текущий код неверен',
    pinMustBe4: 'Новый код должен состоять из 4 цифр',
    pinInUse: 'Новый код уже используется другой сотрудницей',
    cannotChangePin: 'Не удаётся сменить код',
    enterCurrentPin: 'Введите текущий код (4 цифры)',
    pinsDontMatch: 'Новый код и подтверждение не совпадают',
    pinSameAsCurrent: 'Новый код совпадает с текущим',
    newPinNote: 'Новый код будет использоваться для следующего входа в приложение.',
    pinChanged: 'Код успешно изменён ✓',
    useNewPinNext: 'При следующем входе используйте новый код.',
    backToProfile: 'Вернуться в профиль',
    currentPin: 'Текущий код',
    newPin: 'Новый код (4 цифры)',
    confirmNewPin: 'Подтверждение нового кода',
    saveNewPin: 'Сохранить новый код',
    notesOptional: 'Примечания (необязательно)',
    saveAbsence: 'Сохранить отсутствие',
    startedWorkSuccess: 'Работа успешно начата!',
    breakTitle: 'Перерыв',
    backHome: 'Вернуться на главную',
    tapToEndDay: 'Нажмите, чтобы завершить рабочий день',
    endTimeSavedNote: 'Время окончания будет сохранено в системе',
    tapToStartBreak: 'Нажмите, чтобы начать перерыв',
    startBreak: 'Начать перерыв',
    endBreak: 'Завершить перерыв',
    thanksForToday: 'Спасибо за сегодняшний день!',
    seeYouTomorrow: 'До завтра 🌸',
    endWorkLabel: 'Окончание работы:',
    absenceReport: 'Сообщение об отсутствии',
    manualHoursReport: 'Ручной ввод часов',
    entryTime: 'Время прихода',
    exitTime: 'Время ухода',
    profile: 'Профиль',
    logoAlt: 'Логотип сада',
  },
}

// שמות ימי השבוע לקלנדר — ראשון ראשון בשני הכיוונים.
export const WEEKDAY_SHORT = {
  he: ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
}

export const WEEKDAY_LONG = {
  he: ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
}

export function localeFor(lang) {
  return LOCALES[lang] || LOCALES.he
}

export function createTranslator(lang) {
  const dict = translations[lang] || translations.he
  const fallback = translations.he
  return function t(key, vars) {
    let value = dict[key] ?? fallback[key] ?? key
    if (vars) {
      for (const [name, val] of Object.entries(vars)) {
        value = String(value).split(`{${name}}`).join(String(val))
      }
    }
    return value
  }
}

// רבים: forms = [יחיד, זוג/מעט, רבים]. בעברית: 1 = יחיד, אחרת = רבים.
// ברוסית: 1, 21, 31... = יחיד; 2-4, 22-24... = מעט; אחרת = רבים.
export function countWord(n, forms, lang) {
  const num = Number(n) || 0
  if (lang === 'he') return num === 1 ? forms[0] : forms[1]
  const mod10 = num % 10
  const mod100 = num % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}

export function getInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'he' || saved === 'ru') return saved
  } catch {}
  return 'he'
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {}
}

export function fmtMonthYear(date, lang) {
  return new Intl.DateTimeFormat(localeFor(lang), { month: 'long', year: 'numeric' }).format(date)
}

export function fmtFullDate(date, lang) {
  return new Intl.DateTimeFormat(localeFor(lang), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(date)
}

export function fmtDayMonth(date, lang) {
  return new Intl.DateTimeFormat(localeFor(lang), { day: 'numeric', month: 'numeric' }).format(date)
}

export function fmtDayMonthLong(date, lang) {
  return new Intl.DateTimeFormat(localeFor(lang), { day: 'numeric', month: 'long' }).format(date)
}

export function fmtTime(date, lang) {
  return new Intl.DateTimeFormat(localeFor(lang), { hour: '2-digit', minute: '2-digit' }).format(date)
}

// תאריך ISO (YYYY-MM-DD) לתצוגה: עברית DD/MM/YYYY, רוסית DD.MM.YYYY
export function fmtShortDate(iso, lang) {
  if (!iso) return '—'
  const match = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return String(iso)
  return lang === 'ru' ? `${match[3]}.${match[2]}.${match[1]}` : `${match[3]}/${match[2]}/${match[1]}`
}

// תווית תצוגה לסוג היעדרות כפי שהוא נשמר בנתונים
// ('מחלה'/'חופשה'/'בתשלום על חשבון המערכת').
// הערך עצמו נשאר בעברית בנתונים — רק התצוגה מתורגמת.
// ערכים ישנים ('היעדרות', 'אחר') מוצגים כתשלום על חשבון
// המערכת — זה אותו סוג, בשמו הישן.
export function absenceTypeLabel(value, t) {
  if (value === 'מחלה') return t('sick')
  if (value === 'חופשה') return t('vacation')
  if (value === SYSTEM_PAID_TYPE || value === 'היעדרות' || value === 'אחר') return t('systemPaid')
  return t('absence')
}

// תצוגה של הערה: הערות מערכתיות (שנוצרות על ידי האפליקציה או נתוני
// הדמו) מתורגמות לפי השפה; הערות חופשיות שהעובדת הקלידה בעצמה נשארות
// בדיוק כפי שהוקלדו, באיזו שפה שהוקלדו. המיפוי כאן לפי הטקסט השמור
// מכסה גם רשומות שכבר נשמרו (למשל ב-localStorage) עם הטקסט העברי.
const SYSTEM_NOTES = {
  // הנוסח הישן — נשמר כדי שרשומות שכבר נשמרו (למשל ב-localStorage)
  // עם הטקסט העברי הישן יוצגו גם הן בנוסח החדש, בשפת התצוגה.
  'נשכחה יציאה — הוזן ידנית': 'noteForgottenCheckout',
  'חסרה שעת יציאה': 'noteForgottenCheckout',
}

export function displayNote(note, t) {
  if (!note) return note
  const key = SYSTEM_NOTES[String(note).trim()]
  return key ? t(key) : note
}

export const LanguageContext = createContext({
  lang: 'he',
  setLang: () => {},
  t: createTranslator('he'),
})

export function useLang() {
  return useContext(LanguageContext)
}

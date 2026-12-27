import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api'
import { clearSession, getSession, saveSession } from './utils/storage'
import { scrollToTop } from './utils/scroll'
import {
  LANG_KEY,
  LanguageContext,
  createTranslator,
  fmtTime,
  getInitialLang,
  saveLang,
} from './i18n'

import Welcome from './components/Welcome'
import Home from './components/Home'
import Working from './components/Working'
import Break from './components/Break'
import EndWork from './components/EndWork'
import History from './components/History'
import LeaveRequest from './components/LeaveRequest'
import Profile from './components/Profile'
import MyShifts from './components/MyShifts'
import ManagerHome from './components/ManagerHome'
import About from './components/About'
import ChangePin from './components/ChangePin'

const STATUS_CACHE_KEY = 'gan_today_status'

function getCachedStatus(employeeId) {
  try {
    const cached = JSON.parse(localStorage.getItem(STATUS_CACHE_KEY) || 'null')
    if (cached?.employeeId === employeeId) return cached.status || null
  } catch {}
  return null
}

function cacheStatus(employeeId, status) {
  try {
    localStorage.setItem(
      STATUS_CACHE_KEY,
      JSON.stringify({ employeeId, status }),
    )
  } catch {}
}

export default function App() {
  const saved = getSession()
  const cachedStatus = saved?.employeeId
    ? getCachedStatus(saved.employeeId)
    : null

  const [session, setSession] = useState(saved)
  const [screen, setScreen] = useState(
    saved ? (saved.role === 'manager' ? 'manager' : 'home') : 'welcome',
  )
  const [status, setStatus] = useState(cachedStatus)
  const [statusLoading, setStatusLoading] = useState(Boolean(saved && !cachedStatus))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [shiftsReturn, setShiftsReturn] = useState('home')
  const statusRequestRef = useRef(0)

  // שפת התצוגה (עברית / רוסית) — חלה רק על מסכי העובדות.
  // מסכי הניהול של אלכס נשארים בעברית תמיד.
  const [lang, setLangState] = useState(getInitialLang)
  const effLang = session?.role === 'manager' ? 'he' : lang
  const t = useMemo(() => createTranslator(effLang), [effLang])

  function setLang(next) {
    if (next !== 'he' && next !== 'ru') return
    setLangState(next)
    saveLang(next)
  }

  // כיוון הדף והשפה לפי שפת התצוגה: רוסית = LTR, עברית = RTL.
  useEffect(() => {
    document.documentElement.lang = effLang === 'ru' ? 'ru' : 'he'
    document.documentElement.dir = effLang === 'ru' ? 'ltr' : 'rtl'
  }, [effLang])

  // iOS 26 (WebKit): אחרי סגירת המקלדת, visualViewport.offsetTop עלול
  // להישאר תקוע על ערך חיובי, ואז כותרות sticky נמשכות גבוה מדי ונחתכות
  // מתחת לשורת הסטטוס. מפצים על הסטייה במשתנה CSS ש-.manager-sticky-top
  // מוסיף ל-top שלו. כשהמקלדת פתוחה באמת (גובה ה-viewport קטן בהרבה)
  // לא מפצים. בדפדפנים בלי visualViewport (או בלי הבאג) הערך נשאר 0.
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    let lastOffset = -1
    function syncViewportOffset() {
      const keyboardOpen = window.innerHeight - vv.height > 120
      const offset = !keyboardOpen && vv.offsetTop > 0 ? Math.round(vv.offsetTop) : 0
      if (offset === lastOffset) return
      lastOffset = offset
      document.documentElement.style.setProperty('--vv-offset-top', `${offset}px`)
    }
    vv.addEventListener('resize', syncViewportOffset)
    vv.addEventListener('scroll', syncViewportOffset)
    window.addEventListener('resize', syncViewportOffset)
    syncViewportOffset()
    return () => {
      vv.removeEventListener('resize', syncViewportOffset)
      vv.removeEventListener('scroll', syncViewportOffset)
      window.removeEventListener('resize', syncViewportOffset)
    }
  }, [])

  // iOS Safari — זום תקוע אחרי הקלדה, בלי לשנות את גודל הפונט
  // (המשתמשת ביקשה במפורש לא להגדיל פונט): WebKit מגדיל אוטומטית
  // שדה בפוקוס לפי 16 / גודל־הפונט, מוגבל ל-maximum-scale של ה-viewport,
  // ולא חוזר תמיד בסגירת המקלדת — הדף נשאר מוגדל וחתוך בצדדים.
  // לכן בזמן ששדה בפוקוס ה-meta מוגבל זמנית ל-maximum-scale=1
  // (מונע את הזום מלכתחילה), ומוחזר לרגיל ב-blur. באייפון pinch-zoom
  // מתעלם מ-maximum-scale מאז iOS 10, אז הוא נשאר זמין; בכרום
  // אנדרואיד ההגבלה חלה רק בזמן הפוקוס. אם הזום כבר קרה (למשל
  // פוקוס לפני שהמאזין נרשם), החלת ה-meta מחדש מכריחה את ספארי
  // לחשב את ה-viewport מחדש ולהחזיר את ה-scale ל-1.
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]')
    if (!meta) return
    const BASE = 'width=device-width, initial-scale=1.0, viewport-fit=cover'
    const CAPPED = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover'
    let capped = false
    let restoreTimer = null

    function capZoom() {
      if (capped) return
      capped = true
      meta.setAttribute('content', CAPPED)
    }
    function restoreZoom() {
      if (!capped) return
      capped = false
      meta.setAttribute('content', BASE)
    }
    function resetZoomIfStuck() {
      const vv = window.visualViewport
      if (!vv || vv.scale <= 1.01) return
      capZoom()
      // reflow מכריח את ספארי להחיל את ה-meta מחדש — ה-scale חוזר ל-1.
      void document.body?.offsetHeight
      window.setTimeout(restoreZoom, 150)
    }
    function onFocusIn(event) {
      const el = event.target
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) capZoom()
    }
    function onFocusOut() {
      // המקלדת נסגרת — אם הדף נשאר מוגדל, מחזירים אותו; אחר כך
      // מחזירים את ה-meta לרגיל כדי ש-pinch-zoom יישאר זמין.
      if (restoreTimer) window.clearTimeout(restoreTimer)
      restoreTimer = window.setTimeout(() => {
        resetZoomIfStuck()
        restoreZoom()
      }, 100)
    }
    function onViewportResize() {
      // גיבוי: המקלדת נסגרה (הגובה חזר) והדף עדיין מוגדל.
      const vv = window.visualViewport
      if (!vv) return
      const keyboardClosed = window.innerHeight - vv.height < 120
      if (keyboardClosed && vv.scale > 1.01 && !document.activeElement?.matches?.('input, select, textarea')) {
        resetZoomIfStuck()
      }
    }

    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    window.visualViewport?.addEventListener('resize', onViewportResize)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      window.visualViewport?.removeEventListener('resize', onViewportResize)
      if (restoreTimer) window.clearTimeout(restoreTimer)
      restoreZoom()
    }
  }, [])

  useEffect(() => {
    function handleSessionExpired() {
      clearSession()
      setSession(null)
      setStatus(null)
      setStatusLoading(false)
      setLoading(false)
      setSuccessMessage('')
      setError('')
      setScreen('welcome')
    }

    window.addEventListener('gan-session-expired', handleSessionExpired)
    return () => window.removeEventListener('gan-session-expired', handleSessionExpired)
  }, [])

  useEffect(() => {
    if (session) refreshStatus(session)
    else setStatusLoading(false)
  }, [session])

  // כל מעבר מסך מתחיל מראש הדף: אחרי התחברות (המקלדת הייתה פתוחה
  // להקלדת הקוד) הדפדפן עלול להשאיר את מיקום הגלילה, ואז הכותרת
  // העליונה של מסך הבית חתוכה — רואים רק שבריר מהלוגו. גלילה
  // לראש הדף בכל מעבר מסך מבטיחה שהכותרת גלויה במלואה מיד.
  useEffect(() => {
    scrollToTop()
  }, [screen])


  async function refreshStatus(current = session) {
    if (!current?.employeeId) {
      setStatusLoading(false)
      return
    }

    const requestId = ++statusRequestRef.current

    if (!status) setStatusLoading(true)

    const maxAttempts = 3

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = await api('getTodayStatus', {
          session: current.session,
          employeeId: current.employeeId,
        })

        if (requestId !== statusRequestRef.current) return

        const nextStatus = result.status || null
        setStatus(nextStatus)
        cacheStatus(current.employeeId, nextStatus)
        // סוג השכר מגיע עם מצב היום — מסנכרנים אותו גם ל-session
        // השמור, כדי שמסכים אחרים (היסטוריה) ידעו אם העובדת גלובלית.
        if (nextStatus?.payType && current.payType !== nextStatus.payType) {
          const updated = { ...current, payType: nextStatus.payType }
          saveSession(updated)
          setSession(updated)
        }
        setError('')
        setStatusLoading(false)
        return
      } catch (requestError) {
        if (requestError.message === 'SESSION_EXPIRED') {
          return
        }

        if (requestId !== statusRequestRef.current) return

        if (attempt < maxAttempts) {
          await new Promise(resolve =>
            setTimeout(resolve, attempt * 1200),
          )
        }
      }
    }

    if (requestId === statusRequestRef.current) {
      if (!status) setError(t('statusLoadError'))
      setStatusLoading(false)
    }
  }

  async function login(code) {
    setLoading(true)
    setError('')

    try {
      const result = await api('login', { pin: code })

      const next = {
        session: result.session,
        employeeId: result.employeeId,
        name: result.name,
        language: result.language,
        role: result.role || 'staff',
        phone: result.phone || '',
        payType: result.payType || 'hourly',
      }

      saveSession(next)
      setSession(next)

      // אם אין בחירת שפה שמורה במכשיר, מאמצים את שפת העובדת מהשרת.
      try {
        if (
          !localStorage.getItem(LANG_KEY) &&
          (result.language === 'he' || result.language === 'ru')
        ) {
          setLangState(result.language)
        }
      } catch {}

      const nextStatus = result.status || null
      setStatus(nextStatus)
      cacheStatus(next.employeeId, nextStatus)
      setStatusLoading(false)
      setScreen(next.role === 'manager' ? 'manager' : 'home')
    } catch (requestError) {
      setError(
        requestError.message === 'NETWORK' ||
          requestError.message === 'TIMEOUT'
          ? t('cannotConnect')
          : t('wrongPin'),
      )
    } finally {
      setLoading(false)
    }
  }

  async function startWork() {
    if (!session) return

    statusRequestRef.current += 1
    setLoading(true)
    setStatusLoading(false)
    setError('')

    try {
      const result = await api('startWork', {
        session: session.session,
        employeeId: session.employeeId,
      })

      const fallbackStart = fmtTime(new Date(), effLang)

      const nextStatus = {
        ...(result.status || {}),
        start: result.status?.start || fallbackStart,
        end: result.status?.end || '',
      }

      setStatus(nextStatus)
      cacheStatus(session.employeeId, nextStatus)
      setScreen('home')
    } catch (requestError) {
      if (requestError.message === 'ALREADY_STARTED') {
        await refreshStatus(session)
        setError(t('alreadyStarted'))
      } else if (requestError.message === 'NO_WORK_SATURDAY') {
        setError(t('noWorkSaturday'))
      } else if (requestError.message === 'NO_WORK_CLOSED_DAY') {
        setError(t('noWorkClosedDay'))
      } else {
        setError(
          requestError.message === 'SESSION_EXPIRED'
            ? t('sessionExpired')
            : requestError.message === 'NETWORK' || requestError.message === 'TIMEOUT'
              ? t('cannotConnectNow')
              : t('cannotStartWork'),
        )
      }
    } finally {
      setLoading(false)
    }
  }

  async function endWork() {
    if (!session) return

    setLoading(true)
    setError('')

    try {
      const result = await api('endWork', {
        session: session.session,
        employeeId: session.employeeId,
      })

      const nextStatus = result.status || null
      setStatus(nextStatus)
      cacheStatus(session.employeeId, nextStatus)
      // בלי מסך ביניים: חוזרים ישירות לבית עם הודעה קצרה.
      setScreen('home')
      setSuccessMessage(t('endWorkSaved'))
    } catch (requestError) {
      setError(
        requestError.message === 'NO_OPEN_SHIFT'
          ? t('noOpenShift')
          : t('cannotEndWork'),
      )
    } finally {
      setLoading(false)
    }
  }

  // סימון / ביטול סימון נוכחות — לעובדת גלובלית בלבד (בלי שעות).
  async function markWorked() {
    if (!session) return

    statusRequestRef.current += 1
    setLoading(true)
    setStatusLoading(false)
    setError('')

    try {
      const result = await api('markWorked', {
        session: session.session,
        employeeId: session.employeeId,
      })

      const nextStatus = result.status || null
      setStatus(nextStatus)
      cacheStatus(session.employeeId, nextStatus)
      setScreen('home')
    } catch (requestError) {
      if (requestError.message === 'ALREADY_STARTED') {
        await refreshStatus(session)
        setError(t('alreadyMarked'))
      } else if (requestError.message === 'NO_WORK_SATURDAY') {
        setError(t('noWorkSaturday'))
      } else if (requestError.message === 'NO_WORK_CLOSED_DAY') {
        setError(t('noWorkClosedDay'))
      } else {
        setError(
          requestError.message === 'SESSION_EXPIRED'
            ? t('sessionExpired')
            : requestError.message === 'NETWORK' || requestError.message === 'TIMEOUT'
              ? t('cannotConnectNow')
              : t('cannotMarkWork'),
        )
      }
    } finally {
      setLoading(false)
    }
  }

  async function unmarkWorked() {
    if (!session) return

    statusRequestRef.current += 1
    setLoading(true)
    setStatusLoading(false)
    setError('')

    try {
      const result = await api('unmarkWorked', {
        session: session.session,
        employeeId: session.employeeId,
      })

      const nextStatus = result.status || null
      setStatus(nextStatus)
      cacheStatus(session.employeeId, nextStatus)
      setScreen('home')
    } catch (requestError) {
      setError(
        requestError.message === 'SESSION_EXPIRED'
          ? t('sessionExpired')
          : requestError.message === 'NETWORK' || requestError.message === 'TIMEOUT'
            ? t('cannotConnectNow')
            : t('cannotMarkWork'),
      )
    } finally {
      setLoading(false)
    }
  }

  async function saveAbsence(data) {
    if (!session) return

    await api('saveAbsence', {
      session: session.session,
      employeeId: session.employeeId,
      ...data,
    })

    // Navigation happens here, only after the server confirms the save.
    setScreen('home')
    setSuccessMessage(t('absenceSaved'))
  }

  function closeSuccessMessage() {
    setSuccessMessage('')
  }

  function closeErrorMessage() {
    const sessionExpired = error === t('sessionExpired')
    setError('')
    if (sessionExpired) {
      clearSession()
      setSession(null)
      setStatus(null)
      setStatusLoading(false)
      setSuccessMessage('')
      setScreen('welcome')
    }
  }

  function logout() {
    clearSession()
    setSession(null)
    setStatus(null)
    setStatusLoading(false)
    setSuccessMessage('')
    setScreen('welcome')
  }

  function openMenu() {
    setScreen('profile')
  }

  // "המשמרות שלי" נפתחת מהבית או מהפרופיל — החזרה חוזרת למסך המקור.
  function openShifts(from) {
    setShiftsReturn(from === 'profile' ? 'profile' : 'home')
    setScreen('shifts')
  }

  function renderScreen() {
    if (screen === 'welcome' || !session) {
      return (
        <Welcome
          onLogin={login}
          loading={loading}
          error={error}
        />
      )
    }

    if (screen === 'home') {
      return (
        <Home
          session={session}
          status={status}
          statusLoading={statusLoading}
          loading={loading}
          error={error}
          successMessage={successMessage}
          onCloseSuccess={closeSuccessMessage}
          onCloseError={closeErrorMessage}
          onStart={startWork}
          onEnd={endWork}
          onMarkWorked={markWorked}
          onUnmarkWorked={unmarkWorked}
          onMenu={openMenu}
          onShifts={() => openShifts('home')}
        />
      )
    }

    if (screen === 'shifts') {
      return (
        <MyShifts
          session={session}
          onBack={() => setScreen(shiftsReturn)}
          onMenu={openMenu}
        />
      )
    }

    if (screen === 'about') {
      return (
        <About
          session={session}
          onBack={() => setScreen('profile')}
          onMenu={openMenu}
        />
      )
    }

    if (screen === 'changePin') {
      return (
        <ChangePin
          session={session}
          onBack={() => setScreen('profile')}
          onMenu={openMenu}
        />
      )
    }

    if (screen === 'manager') {
      return (
        <ManagerHome
          session={session}
          onLogout={logout}
        />
      )
    }

    if (screen === 'working') {
      return (
        <Working
          status={status}
          onEnd={endWork}
          onHome={() => setScreen('home')}
          onMenu={openMenu}
        />
      )
    }

    if (screen === 'break') {
      return (
        <Break
          onBack={() => setScreen('home')}
          onMenu={openMenu}
          onEndBreak={() => setScreen('home')}
        />
      )
    }

    if (screen === 'end') {
      return (
        <EndWork
          status={status}
          onHome={() => setScreen('home')}
          onMenu={openMenu}
        />
      )
    }

    if (screen === 'history') {
      return (
        <History
          session={session}
          onBack={() => setScreen('home')}
          onMenu={openMenu}
        />
      )
    }

    if (screen === 'leave') {
      return (
        <LeaveRequest
          session={session}
          onBack={() => setScreen('home')}
          onMenu={openMenu}
          onSave={saveAbsence}
        />
      )
    }

    if (screen === 'profile') {
      return (
        <Profile
          session={session}
          onBack={() => setScreen('home')}
          onMenu={openMenu}
          onLogout={logout}
          onShifts={() => openShifts('profile')}
          onAbout={() => setScreen('about')}
          onChangePin={() => setScreen('changePin')}
        />
      )
    }

    // מסך "תודה על היום" הוסר — כל מסך לא מוכר חוזר לבית.
    return (
      <Home
          session={session}
          status={status}
          statusLoading={statusLoading}
          loading={loading}
          error={error}
          successMessage={successMessage}
          onCloseSuccess={closeSuccessMessage}
          onCloseError={closeErrorMessage}
          onStart={startWork}
          onEnd={endWork}
          onMarkWorked={markWorked}
          onUnmarkWorked={unmarkWorked}
          onMenu={openMenu}
          onShifts={() => openShifts('home')}
        />
    )
  }

  const contextValue = useMemo(
    () => ({ lang: effLang, setLang, t }),
    [effLang, t],
  )

  return (
    <LanguageContext.Provider value={contextValue}>
      {renderScreen()}
    </LanguageContext.Provider>
  )
}

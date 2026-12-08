import { useEffect, useState } from 'react'

import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation
} from 'react-router-dom'

import Navbar from './components/Navbar.jsx'
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import AdminLayout from './components/admin/AdminLayout.jsx'
import AdminManagement from './pages/admin/AdminManagement.jsx'
import AdminDatabase, { AdminCollection } from './pages/admin/AdminDatabase.jsx'
import AdminSettings from './pages/admin/AdminSettings.jsx'
import { resources } from './pages/admin/adminResources.js'
import Login from './pages/Login.jsx'
import Home from './pages/Home.jsx'
import Marketplace from './pages/Marketplace.jsx'
import Profile from './pages/Profile.jsx'
import Register from './pages/Register.jsx'
import SellItem from './pages/SellItem.jsx'
import EditItem from './pages/EditItem.jsx'
import MyListings from './pages/MyListings.jsx'
import ItemDetails from './pages/ItemDetails.jsx'
import Requests from './pages/Requests.jsx'
import ModeratorDashboard from './pages/ModeratorDashboard.jsx'
import Cart from './pages/Cart.jsx'
import Favorites from './pages/Favorites.jsx'

import api from './services/api.js'

import {
  apiMessage,
  readPhoto
} from './services/authForm.js'

import './pages/Listings.css'
import './pages/Community.css'
import './pages/Phase45.css'

const AUTH_CHANGE_KEY = 'unitrade-auth-change'

function notifyAuthChange() {
  localStorage.setItem(
    AUTH_CHANGE_KEY,
    crypto.randomUUID()
  )
}

function AppRoutes() {
  const navigate = useNavigate()
  const location = useLocation()

  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)
  const [authError, setAuthError] = useState('')
  const [demoBusy, setDemoBusy] = useState(false)
  const demo = user?.accountType === 'demo'
  const demoHome = user?.role === 'moderator' ? '/moderator' : '/'
  const adminLayout = user?.accountType === 'admin' && /^\/admin(?:\/|$)/i.test(location.pathname)

  useEffect(() => {
    const controller = new AbortController()

    async function restoreSession() {
      try {
        const { data } = await api.get('/me', {
          signal: controller.signal
        })

        if (!controller.signal.aborted) {
          setUser(data.admin ?? data.student)
        }

      } catch (error) {
        if (!controller.signal.aborted) {
          setUser(null)

          if (error.response?.status !== 401) {
            setAuthError(
              'Could not check your session. Please try signing in again.'
            )
          }
        }

      } finally {
        if (!controller.signal.aborted) {
          setCheckingSession(false)
        }
      }
    }

    restoreSession()

    return () => controller.abort()
  }, [])

  useEffect(() => {
    function handleAuthChange(event) {
      if (event.key === AUTH_CHANGE_KEY) {
        window.location.reload()
      }
    }

    window.addEventListener(
      'storage',
      handleAuthChange
    )

    return () => {
      window.removeEventListener(
        'storage',
        handleAuthChange
      )
    }
  }, [])

  async function register(fields) {
    await api.post('/register', fields)

    navigate('/login', {
      replace: true
    })
  }

  async function saveProfile({ photo, ...fields }) {
    const { data } = await api.patch('/me', {
      ...fields,
      photo: photo ? await readPhoto(photo) : undefined
    })

    setUser(data.student)
  }

  async function login({ email, password }, adminLogin = false) {
    setAuthError('')

    const { data } = await api.post(adminLogin ? '/admin/login' : '/login', {
      email,
      password
    })

    setUser(data.admin ?? data.student)

    notifyAuthChange()

    const from = location.state?.from

    const safe =
      typeof from === 'string' &&
      /^\/(sell|my-listings|requests|moderator|profile|cart|favorites|products\/[a-f0-9]{24}(\/edit)?)$/i.test(from)

    const destination = adminLogin ? '/admin' : (safe ? from : '/profile')
    navigate(destination, {
      replace: true
    })
  }

  async function logout() {
    if (loggingOut) return

    setLoggingOut(true)
    setAuthError('')

    try {
      await api.post('/logout')

      setUser(null)

      notifyAuthChange()

      navigate(user?.accountType === 'admin' || demo ? '/admin/login' : '/login', {
        replace: true
      })

    } catch (error) {
      setAuthError(
        apiMessage(
          error,
          'Could not log out. Please try again.'
        )
      )

    } finally {
      setLoggingOut(false)
    }
  }

  async function switchDemo(role) {
    if (demoBusy) return
    setDemoBusy(true)
    setAuthError('')
    try {
      const { data } = await (role ? api.post('/demo/enter', { role }) : api.post('/demo/exit'))
      setUser(data.admin ?? data.student)
      notifyAuthChange()
      navigate(role ? (role === 'moderator' ? '/moderator' : '/') : '/admin', { replace: true })
    } catch (error) {
      setAuthError(apiMessage(error, 'Could not switch Demo Mode.'))
    } finally {
      setDemoBusy(false)
    }
  }

  function protectedPage(page, access = 'student') {
    if (checkingSession) {
      return null
    }

    if (!user) {
      return (
        <Navigate
          to={access === 'admin' ? '/admin/login' : '/login'}
          replace
          state={{ from: location.pathname }}
        />
      )
    }

    if (user.accountType === 'admin') {
      return access === 'student' ? <Navigate to="/admin" replace /> : page
    }
    if (demo && (access === 'admin' || (access === 'student' && user.role === 'moderator'))) {
      return <Navigate to={demoHome} replace />
    }
    if (access === 'admin' || (access === 'moderator' && user.role !== 'moderator')) {
      return <Navigate to="/" replace />
    }

    return page
  }

  return (
    <>
      {demo && <aside className="admin-demo-banner" aria-label="Demo Mode">
        <span><strong>{user.role === 'moderator' ? 'Moderator' : 'Student'} demo</strong> · Read-only preview. Editing, purchases, and moderation actions are unavailable.</span>
        <button className="admin-button" type="button" disabled={demoBusy || loggingOut} onClick={() => switchDemo()}>Exit Demo</button>
        <button className="admin-button" type="button" disabled={demoBusy || loggingOut} onClick={logout}>Logout</button>
      </aside>}
      {checkingSession && (
        <p
          className="register-status"
          role="status"
        >
          Checking your session...
        </p>
      )}

      {authError && (
        <p
          className="register-status login-error"
          role="alert"
        >
          {authError}
        </p>
      )}

      {!checkingSession && !adminLayout && (
        <Navbar key={location.pathname} user={user} onLogout={logout} loggingOut={loggingOut} />
      )}

      <Routes>

        <Route
          path="/"
          element={
            user?.accountType === 'admin' ? <Navigate to="/admin" replace /> : demo && user.role === 'moderator'
              ? <Navigate to="/moderator" replace /> : <Home
              user={user}
            />
          }
        />

        <Route
          path="/register"
          element={
            demo ? <Navigate to={demoHome} replace /> : <Register onRegister={register} />
          }
        />

        <Route
          path="/login"
          element={
            checkingSession
              ? null
              : demo ? <Navigate to={demoHome} replace /> : <Login key="student" onLogin={login} />
          }
        />

        <Route path="/admin/login" element={checkingSession ? null :
          user?.accountType === 'admin' ? <Navigate to="/admin" replace /> : demo ? <Navigate to={demoHome} replace /> :
          <Login key="admin" administrator onLogin={fields => login(fields, true)} />} />

        <Route path="/admin" element={protectedPage(
          <AdminLayout account={user} onLogout={logout} loggingOut={loggingOut} onDemo={switchDemo}
            demoBusy={demoBusy} onAccountChange={setUser} />, 'admin'
        )}>
          <Route index element={<AdminDashboard />} />
          {Object.entries(resources).map(([collection, { path }]) => (
            <Route key={path} path={path} element={<AdminManagement key={collection} collection={collection} />} />
          ))}
          <Route path="database" element={<AdminDatabase />} />
          <Route path="database/:collection" element={<AdminCollection />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        <Route
          path="/profile"
          element={
            protectedPage(
              <Profile
                user={user}
                onLogout={logout}
                onSave={saveProfile}
              />
            )
          }
        />

        <Route
          path="/marketplace"
          element={<Marketplace />}
        />

        <Route
          path="/sell"
          element={
            protectedPage(<SellItem readOnly={demo} />)
          }
        />

        <Route
          path="/my-listings"
          element={
            protectedPage(<MyListings readOnly={demo} />)
          }
        />

        <Route
          path="/products/:id"
          element={
            checkingSession
              ? null
              : <ItemDetails user={user?.accountType === 'admin' ? null : user} />
          }
        />

        <Route
          path="/products/:id/edit"
          element={
            protectedPage(demo ? <Navigate to="/my-listings" replace /> : <EditItem />)
          }
        />

        <Route
          path="/requests"
          element={
            protectedPage(
              <Requests user={user} />
            )
          }
        />

        <Route
          path="/moderator"
          element={
            protectedPage(
              <ModeratorDashboard admin={user?.accountType === 'admin'} readOnly={demo} />,
              'moderator'
            )
          }
        />

        <Route
          path="/cart"
          element={
            protectedPage(<Cart readOnly={demo} />)
          }
        />

        <Route
          path="/favorites"
          element={
            protectedPage(<Favorites readOnly={demo} />)
          }
        />

        <Route
          path="*"
          element={
            <Navigate to="/" replace />
          }
        />

      </Routes>
    </>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  )
}

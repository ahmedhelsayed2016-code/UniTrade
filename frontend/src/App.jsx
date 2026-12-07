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

  useEffect(() => {
    const controller = new AbortController()

    async function restoreSession() {
      try {
        const { data } = await api.get('/me', {
          signal: controller.signal
        })

        if (!controller.signal.aborted) {
          setUser(data.student)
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

  async function login({ email, password }) {
    setAuthError('')

    const { data } = await api.post('/login', {
      email,
      password
    })

    setUser(data.student)

    notifyAuthChange()

    const from = location.state?.from

    const safe =
      typeof from === 'string' &&
      /^\/(sell|my-listings|requests|moderator|profile|cart|favorites|products\/[a-f0-9]{24}(\/edit)?)$/i.test(from)

    navigate(safe ? from : '/profile', {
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

      navigate('/login', {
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

  function protectedPage(page, moderatorOnly = false) {
    if (checkingSession) {
      return null
    }

    if (!user) {
      return (
        <Navigate
          to="/login"
          replace
          state={{ from: location.pathname }}
        />
      )
    }

    if (moderatorOnly && user.role !== 'moderator') {
      return <Navigate to="/" replace />
    }

    return page
  }

  return (
    <>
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

      {!checkingSession && (
        <Navbar key={location.pathname} user={user} onLogout={logout} loggingOut={loggingOut} />
      )}

      <Routes>

        <Route
          path="/"
          element={
            <Home
              user={user}
            />
          }
        />

        <Route
          path="/register"
          element={
            <Register onRegister={register} />
          }
        />

        <Route
          path="/login"
          element={
            checkingSession
              ? null
              : <Login onLogin={login} />
          }
        />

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
            protectedPage(<SellItem />)
          }
        />

        <Route
          path="/my-listings"
          element={
            protectedPage(<MyListings />)
          }
        />

        <Route
          path="/products/:id"
          element={
            checkingSession
              ? null
              : <ItemDetails user={user} />
          }
        />

        <Route
          path="/products/:id/edit"
          element={
            protectedPage(<EditItem />)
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
              <ModeratorDashboard />,
              true
            )
          }
        />

        <Route
          path="/cart"
          element={
            protectedPage(<Cart />)
          }
        />

        <Route
          path="/favorites"
          element={
            protectedPage(<Favorites />)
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
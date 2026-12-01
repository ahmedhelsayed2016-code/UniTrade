import { useEffect, useState } from 'react'

import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useNavigate
} from 'react-router-dom'

import Login from './pages/Login.jsx'
import Home from './pages/Home.jsx'
import Marketplace from './pages/Marketplace.jsx'
import Profile from './pages/Profile.jsx'
import Register from './pages/Register.jsx'

import SellItem from './pages/SellItem.jsx'
import EditItem from './pages/EditItem.jsx'
import MyListings from './pages/MyListings.jsx'
import ItemDetails from './pages/ItemDetails.jsx'

import api from './services/api.js'
import { apiMessage } from './services/authForm.js'

import './pages/Listings.css'

function AppRoutes() {

  const navigate = useNavigate()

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

        if (
          !controller.signal.aborted &&
          error.response?.status !== 401
        ) {
          setAuthError(
            'Could not check your session. Please try signing in again.'
          )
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

  async function register(fields) {

    await api.post('/register', fields)

    navigate('/login', {
      replace: true
    })
  }

  async function login({ email, password }) {

    setAuthError('')

    const { data } = await api.post('/login', {
      email,
      password
    })

    setUser(data.student)

    navigate('/profile', {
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

      navigate('/login', {
        replace: true
      })

    } catch (error) {

      setAuthError(
        apiMessage(error, 'Could not log out. Please try again.')
      )

    } finally {
      setLoggingOut(false)
    }
  }

  function protectedPage(page) {

    if (checkingSession) {
      return null
    }

    if (!user) {
      return <Navigate to="/login" replace />
    }

    return page
  }

  return (

    <>

      {checkingSession && (
        <p className="register-status" role="status">
          Checking your session...
        </p>
      )}

      {authError && (
        <p className="register-status login-error" role="alert">
          {authError}
        </p>
      )}

      <Routes>

        <Route
          path="/"
          element={
            <Home user={user} onLogout={logout} />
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
              <Profile user={user} onLogout={logout} />
            )
          }
        />

        <Route
          path="/marketplace"
          element={<Marketplace />}
        />

        <Route
          path="/sell"
          element={protectedPage(<SellItem />)}
        />

        <Route
          path="/my-listings"
          element={protectedPage(<MyListings />)}
        />

        <Route
          path="/products/:id"
          element={<ItemDetails />}
        />

        <Route
          path="/products/:id/edit"
          element={protectedPage(<EditItem />)}
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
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
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { adminPages } from './adminNavigation'
import { AdminEmpty, AdminLoading } from './AdminControls'
import { getAdminSession } from '../../services/adminService'
import '../../pages/admin/Admin.css'

function AdminSidebar({ expanded, onNavigate, onLogout, loggingOut }) {
  return (
    <aside className="admin-sidebar" id="admin-sidebar" data-expanded={expanded}>
      <nav aria-label="Administrator navigation">
        {adminPages.map(({ path, label, icon }) => (
          <NavLink key={path} to={path ? '/admin/' + path : '/admin'} end={!path} onClick={onNavigate}>
            <span aria-hidden="true">{icon}</span>{label}
          </NavLink>
        ))}
      </nav>
      <button className="admin-logout" type="button" onClick={onLogout} disabled={loggingOut}>
        {loggingOut ? 'Logging out…' : 'Logout'}
      </button>
    </aside>
  )
}

function AdminHeader({ title, account, expanded, onToggle, toggleRef, onDemo, demoBusy }) {
  return (
    <header className="admin-header">
      <Link className="admin-brand" to="/admin">
        <img src="/unitrade-icon.png" width="36" height="36" alt="" />UniTrade
      </Link>
      <div className="admin-header-content">
        <div className="admin-heading">
          <button className="admin-menu admin-button" ref={toggleRef} type="button" onClick={onToggle}
            aria-expanded={expanded} aria-controls="admin-sidebar">Menu</button>
          <h1>{title}</h1>
        </div>
        <div className="admin-header-actions">
          <details className="admin-demo-menu">
            <summary className="admin-button">Demo Mode</summary>
            <div className="admin-panel">
              <button className="admin-button" type="button" disabled={demoBusy} onClick={() => onDemo('student')}>View as Student</button>
              <button className="admin-button" type="button" disabled={demoBusy} onClick={() => onDemo('moderator')}>View as Moderator</button>
            </div>
          </details>
          <div className="admin-account">
            <strong>{account.firstName} {account.lastName}</strong>
            <span>{account.email}</span>
            <span>Administrator</span>
          </div>
        </div>
      </div>
    </header>
  )
}

export default function AdminLayout({ account, onLogout, loggingOut, onDemo, demoBusy, onAccountChange }) {
  const { pathname } = useLocation()
  const [openPath, setOpenPath] = useState(null)
  const [session, setSession] = useState({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const toggle = useRef(null)
  const expanded = pathname === openPath
  const pagePath = pathname.split('/')[2] ?? ''
  const title = adminPages.find(page => page.path === pagePath)?.label ?? 'Page unavailable'

  useEffect(() => {
    const controller = new AbortController()
    getAdminSession({ signal: controller.signal }).then(({ admin }) => {
      if (!controller.signal.aborted) setSession({ state: 'ready', admin })
    }).catch(() => {
      if (!controller.signal.aborted) setSession({ state: 'error' })
    })
    return () => controller.abort()
  }, [attempt])

  return (
    <div className="admin-shell" onKeyDown={event => {
      if (event.key === 'Escape' && expanded) {
        setOpenPath(null)
        toggle.current?.focus()
      }
    }}>
      <AdminHeader title={title} account={account} expanded={expanded} toggleRef={toggle} onDemo={onDemo} demoBusy={demoBusy}
        onToggle={() => setOpenPath(expanded ? null : pathname)} />
      <AdminSidebar expanded={expanded} onNavigate={() => setOpenPath(null)}
        onLogout={onLogout} loggingOut={loggingOut} />
      <main className="admin-main">
        {session.state === 'loading' && <AdminLoading label="Verifying administrator session…" />}
        {session.state === 'error' && (
          <AdminEmpty title="Could not verify your administrator session" role="alert">
            <button type="button" className="admin-button" onClick={() => {
              setSession({ state: 'loading' })
              setAttempt(value => value + 1)
            }}>Try again</button>
          </AdminEmpty>
        )}
        {session.state === 'ready' && <Outlet context={{ account, onLogout, onAccountChange }} />}
      </main>
    </div>
  )
}

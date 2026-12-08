import { useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import Brand from './Brand.jsx'
import './Navbar.css'

const studentLinks = [
['/sell', 'Sell Item'],
['/my-listings', 'My Listings'],
['/cart', 'Cart'],
['/favorites', 'Favorites'],
['/requests', 'Requests']
]

export default function Navbar({ user, onLogout, loggingOut }) {
const [open, setOpen] = useState(false)
const menuButton = useRef(null)
const close = () => setOpen(false)
const admin = user?.accountType === 'admin'
const demo = user?.accountType === 'demo'
const moderatorDemo = demo && user.role === 'moderator'
const home = admin ? '/admin' : moderatorDemo ? '/moderator' : '/'

function handleKeyDown(event) {
    if (event.key === 'Escape' && open) {
    close()
    menuButton.current?.focus()
    }
}

return (
    <header className="unitrade-header">
    <nav className="unitrade-nav" aria-label="Main navigation" onKeyDown={handleKeyDown}>
        <Brand className="unitrade-brand" to={home} onClick={close} />
        <button ref={menuButton} type="button" className="unitrade-toggle"
        aria-controls="unitrade-navigation" aria-expanded={open}
        aria-label={open ? 'Close navigation' : 'Open navigation'}
        onClick={() => setOpen(value => !value)}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M3 6h18M3 12h18M3 18h18'} />
        </svg>
        </button>
        <div id="unitrade-navigation" className={`unitrade-navigation${open ? ' is-open' : ''}`}>
        <div className="unitrade-links">
            {!admin && !moderatorDemo && <NavLink to="/" end onClick={close}>Home</NavLink>}
            <NavLink to="/marketplace" onClick={close}>Marketplace</NavLink>
            {user && !admin && !moderatorDemo && studentLinks.map(([path, label]) => (
            (!demo || path !== '/sell') &&
            <NavLink key={path} to={path} onClick={close}>{label}</NavLink>
            ))}
            {(admin || user?.role === 'moderator') && <NavLink to="/moderator" onClick={close}>Moderation</NavLink>}
        </div>
        <div className="unitrade-account">
            {user ? <>
            {admin && <NavLink to="/admin" onClick={close}>Administrator dashboard</NavLink>}
            {!admin && !moderatorDemo && <NavLink to="/profile" onClick={close}>My Profile</NavLink>}
            {!demo && <button type="button" disabled={loggingOut} onClick={() => { close(); onLogout() }}>
                {loggingOut ? 'Logging out...' : 'Log out'}
            </button>}
            </> : <>
            <NavLink to="/login" onClick={close}>Login</NavLink>
            <NavLink to="/register" onClick={close}>Register</NavLink>
            </>}
        </div>
        </div>
    </nav>
    </header>
)
}

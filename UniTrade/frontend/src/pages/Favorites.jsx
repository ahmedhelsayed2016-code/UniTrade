import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import './Home.css'

const categoryLabels = {
books: 'Books',
electronics: 'Electronics',
summaries: 'Summaries',
supplies: 'Supplies'
}

const conditionLabels = {
new: 'New',
'like-new': 'Like new',
used: 'Used'
}

export default function Favorites({ user, onLogout }) {
const navigate = useNavigate()
const [items, setItems] = useState([])
const [cartIds, setCartIds] = useState(new Set())
const [loading, setLoading] = useState(true)
const [error, setError] = useState('')
const [notice, setNotice] = useState('')

useEffect(() => {
if (!user) return
const controller = new AbortController()

Promise.all([
    fetch('/api/favorites', { credentials: 'include', signal: controller.signal }).then(r => r.json().then(d => ({ ok: r.ok, data: d }))),
    fetch('/api/cart', { credentials: 'include', signal: controller.signal }).then(r => r.json().then(d => ({ ok: r.ok, data: d })))
])
    .then(([favRes, cartRes]) => {
    if (controller.signal.aborted) return
    if (!favRes.ok) throw new Error(favRes.data.message || 'Could not load favorites.')
    setItems(favRes.data.items ?? [])
    if (cartRes.ok) {
        setCartIds(new Set(cartRes.data.inCartIds ?? []))
    }
    setLoading(false)
    })
    .catch(err => {
    if (!controller.signal.aborted) {
        setError(err.message || 'Could not load favorites.')
        setLoading(false)
    }
    })

return () => controller.abort()
}, [user])

if (!user) return <Navigate to="/login" replace />

async function handleRemoveFavorite(event, itemId) {
event.stopPropagation()
setNotice('')
try {
    const res = await fetch(`/api/favorites/${itemId}/toggle`, {
    method: 'POST',
    credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not update favorites.')
    setItems(prev => prev.filter(item => item.id !== itemId))
    setNotice('Removed from favorites.')
} catch (err) {
    setError(err.message || 'Could not update favorites.')
}
}

async function handleAddToCart(event, itemId) {
event.stopPropagation()
setNotice('')
try {
    const res = await fetch(`/api/cart/${itemId}`, {
    method: 'POST',
    credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not add to cart.')
    setCartIds(prev => new Set([...prev, itemId]))
    setNotice('Added to your cart.')
} catch (err) {
    setNotice(err.message || 'Could not add to cart.')
}
}

const currentUserId = String(user.id || user._id || '')

return (
<div className="market-page">
    <header className="market-header">
    <nav className="market-width market-nav" aria-label="Main navigation">
        <Brand className="market-brand" />
        <div className="market-nav-items" data-open={true}>
        <div className="market-links">
            <Link to="/">Home</Link>
            <Link to="/favorites" aria-current="page">Favorites ({items.length})</Link>
            <Link to="/cart">Cart</Link>
            <Link to="/messages">Messages</Link>
        </div>
        <div className="market-account">
            <Link to="/sell">+ Sell</Link>
            <Link to="/profile">My profile</Link>
            <button type="button" onClick={onLogout}>Log out</button>
        </div>
        </div>
    </nav>
    </header>

    <main className="market-width market-main">
    <section className="market-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <div>
            <h1>My Favorites ❤️</h1>
            <p style={{ opacity: 0.8, marginTop: '0.25rem' }}>Items you saved to check or buy later.</p>
        </div>
        <Link to="/" className="market-sell">← Browse marketplace</Link>
        </div>

        {notice && <p role="status" style={{ padding: '0.65rem 1rem', borderRadius: '10px', background: 'rgba(44, 30, 20, 0.08)', marginBottom: '1rem' }}>{notice}</p>}
        {loading && <p role="status">Loading your favorites…</p>}
        {!loading && error && <p role="alert">{error}</p>}

        {!loading && !error && items.length === 0 && (
        <div style={{ padding: '2.5rem 0' }}>
            <p>You haven&apos;t loved any items yet. Tap the heart icon on any listing to save it here.</p>
            <Link className="market-primary" to="/">Explore items</Link>
        </div>
        )}

        {!loading && !error && items.length > 0 && (
        <ul className="market-grid market-listings">
            {items.map(item => {
            const isOwner = currentUserId && item.seller?.id && String(item.seller.id) === currentUserId
            const isInCart = cartIds.has(item.id)
            return (
                <li
                key={item.id}
                role="link"
                tabIndex={0}
                style={{ cursor: 'pointer', position: 'relative' }}
                onClick={() => navigate(`/items/${item.id}`)}
                onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navigate(`/items/${item.id}`)
                    }
                }}
                >
                <button
                    type="button"
                    aria-label="Remove from favorites"
                    title="Remove from favorites"
                    onClick={e => handleRemoveFavorite(e, item.id)}
                    style={{
                    position: 'absolute',
                    top: '0.65rem',
                    right: '0.65rem',
                    zIndex: 5,
                    width: '36px',
                    height: '36px',
                    borderRadius: '999px',
                    border: '1px solid rgba(44, 30, 20, 0.15)',
                    background: '#fff',
                    color: '#dc2626',
                    fontSize: '1.15rem',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.08)'
                    }}
                >
                    ♥
                </button>

                {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} loading="lazy" />
                ) : (
                    <div style={{ aspectRatio: '4 / 3', display: 'grid', placeItems: 'center', background: 'rgba(0,0,0,0.05)' }}>
                    <span>No image</span>
                    </div>
                )}

                <div className="market-item">
                    <div className="market-item-meta">
                    <p>{categoryLabels[item.category] || item.category}</p>
                    <p className="market-condition">{conditionLabels[item.condition] || item.condition}</p>
                    </div>
                    <h3>{item.title}</h3>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginTop: '0.4rem' }}>
                    <strong>EGP {item.price}</strong>
                    {!isOwner && item.status === 'available' && (
                        <button
                        type="button"
                        className="market-sell"
                        disabled={isInCart}
                        onClick={e => handleAddToCart(e, item.id)}
                        style={{ padding: '0.35rem 0.7rem', fontSize: '0.82rem' }}
                        >
                        {isInCart ? '✓ In cart' : '+ Add to cart'}
                        </button>
                    )}
                    </div>
                </div>
                </li>
            )
            })}
        </ul>
        )}
    </section>
    </main>
</div>
)
}
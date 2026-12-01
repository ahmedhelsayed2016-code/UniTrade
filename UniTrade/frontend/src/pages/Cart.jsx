import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import './Home.css'

const categoryLabels = {
books: 'Books',
electronics: 'Electronics',
summaries: 'Summaries',
supplies: 'Supplies'
}

export default function Cart({ user, onLogout }) {
const [activeTab, setActiveTab] = useState('cart') // 'cart' | 'purchased'
const [inCart, setInCart] = useState([])
const [purchased, setPurchased] = useState([])
const [loading, setLoading] = useState(true)
const [isCheckingOut, setIsCheckingOut] = useState(false)
const [error, setError] = useState('')
const [notice, setNotice] = useState('')

useEffect(() => {
    if (!user) return
    const controller = new AbortController()

    fetch('/api/cart', { credentials: 'include', signal: controller.signal })
    .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Could not load cart.')
        if (!controller.signal.aborted) {
        setInCart(data.inCart ?? [])
        setPurchased(data.purchased ?? [])
        setLoading(false)
        }
    })
    .catch(err => {
        if (!controller.signal.aborted) {
        setError(err.message || 'Could not load cart.')
        setLoading(false)
        }
    })

    return () => controller.abort()
}, [user])

if (!user) return <Navigate to="/login" replace />

async function handleRemoveFromCart(itemId) {
    setError('')
    setNotice('')
    try {
    const res = await fetch(`/api/cart/${itemId}`, {
        method: 'DELETE',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not remove item.')
    setInCart(prev => prev.filter(item => item.id !== itemId))
    setNotice('Item removed from cart.')
    } catch (err) {
    setError(err.message || 'Could not remove item.')
    }
}

async function handleCheckout() {
    if (isCheckingOut || inCart.length === 0) return
    setIsCheckingOut(true)
    setError('')
    setNotice('')
    try {
    const res = await fetch('/api/cart/checkout', {
        method: 'POST',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not complete purchase.')

    const refreshRes = await fetch('/api/cart', { credentials: 'include' })
    const refreshData = await refreshRes.json()
    if (refreshRes.ok) {
        setInCart(refreshData.inCart ?? [])
        setPurchased(refreshData.purchased ?? [])
    }
    setNotice(data.message || 'Purchase completed!')
    setActiveTab('purchased')
    } catch (err) {
    setError(err.message || 'Could not complete purchase.')
    } finally {
    setIsCheckingOut(false)
    }
}

const totalCartPrice = inCart.reduce((sum, item) => sum + (Number(item.price) || 0), 0)

return (
    <div className="market-page">
    <header className="market-header">
        <nav className="market-width market-nav" aria-label="Main navigation">
        <Brand className="market-brand" />
        <div className="market-nav-items" data-open={true}>
            <div className="market-links">
            <Link to="/">Home</Link>
            <Link to="/favorites">Favorites</Link>
            <Link to="/cart" aria-current="page">Cart ({inCart.length})</Link>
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
            <h1>Cart &amp; Purchase History 🛒</h1>
            <p style={{ opacity: 0.8, marginTop: '0.25rem' }}>
                Manage items you want to buy or revisit items you already purchased.
            </p>
            </div>
            <Link to="/" className="market-sell">← Continue browsing</Link>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
            <button
            type="button"
            className={activeTab === 'cart' ? 'market-primary' : 'market-sell'}
            onClick={() => setActiveTab('cart')}
            >
            My Cart ({inCart.length})
            </button>
            <button
            type="button"
            className={activeTab === 'purchased' ? 'market-primary' : 'market-sell'}
            onClick={() => setActiveTab('purchased')}
            >
            Purchased Items ({purchased.length})
            </button>
        </div>

        {notice && <p role="status" style={{ padding: '0.75rem 1rem', borderRadius: '10px', background: 'rgba(44, 30, 20, 0.08)', marginBottom: '1rem', fontWeight: 600 }}>{notice}</p>}
        {loading && <p role="status">Loading…</p>}
        {!loading && error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}

        {!loading && activeTab === 'cart' && (
            <>
            {inCart.length === 0 ? (
                <div style={{ padding: '2rem 0' }}>
                <p>Your cart is empty right now.</p>
                <Link className="market-primary" to="/">Browse items to add</Link>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                {inCart.map(item => (
                    <div
                    key={item.id}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '1rem',
                        padding: '0.9rem 1rem',
                        borderRadius: '14px',
                        border: '1px solid rgba(44, 30, 20, 0.14)',
                        background: 'rgba(255, 255, 255, 0.65)'
                    }}
                    >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: '220px', flex: 1 }}>
                        {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.title} style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: '10px' }} />
                        ) : (
                        <div style={{ width: '72px', height: '72px', borderRadius: '10px', background: 'rgba(0,0,0,0.06)', display: 'grid', placeItems: 'center', fontSize: '0.75rem' }}>
                            No img
                        </div>
                        )}
                        <div>
                        <Link to={`/items/${item.id}`} style={{ fontWeight: 700, fontSize: '1.05rem', textDecoration: 'none', color: 'inherit' }}>
                            {item.title}
                        </Link>
                        <p style={{ margin: '0.2rem 0', fontSize: '0.88rem', opacity: 0.75 }}>
                            {categoryLabels[item.category] || item.category} · Seller: {item.seller?.firstName || item.seller?.username || 'Student'}
                        </p>
                        <strong>EGP {item.price}</strong>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <Link to={`/items/${item.id}`} className="market-sell" style={{ padding: '0.4rem 0.75rem', fontSize: '0.88rem' }}>
                        View / Chat
                        </Link>
                        <button
                        type="button"
                        className="market-sell"
                        onClick={() => handleRemoveFromCart(item.id)}
                        style={{ padding: '0.4rem 0.75rem', fontSize: '0.88rem', color: '#b91c1c' }}
                        >
                        Remove
                        </button>
                    </div>
                    </div>
                ))}

                <div
                    style={{
                    marginTop: '0.5rem',
                    padding: '1.1rem 1.25rem',
                    borderRadius: '14px',
                    border: '1px solid rgba(44, 30, 20, 0.18)',
                    background: '#fcfaf6',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1rem'
                    }}
                >
                    <div>
                    <span style={{ display: 'block', fontSize: '0.88rem', opacity: 0.75 }}>Total ({inCart.length} {inCart.length === 1 ? 'item' : 'items'})</span>
                    <strong style={{ fontSize: '1.35rem' }}>EGP {totalCartPrice}</strong>
                    </div>
                    <button
                    type="button"
                    className="market-primary"
                    disabled={isCheckingOut}
                    onClick={handleCheckout}
                    >
                    {isCheckingOut ? 'Completing purchase…' : 'Complete Purchase'}
                    </button>
                </div>
                </div>
            )}
            </>
        )}
        {!loading && activeTab === 'purchased' && (
            <>
            {purchased.length === 0 ? (
                <div style={{ padding: '2rem 0' }}>
                <p>You haven&apos;t purchased any items yet. Items you buy will appear here for easy reference.</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                {purchased.map(item => (
                    <div
                    key={item.id}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '1rem',
                        padding: '0.9rem 1rem',
                        borderRadius: '14px',
                        border: '1px solid rgba(44, 30, 20, 0.14)',
                        background: 'rgba(255, 255, 255, 0.65)'
                    }}
                    >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', minWidth: '220px', flex: 1 }}>
                        {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.title} style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: '10px' }} />
                        ) : (
                        <div style={{ width: '72px', height: '72px', borderRadius: '10px', background: 'rgba(0,0,0,0.06)', display: 'grid', placeItems: 'center', fontSize: '0.75rem' }}>
                            No img
                        </div>
                        )}
                        <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <Link to={`/items/${item.id}`} style={{ fontWeight: 700, fontSize: '1.05rem', textDecoration: 'none', color: 'inherit' }}>
                            {item.title}
                            </Link>
                            <span style={{ fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '999px', background: 'rgba(22, 101, 52, 0.12)', color: '#166534', fontWeight: 600 }}>
                            Purchased
                            </span>
                        </div>
                        <p style={{ margin: '0.2rem 0', fontSize: '0.86rem', opacity: 0.75 }}>
                            Bought on {item.purchasedAt ? new Date(item.purchasedAt).toLocaleDateString() : '—'} · Seller: {item.seller?.firstName || item.seller?.username || 'Student'}
                        </p>
                        <strong>EGP {item.price}</strong>
                        </div>
                    </div>

                    <Link to={`/items/${item.id}`} className="market-sell" style={{ padding: '0.4rem 0.8rem', fontSize: '0.88rem' }}>
                        View item
                    </Link>
                    </div>
                ))}
                </div>
            )}
            </>
        )}
        </section>
    </main>
    </div>
)
}
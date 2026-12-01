import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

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

export default function MyListingsSection({ user }) {
const sellerId = String(user?.id || user?._id || '')

const [state, setState] = useState({ sellerId: '', items: [], error: '' })
const [statusFilter, setStatusFilter] = useState('all')
const [deletingId, setDeletingId] = useState('')
const [notice, setNotice] = useState('')

const loading = Boolean(sellerId) && state.sellerId !== sellerId
const items = state.sellerId === sellerId ? state.items : []
const error = state.sellerId === sellerId ? state.error : ''

useEffect(() => {
if (!sellerId) return
const controller = new AbortController()

fetch(`/api/items?seller=${encodeURIComponent(sellerId)}&status=all`, {
    credentials: 'include',
    signal: controller.signal
})
    .then(async res => {
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not load your listings.')
    if (!controller.signal.aborted) {
        setState({ sellerId, items: data.items ?? [], error: '' })
    }
    })
    .catch(err => {
    if (!controller.signal.aborted) {
        setState({ sellerId, items: [], error: err.message || 'Could not load your listings.' })
    }
    })

return () => controller.abort()
}, [sellerId])

async function handleDelete(itemId, title) {
if (deletingId) return
const confirmed = window.confirm(`Delete "${title}" permanently?`)
if (!confirmed) return

setDeletingId(itemId)
setNotice('')
try {
    const res = await fetch(`/api/items/${itemId}`, {
    method: 'DELETE',
    credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not delete item.')

    setState(prev => ({
    ...prev,
    items: prev.items.filter(item => item.id !== itemId)
    }))
    setNotice('Listing deleted.')
} catch (err) {
    setNotice(err.message || 'Could not delete item.')
} finally {
    setDeletingId('')
}
}

if (!sellerId) return null

const availableCount = items.filter(i => i.status === 'available').length
const soldCount = items.filter(i => i.status === 'sold').length

const filteredItems = items.filter(item => {
if (statusFilter === 'available') return item.status === 'available'
if (statusFilter === 'sold') return item.status === 'sold'
return true
})

return (
<section className="profile-section" aria-labelledby="my-listings-heading">
    <div
    style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem',
        marginBottom: '0.9rem'
    }}
    >
    <div>
        <h2 id="my-listings-heading" style={{ margin: 0 }}>My Listings ({items.length})</h2>
        <p style={{ margin: '0.2rem 0 0', fontSize: '0.88rem', opacity: 0.78 }}>
        Manage the items you listed on UniTrade.
        </p>
    </div>

    <Link
        to="/sell"
        style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.55rem 1rem',
        borderRadius: '10px',
        backgroundColor: '#24170e',
        color: '#f5efe6',
        fontWeight: 700,
        fontSize: '0.9rem',
        textDecoration: 'none',
        border: '1px solid #24170e'
        }}
    >
        + Sell new item
    </Link>
    </div>

    {items.length > 0 && (
    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {[
        { key: 'all', label: `All (${items.length})` },
        { key: 'available', label: `Available (${availableCount})` },
        { key: 'sold', label: `Sold (${soldCount})` }
        ].map(tab => {
        const active = statusFilter === tab.key
        return (
            <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '10px',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: active ? '#24170e' : 'rgba(44, 30, 20, 0.22)',
                backgroundColor: active ? '#24170e' : '#ffffff',
                color: active ? '#f5efe6' : '#24170e'
            }}
            >
            {tab.label}
            </button>
        )
        })}
    </div>
    )}

    {notice && <p role="status" className="profile-notice">{notice}</p>}
    {loading && <p role="status">Loading your listings…</p>}
    {!loading && error && <p role="alert" className="register-status password-error">{error}</p>}

    {!loading && !error && items.length === 0 && (
    <div style={{ padding: '0.75rem 0' }}>
        <p style={{ margin: '0 0 0.75rem', opacity: 0.8 }}>
        You haven&apos;t listed any items for sale yet.
        </p>
        <Link
        to="/sell"
        style={{
            display: 'inline-block',
            padding: '0.5rem 0.95rem',
            borderRadius: '10px',
            backgroundColor: '#24170e',
            color: '#f5efe6',
            fontWeight: 600,
            fontSize: '0.88rem',
            textDecoration: 'none'
        }}
        >
        List your first item
        </Link>
    </div>
    )}

    {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
    <p style={{ opacity: 0.78, margin: '0.5rem 0' }}>
        No {statusFilter} listings right now.
    </p>
    )}

    {!loading && !error && filteredItems.length > 0 && (
    <div style={{ display: 'grid', gap: '0.85rem' }}>
        {filteredItems.map(item => {
        const isSold = item.status === 'sold'
        return (
            <div
            key={item.id}
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.9rem',
                padding: '0.85rem 1rem',
                borderRadius: '12px',
                border: '1px solid rgba(44, 30, 20, 0.14)',
                background: '#ffffff'
            }}
            >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 240px', minWidth: 0 }}>
                {item.imageUrl ? (
                <img
                    src={item.imageUrl}
                    alt={item.title}
                    style={{ width: '68px', height: '68px', objectFit: 'cover', borderRadius: '10px', flexShrink: 0 }}
                />
                ) : (
                <div style={{ width: '68px', height: '68px', borderRadius: '10px', background: 'rgba(0,0,0,0.06)', display: 'grid', placeItems: 'center', fontSize: '0.72rem', flexShrink: 0 }}>
                    No img
                </div>
                )}

                <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Link
                    to={`/items/${item.id}`}
                    style={{
                        fontWeight: 700,
                        fontSize: '1.02rem',
                        textDecoration: 'none',
                        color: '#24170e',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                    >
                    {item.title}
                    </Link>
                    <span
                    style={{
                        fontSize: '0.74rem',
                        padding: '0.14rem 0.55rem',
                        borderRadius: '999px',
                        fontWeight: 600,
                        background: isSold ? 'rgba(180, 83, 9, 0.14)' : 'rgba(22, 101, 52, 0.12)',
                        color: isSold ? '#92400e' : '#166534'
                    }}
                    >
                    {isSold ? 'Sold' : 'Available'}
                    </span>
                </div>

                <p style={{ margin: '0.2rem 0', fontSize: '0.84rem', opacity: 0.75 }}>
                    {categoryLabels[item.category] || item.category} · {conditionLabels[item.condition] || item.condition}
                </p>
                <strong>EGP {item.price}</strong>
                </div>
            </div>

            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <Link
                to={`/items/${item.id}`}
                className="profile-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.84rem' }}
                >
                View
                </Link>
                <Link
                to={`/items/${item.id}/edit`}
                className="profile-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.84rem' }}
                >
                Edit
                </Link>
                <button
                type="button"
                className="profile-secondary"
                disabled={deletingId === item.id}
                onClick={() => handleDelete(item.id, item.title)}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.84rem', color: '#b91c1c' }}
                >
                {deletingId === item.id ? 'Deleting…' : 'Delete'}
                </button>
            </div>
            </div>
        )
        })}
    </div>
    )}
</section>
)
}
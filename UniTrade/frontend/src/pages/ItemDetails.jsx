import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import './Register.css'
import './Profile.css'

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

export default function ItemDetails({ user }) {
const { id } = useParams()
const navigate = useNavigate()

const [state, setState] = useState({ id: '', item: null, comments: [], error: '' })
const [isDeleting, setIsDeleting] = useState(false)
const [actionError, setActionError] = useState('')
const [notice, setNotice] = useState('')

const [isFavorited, setIsFavorited] = useState(false)
const [cartStatus, setCartStatus] = useState('none') // 'none' | 'in-cart' | 'purchased'
const [isStartingChat, setIsStartingChat] = useState(false)

const [commentText, setCommentText] = useState('')
const [isPostingComment, setIsPostingComment] = useState(false)

const [selectedStars, setSelectedStars] = useState(5)
const [hoveredStar, setHoveredStar] = useState(0)
const [isRating, setIsRating] = useState(false)

const loading = state.id !== id
const item = state.id === id ? state.item : null
const comments = state.id === id ? state.comments : []
const error = state.id === id ? state.error : ''

useEffect(() => {
    const controller = new AbortController()

    fetch(`/api/items/${id}`, { credentials: 'include', signal: controller.signal })
    .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Could not load item details.')
        if (!controller.signal.aborted) {
        setState({
            id,
            item: data.item,
            comments: data.comments ?? [],
            error: ''
        })
        }
    })
    .catch(err => {
        if (!controller.signal.aborted) {
        setState({
            id,
            item: null,
            comments: [],
            error: err.message || 'Could not load item details.'
        })
        }
    })

    if (user) {
    Promise.all([
        fetch('/api/favorites', { credentials: 'include', signal: controller.signal }).then(r => r.ok ? r.json() : null),
        fetch('/api/cart', { credentials: 'include', signal: controller.signal }).then(r => r.ok ? r.json() : null)
    ])
        .then(([favData, cartData]) => {
        if (controller.signal.aborted) return
        if (favData?.favoriteIds) {
            setIsFavorited(favData.favoriteIds.map(String).includes(String(id)))
        }
        if (cartData) {
            if ((cartData.purchasedIds ?? []).map(String).includes(String(id))) {
            setCartStatus('purchased')
            } else if ((cartData.inCartIds ?? []).map(String).includes(String(id))) {
            setCartStatus('in-cart')
            } else {
            setCartStatus('none')
            }
        }
        })
        .catch(() => {})
    }

    return () => controller.abort()
}, [id, user])

const currentUserId = String(user?.id || user?._id || '')
const isOwner = Boolean(currentUserId && item?.seller?.id && currentUserId === String(item.seller.id))

async function handleToggleFavorite() {
    if (!user) return navigate('/login')
    setActionError('')
    try {
    const res = await fetch(`/api/favorites/${id}/toggle`, {
        method: 'POST',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not update favorites.')
    setIsFavorited(Boolean(data.favorited))
    setNotice(data.favorited ? 'Saved to your favorites ♥' : 'Removed from favorites.')
    } catch (err) {
    setActionError(err.message || 'Could not update favorites.')
    }
}

async function handleAddToCart() {
    if (!user) return navigate('/login')
    setActionError('')
    try {
    const res = await fetch(`/api/cart/${id}`, {
        method: 'POST',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not add to cart.')
    setCartStatus('in-cart')
    setNotice('Added to your cart 🛒')
    } catch (err) {
    setActionError(err.message || 'Could not add to cart.')
    }
}

async function handleStartChat() {
    if (!user) return navigate('/login')
    if (isStartingChat) return
    setIsStartingChat(true)
    setActionError('')
    try {
    const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ itemId: id })
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not open chat.')
    navigate(`/messages?c=${data.conversation.id}`)
    } catch (err) {
    setActionError(err.message || 'Could not open chat.')
    setIsStartingChat(false)
    }
}

async function handleDelete() {
    if (isDeleting) return
    const confirmed = window.confirm('Are you sure you want to delete this listing permanently?')
    if (!confirmed) return

    setIsDeleting(true)
    setActionError('')
    try {
    const res = await fetch(`/api/items/${id}`, {
        method: 'DELETE',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not delete the listing.')
    navigate('/', { replace: true })
    } catch (err) {
    setActionError(err.message || 'Could not delete the listing.')
    setIsDeleting(false)
    }
}

async function handleAddComment(event) {
    event.preventDefault()
    const trimmed = commentText.trim()
    if (!trimmed || isPostingComment) return

    setIsPostingComment(true)
    setActionError('')
    setNotice('')
    try {
    const res = await fetch(`/api/items/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text: trimmed })
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not post comment.')

    setState(prev => ({
        ...prev,
        comments: [data.comment, ...prev.comments]
    }))
    setCommentText('')
    setNotice('Comment posted.')
    } catch (err) {
    setActionError(err.message || 'Could not post comment.')
    } finally {
    setIsPostingComment(false)
    }
}

async function handleRateSeller(starsValue) {
    if (!item?.seller?.id || isRating) return
    setSelectedStars(starsValue)
    setIsRating(true)
    setActionError('')
    setNotice('')
    try {
    const res = await fetch(`/api/items/sellers/${item.seller.id}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ stars: starsValue })
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not submit rating.')

    setState(prev => ({
        ...prev,
        item: prev.item
        ? {
            ...prev.item,
            seller: {
                ...prev.item.seller,
                averageRating: data.averageRating,
                ratingsCount: data.ratingsCount
            }
            }
        : null
    }))
    setNotice(`Rated seller ${starsValue} / 5 stars.`)
    } catch (err) {
    setActionError(err.message || 'Could not submit rating.')
    } finally {
    setIsRating(false)
    }
}

const sellerUniversity = item?.seller?.university === 'other'
    ? item.seller.otherUniversity
    : item?.seller?.university

const activeStarDisplay = hoveredStar || selectedStars

return (
    <main className="register-page profile-page">
    <div className="profile-navigation" style={{ maxWidth: '880px', width: '100%' }}>
        <Brand className="profile-brand" />
        <Link to="/" className="profile-home">
        <span aria-hidden="true">←</span> Back to listings
        </Link>
    </div>

    <article className="register-card profile-card" style={{ maxWidth: '880px', width: '100%' }}>
        {loading && <p role="status">Loading item details…</p>}
        {!loading && error && <p role="alert" className="register-status password-error">{error}</p>}

        {!loading && !error && item && (
        <>
            <header className="profile-header" style={{ padding: '1.25rem 1.5rem' }}>
            <div className="profile-identity">
                <p style={{ opacity: 0.8, marginBottom: '0.2rem', fontSize: '0.9rem' }}>
                {categoryLabels[item.category] || item.category} · {conditionLabels[item.condition] || item.condition}
                {item.status === 'sold' ? ' · SOLD' : ''}
                </p>
                <h1 style={{ fontSize: '1.65rem' }}>{item.title}</h1>
                <p style={{ fontSize: '1.2rem', fontWeight: 700, marginTop: '0.25rem' }}>
                EGP {item.price}
                </p>
            </div>

            {isOwner ? (
                <div className="profile-menu">
                <Link className="profile-secondary" to={`/items/${item.id}/edit`}>
                    Edit listing
                </Link>
                <button
                    className="profile-login"
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDelete}
                >
                    {isDeleting ? 'Deleting…' : 'Delete'}
                </button>
                </div>
            ) : (
                <div className="profile-menu" style={{ flexWrap: 'wrap' }}>
                <button
                    type="button"
                    className="profile-secondary"
                    onClick={handleToggleFavorite}
                    style={{ color: isFavorited ? '#dc2626' : undefined }}
                >
                    {isFavorited ? '♥ Favorited' : '♡ Love'}
                </button>

                {item.status === 'available' && (
                    <button
                    type="button"
                    className="profile-secondary"
                    disabled={cartStatus !== 'none'}
                    onClick={handleAddToCart}
                    >
                    {cartStatus === 'purchased'
                        ? '✓ Purchased'
                        : cartStatus === 'in-cart'
                        ? '✓ In cart'
                        : '🛒 Add to cart'}
                    </button>
                )}

                <button
                    type="button"
                    className="profile-login"
                    disabled={isStartingChat}
                    onClick={handleStartChat}
                >
                    {isStartingChat ? 'Opening chat…' : '💬 Chat with seller'}
                </button>
                </div>
            )}
            </header>

            {notice && <p role="status" className="profile-notice">{notice}</p>}
            {actionError && <p role="alert" className="register-status password-error">{actionError}</p>}

            <div
            style={{
                display: 'grid',
                gridTemplateColumns: item.imageUrl ? 'repeat(auto-fit, minmax(240px, 1fr))' : '1fr',
                gap: '1.25rem',
                alignItems: 'start',
                marginTop: '1rem'
            }}
            >
            {item.imageUrl && (
                <div
                style={{
                    borderRadius: '12px',
                    overflow: 'hidden',
                    border: '1px solid rgba(44, 30, 20, 0.1)',
                    background: 'rgba(0,0,0,0.03)',
                    maxWidth: '340px'
                }}
                >
                <img
                    src={item.imageUrl}
                    alt={item.title}
                    style={{ width: '100%', height: '240px', objectFit: 'cover', display: 'block' }}
                />
                </div>
            )}

            <section className="profile-section" style={{ margin: 0 }}>
                <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>Description</h2>
                <p style={{ whiteSpace: 'pre-line', lineHeight: 1.6, margin: 0 }}>{item.description}</p>
            </section>
            </div>

            <section className="profile-section" style={{ marginTop: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Seller information</h2>

                {user && !isOwner && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>Rate seller:</span>
                    <div
                    role="radiogroup"
                    aria-label="Rate seller from 1 to 5 stars"
                    onMouseLeave={() => setHoveredStar(0)}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.15rem',
                        padding: '0.25rem 0.6rem',
                        borderRadius: '999px',
                        border: '1px solid rgba(44, 30, 20, 0.18)',
                        background: '#fff'
                    }}
                    >
                    {[1, 2, 3, 4, 5].map(star => (
                        <button
                        key={star}
                        type="button"
                        disabled={isRating}
                        aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                        onMouseEnter={() => setHoveredStar(star)}
                        onClick={() => handleRateSeller(star)}
                        style={{
                            background: 'none',
                            border: 'none',
                            padding: '0 0.12rem',
                            fontSize: '1.35rem',
                            lineHeight: 1,
                            cursor: isRating ? 'wait' : 'pointer',
                            color: star <= activeStarDisplay ? '#d97706' : '#d1c7bc'
                        }}
                        >
                        ★
                        </button>
                    ))}
                    </div>
                </div>
                )}
            </div>

            <div
                style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '0.75rem 1.25rem'
                }}
            >
                <div>
                <span style={{ display: 'block', fontSize: '0.8rem', opacity: 0.7 }}>Name</span>
                <strong>{[item.seller?.firstName, item.seller?.lastName].filter(Boolean).join(' ') || '—'}</strong>
                </div>
                <div>
                <span style={{ display: 'block', fontSize: '0.8rem', opacity: 0.7 }}>Username</span>
                <strong>{item.seller?.username ? `@${item.seller.username}` : '—'}</strong>
                </div>
                <div>
                <span style={{ display: 'block', fontSize: '0.8rem', opacity: 0.7 }}>University &amp; Major</span>
                <strong>{[sellerUniversity, item.seller?.major].filter(Boolean).join(' · ') || '—'}</strong>
                </div>
                <div>
                <span style={{ display: 'block', fontSize: '0.8rem', opacity: 0.7 }}>Contact</span>
                {item.seller?.email
                    ? <a href={`mailto:${item.seller.email}`} style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.seller.email}</a>
                    : <strong>—</strong>}
                </div>
                <div>
                <span style={{ display: 'block', fontSize: '0.8rem', opacity: 0.7 }}>Rating</span>
                <strong>
                    {item.seller?.ratingsCount > 0
                    ? `★ ${item.seller.averageRating} / 5 (${item.seller.ratingsCount})`
                    : 'No ratings yet'}
                </strong>
                </div>
            </div>
            </section>

            <section className="profile-section" style={{ marginTop: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Questions &amp; Comments ({comments.length})</h2>
                {!isOwner && (
                <button type="button" className="profile-secondary" onClick={handleStartChat} style={{ padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}>
                    💬 Prefer private chat? Message seller
                </button>
                )}
            </div>

            {user ? (
                <form onSubmit={handleAddComment} style={{ margin: '0.75rem 0 1.25rem' }}>
                <fieldset className="register-fields profile-fields" disabled={isPostingComment}>
                    <label className="register-field">
                    Ask a public question or leave a comment
                    <textarea
                        rows={2}
                        maxLength={500}
                        value={commentText}
                        onChange={e => setCommentText(e.target.value)}
                        placeholder="e.g., Is the price negotiable? Where can we meet on campus?"
                        required
                    />
                    </label>
                    <div className="profile-actions">
                    <button className="register-submit" type="submit">
                        {isPostingComment ? 'Posting…' : 'Post comment'}
                    </button>
                    </div>
                </fieldset>
                </form>
            ) : (
                <p style={{ margin: '0.75rem 0 1.25rem' }}>
                <Link to="/login">Log in</Link> to ask a question, chat with the seller, or rate them.
                </p>
            )}

            {comments.length === 0 ? (
                <p style={{ opacity: 0.75, margin: 0 }}>No comments yet. Be the first to ask a question!</p>
            ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
                {comments.map(comment => (
                    <li
                    key={comment.id}
                    style={{
                        padding: '0.8rem 1rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(0,0,0,0.09)',
                        background: 'rgba(255,255,255,0.45)'
                    }}
                    >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                        <strong>
                        {[comment.author?.firstName, comment.author?.lastName].filter(Boolean).join(' ') || comment.author?.username || 'Student'}
                        {comment.author?.username ? ` (@${comment.author.username})` : ''}
                        </strong>
                        <span style={{ fontSize: '0.82rem', opacity: 0.7 }}>
                        {comment.createdAt ? new Date(comment.createdAt).toLocaleDateString() : ''}
                        </span>
                    </div>
                    <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{comment.text}</p>
                    </li>
                ))}
                </ul>
            )}
            </section>
        </>
        )}
    </article>
    </main>
)
}
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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

const sidebarFieldStyle = {
display: 'flex',
flexDirection: 'column',
gap: '0.3rem',
fontSize: '0.86rem',
fontWeight: 600,
minWidth: 0
}

const sidebarControlStyle = {
width: '100%',
minWidth: 0,
boxSizing: 'border-box',
padding: '0.5rem 0.65rem',
borderRadius: '10px',
border: '1px solid rgba(44, 30, 20, 0.22)',
background: '#fff',
fontSize: '0.92rem'
}

export default function Browse({ user, onLogout }) {
const navigate = useNavigate()
const [searchParams, setSearchParams] = useSearchParams()
const [menuOpen, setMenuOpen] = useState(false)
const menuButton = useRef(null)

const selectedCategory = searchParams.get('category') || 'all'
const selectedCondition = searchParams.get('condition') || 'all'
const minPrice = searchParams.get('minPrice') || ''
const maxPrice = searchParams.get('maxPrice') || ''
const sortBy = searchParams.get('sort') || 'newest'
const urlSearch = searchParams.get('search') || ''
const viewMode = searchParams.get('view') === 'list' ? 'list' : 'grid'

const [searchInput, setSearchInput] = useState(urlSearch)
const [quickNotice, setQuickNotice] = useState('')

const [userLists, setUserLists] = useState({ userId: '', favoriteIds: [], cartIds: [] })
const currentUserId = String(user?.id || user?._id || '')
const favoriteIds = new Set(userLists.userId === currentUserId ? userLists.favoriteIds : [])
const cartIds = new Set(userLists.userId === currentUserId ? userLists.cartIds : [])

function updateParam(key, value, defaultValue = '') {
    const next = new URLSearchParams(searchParams)
    if (!value || value === defaultValue) {
    next.delete(key)
    } else {
    next.set(key, value)
    }
    setSearchParams(next, { replace: true })
}

useEffect(() => {
    const timer = setTimeout(() => {
    const trimmed = searchInput.trim()
    if (trimmed !== urlSearch) {
        const next = new URLSearchParams(searchParams)
        if (trimmed) next.set('search', trimmed)
        else next.delete('search')
        setSearchParams(next, { replace: true })
    }
    }, 180)
    return () => clearTimeout(timer)
}, [searchInput, urlSearch, searchParams, setSearchParams])
useEffect(() => {
    if (!currentUserId) return
    const controller = new AbortController()

    Promise.all([
    fetch('/api/favorites', { credentials: 'include', signal: controller.signal }).then(r => r.ok ? r.json() : null),
    fetch('/api/cart', { credentials: 'include', signal: controller.signal }).then(r => r.ok ? r.json() : null)
    ])
    .then(([favData, cartData]) => {
        if (controller.signal.aborted) return
        setUserLists({
        userId: currentUserId,
        favoriteIds: (favData?.favoriteIds ?? []).map(String),
        cartIds: (cartData?.inCartIds ?? []).map(String)
        })
    })
    .catch(() => {})

    return () => controller.abort()
}, [currentUserId])

const requestKey = `${selectedCategory}|${selectedCondition}|${minPrice}|${maxPrice}|${sortBy}|${urlSearch}`
const [fetchState, setFetchState] = useState({ key: '', items: [], error: '' })

const loading = fetchState.key !== requestKey
const items = fetchState.key === requestKey ? fetchState.items : []
const error = fetchState.key === requestKey ? fetchState.error : ''

useEffect(() => {
    const controller = new AbortController()

    const params = new URLSearchParams()
    if (selectedCategory !== 'all') params.set('category', selectedCategory)
    if (selectedCondition !== 'all') params.set('condition', selectedCondition)
    if (minPrice !== '' && Number(minPrice) >= 0) params.set('minPrice', minPrice)
    if (maxPrice !== '' && Number(maxPrice) >= 0) params.set('maxPrice', maxPrice)
    if (sortBy !== 'newest') params.set('sort', sortBy)
    if (urlSearch) params.set('search', urlSearch)

    const queryString = params.toString()
    const url = queryString ? `/api/items?${queryString}` : '/api/items'

    fetch(url, { credentials: 'include', signal: controller.signal })
    .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Could not load items.')
        if (!controller.signal.aborted) {
        setFetchState({ key: requestKey, items: data.items ?? [], error: '' })
        }
    })
    .catch(err => {
        if (!controller.signal.aborted) {
        setFetchState({ key: requestKey, items: [], error: err.message || 'Could not load items.' })
        }
    })

    return () => controller.abort()
}, [selectedCategory, selectedCondition, minPrice, maxPrice, sortBy, urlSearch, requestKey])

async function handleToggleFavorite(event, itemId) {
    event.stopPropagation()
    if (!user) return navigate('/login')
    setQuickNotice('')
    try {
    const res = await fetch(`/api/favorites/${itemId}/toggle`, {
        method: 'POST',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not update favorites.')
    setUserLists(prev => {
        const nextFavs = new Set(prev.favoriteIds)
        if (data.favorited) nextFavs.add(String(itemId))
        else nextFavs.delete(String(itemId))
        return { ...prev, userId: currentUserId, favoriteIds: [...nextFavs] }
    })
    } catch (err) {
    setQuickNotice(err.message || 'Could not update favorites.')
    }
}

async function handleAddToCart(event, itemId) {
    event.stopPropagation()
    if (!user) return navigate('/login')
    setQuickNotice('')
    try {
    const res = await fetch(`/api/cart/${itemId}`, {
        method: 'POST',
        credentials: 'include'
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || 'Could not add to cart.')
    setUserLists(prev => ({
        ...prev,
        userId: currentUserId,
        cartIds: [...new Set([...prev.cartIds, String(itemId)])]
    }))
    setQuickNotice('Added to cart 🛒')
    } catch (err) {
    setQuickNotice(err.message || 'Could not add to cart.')
    }
}

const activeChips = [
    selectedCategory !== 'all' ? { key: 'category', label: categoryLabels[selectedCategory] || selectedCategory } : null,
    selectedCondition !== 'all' ? { key: 'condition', label: conditionLabels[selectedCondition] || selectedCondition } : null,
    minPrice !== '' ? { key: 'minPrice', label: `Min: EGP ${minPrice}` } : null,
    maxPrice !== '' ? { key: 'maxPrice', label: `Max: EGP ${maxPrice}` } : null,
    urlSearch !== '' ? { key: 'search', label: `"${urlSearch}"` } : null
].filter(Boolean)

const hasActiveFilters = activeChips.length > 0 || sortBy !== 'newest'

function resetAllFilters() {
    setSearchInput('')
    const next = new URLSearchParams()
    if (viewMode === 'list') next.set('view', 'list')
    setSearchParams(next, { replace: true })
}

const displayedFavCount = user ? favoriteIds.size : 0
const displayedCartCount = user ? cartIds.size : 0

return (
    <div className="market-page">
    <header className="market-header">
        <nav className="market-width market-nav" aria-label="Main navigation">
        <Brand className="market-brand" onClick={() => setMenuOpen(false)} />
        <button
            ref={menuButton}
            className="market-menu-toggle"
            type="button"
            aria-controls="browse-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            onClick={() => setMenuOpen(open => !open)}
        >
            <span aria-hidden="true" />
        </button>
        <div className="market-nav-items" id="browse-navigation" data-open={menuOpen}>
            <div className="market-links">
            <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
            <Link to="/browse" aria-current="page" onClick={() => setMenuOpen(false)}>Browse</Link>
            </div>
            <div className="market-account">
            <Link to={user ? '/favorites' : '/login'} onClick={() => setMenuOpen(false)}>
                Favorites{displayedFavCount > 0 ? ` (${displayedFavCount})` : ''}
            </Link>
            <Link to={user ? '/cart' : '/login'} onClick={() => setMenuOpen(false)}>
                Cart{displayedCartCount > 0 ? ` (${displayedCartCount})` : ''}
            </Link>
            {user ? (
                <>
                <Link to="/messages" onClick={() => setMenuOpen(false)}>Messages</Link>
                <Link to="/sell" onClick={() => setMenuOpen(false)}>+ Sell</Link>
                <Link to="/profile" onClick={() => setMenuOpen(false)}>My profile</Link>
                <button type="button" onClick={onLogout}>Log out</button>
                </>
            ) : (
                <Link to="/login" onClick={() => setMenuOpen(false)}>Log in</Link>
            )}
            </div>
        </div>
        </nav>
    </header>

    <main className="market-width market-main">
        <section style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
            <div>
            <h1 style={{ margin: 0 }}>Browse Marketplace</h1>
            <p style={{ margin: '0.2rem 0 0', opacity: 0.78 }}>
                Search and filter campus listings in real time.
            </p>
            </div>
            <Link to="/" className="market-sell">← Back to Home</Link>
        </div>

        <form
            className="market-search"
            aria-label="Search listings"
            onSubmit={e => e.preventDefault()}
            style={{ margin: 0 }}
        >
            <label htmlFor="browse-search-input">Search items</label>
            <input
            id="browse-search-input"
            type="search"
            autoComplete="off"
            placeholder="Type title or keyword to filter instantly..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            />
            {searchInput && (
            <button
                type="button"
                onClick={() => {
                setSearchInput('')
                updateParam('search', '')
                }}
            >
                Clear
            </button>
            )}
        </form>
        </section>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start' }}>
        <aside
            aria-label="Filters"
            style={{
            flex: '1 1 240px',
            maxWidth: '100%',
            padding: '1.1rem',
            borderRadius: '16px',
            border: '1px solid rgba(44, 30, 20, 0.14)',
            background: 'rgba(255, 255, 255, 0.65)',
            display: 'grid',
            gap: '0.95rem'
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Filters</h2>
            {hasActiveFilters && (
                <button
                type="button"
                onClick={resetAllFilters}
                style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    textDecoration: 'underline',
                    cursor: 'pointer'
                }}
                >
                Reset all
                </button>
            )}
            </div>

            <label style={sidebarFieldStyle}>
            Category
            <select
                value={selectedCategory}
                onChange={e => updateParam('category', e.target.value, 'all')}
                style={sidebarControlStyle}
            >
                <option value="all">All categories</option>
                <option value="books">Books</option>
                <option value="electronics">Electronics</option>
                <option value="summaries">Summaries</option>
                <option value="supplies">Supplies</option>
            </select>
            </label>

            <label style={sidebarFieldStyle}>
            Condition
            <select
                value={selectedCondition}
                onChange={e => updateParam('condition', e.target.value, 'all')}
                style={sidebarControlStyle}
            >
                <option value="all">Any condition</option>
                <option value="new">New</option>
                <option value="like-new">Like new</option>
                <option value="used">Used</option>
            </select>
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem' }}>
            <label style={sidebarFieldStyle}>
                Min (EGP)
                <input
                type="number"
                min={0}
                placeholder="0"
                value={minPrice}
                onChange={e => updateParam('minPrice', e.target.value)}
                style={sidebarControlStyle}
                />
            </label>

            <label style={sidebarFieldStyle}>
                Max (EGP)
                <input
                type="number"
                min={0}
                placeholder="Any"
                value={maxPrice}
                onChange={e => updateParam('maxPrice', e.target.value)}
                style={sidebarControlStyle}
                />
            </label>
            </div>

            <label style={sidebarFieldStyle}>
            Sort by
            <select
                value={sortBy}
                onChange={e => updateParam('sort', e.target.value, 'newest')}
                style={sidebarControlStyle}
            >
                <option value="newest">Newest first</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
            </select>
            </label>
        </aside>

        <section style={{ flex: '999 1 540px', minWidth: 0 }}>
            <div
            style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                marginBottom: '1rem',
                borderRadius: '14px',
                border: '1px solid rgba(44, 30, 20, 0.12)',
                background: '#fcfaf6'
            }}
            >
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                <strong style={{ fontSize: '0.95rem' }}>
                {loading ? 'Searching…' : `${items.length} ${items.length === 1 ? 'item' : 'items'} found`}
                </strong>

                {activeChips.map(chip => (
                <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                    if (chip.key === 'search') setSearchInput('')
                    updateParam(chip.key, '', 'all')
                    }}
                    style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(44, 30, 20, 0.2)',
                    background: 'rgba(44, 30, 20, 0.06)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                    }}
                >
                    {chip.label} <span aria-hidden="true">✕</span>
                </button>
                ))}
            </div>

            <div role="group" aria-label="Layout view" style={{ display: 'inline-flex', gap: '0.35rem' }}>
                <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                className={viewMode === 'grid' ? 'market-primary' : 'market-sell'}
                onClick={() => updateParam('view', 'grid', 'grid')}
                style={{ padding: '0.38rem 0.75rem', fontSize: '0.84rem' }}
                >
                ⊞ Grid
                </button>
                <button
                type="button"
                aria-pressed={viewMode === 'list'}
                className={viewMode === 'list' ? 'market-primary' : 'market-sell'}
                onClick={() => updateParam('view', 'list', 'grid')}
                style={{ padding: '0.38rem 0.75rem', fontSize: '0.84rem' }}
                >
                ☰ List
                </button>
            </div>
            </div>

            {quickNotice && (
            <p role="status" style={{ padding: '0.6rem 1rem', borderRadius: '10px', background: 'rgba(44, 30, 20, 0.08)', marginBottom: '1rem' }}>
                {quickNotice}
            </p>
            )}

            {loading && <p role="status">Loading items…</p>}
            {!loading && error && <p role="alert">{error}</p>}

            {!loading && !error && items.length === 0 && (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', borderRadius: '16px', border: '1px dashed rgba(44, 30, 20, 0.2)' }}>
                <p style={{ marginBottom: '1rem' }}>No items match your search or selected filters.</p>
                {hasActiveFilters ? (
                <button type="button" className="market-primary" onClick={resetAllFilters}>
                    Clear all filters
                </button>
                ) : (
                <Link className="market-primary" to={user ? '/sell' : '/login'}>
                    + List the first item
                </Link>
                )}
            </div>
            )}

            {!loading && !error && items.length > 0 && viewMode === 'grid' && (
            <ul className="market-grid market-listings">
                {items.map(item => {
                const isLoved = user && favoriteIds.has(String(item.id))
                const isInCart = user && cartIds.has(String(item.id))
                const isOwner = currentUserId && item.seller?.id && String(item.seller.id) === currentUserId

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
                        aria-label={isLoved ? 'Remove from favorites' : 'Save to favorites'}
                        onClick={e => handleToggleFavorite(e, item.id)}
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
                        color: isLoved ? '#dc2626' : '#2c1e14',
                        fontSize: '1.15rem',
                        display: 'grid',
                        placeItems: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 4px 10px rgba(0,0,0,0.08)'
                        }}
                    >
                        {isLoved ? '♥' : '♡'}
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
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem' }}>
                        <strong>EGP {item.price}</strong>
                        {!isOwner && (
                            <button
                            type="button"
                            className="market-sell"
                            disabled={isInCart}
                            onClick={e => handleAddToCart(e, item.id)}
                            style={{ padding: '0.32rem 0.65rem', fontSize: '0.8rem' }}
                            >
                            {isInCart ? '✓ In cart' : '+ Cart'}
                            </button>
                        )}
                        </div>
                    </div>
                    </li>
                )
                })}
            </ul>
            )}

            {!loading && !error && items.length > 0 && viewMode === 'list' && (
            <div style={{ display: 'grid', gap: '0.85rem' }}>
                {items.map(item => {
                const isLoved = user && favoriteIds.has(String(item.id))
                const isInCart = user && cartIds.has(String(item.id))
                const isOwner = currentUserId && item.seller?.id && String(item.seller.id) === currentUserId

                return (
                    <article
                    key={item.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => navigate(`/items/${item.id}`)}
                    onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        navigate(`/items/${item.id}`)
                        }
                    }}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '1rem',
                        padding: '0.85rem 1rem',
                        borderRadius: '14px',
                        border: '1px solid rgba(44, 30, 20, 0.14)',
                        background: 'rgba(255, 255, 255, 0.72)',
                        cursor: 'pointer'
                    }}
                    >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: '1 1 280px', minWidth: 0 }}>
                        {item.imageUrl ? (
                        <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            style={{ width: '110px', height: '90px', objectFit: 'cover', borderRadius: '10px', flexShrink: 0 }}
                        />
                        ) : (
                        <div style={{ width: '110px', height: '90px', borderRadius: '10px', background: 'rgba(0,0,0,0.05)', display: 'grid', placeItems: 'center', fontSize: '0.78rem', flexShrink: 0 }}>
                            No image
                        </div>
                        )}

                        <div style={{ minWidth: 0, flex: 1 }}>
                        <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.75 }}>
                            {categoryLabels[item.category] || item.category} · {conditionLabels[item.condition] || item.condition}
                        </p>
                        <h3 style={{ margin: '0.2rem 0', fontSize: '1.08rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.title}
                        </h3>
                        <p style={{ margin: 0, fontSize: '0.86rem', opacity: 0.8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.description}
                        </p>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginLeft: 'auto' }}>
                        <strong style={{ fontSize: '1.1rem', whiteSpace: 'nowrap' }}>EGP {item.price}</strong>

                        <button
                        type="button"
                        aria-label={isLoved ? 'Remove from favorites' : 'Save to favorites'}
                        onClick={e => handleToggleFavorite(e, item.id)}
                        style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '999px',
                            border: '1px solid rgba(44, 30, 20, 0.18)',
                            background: '#fff',
                            color: isLoved ? '#dc2626' : '#2c1e14',
                            fontSize: '1.1rem',
                            display: 'grid',
                            placeItems: 'center',
                            cursor: 'pointer'
                        }}
                        >
                        {isLoved ? '♥' : '♡'}
                        </button>

                        {!isOwner && (
                        <button
                            type="button"
                            className="market-sell"
                            disabled={isInCart}
                            onClick={e => handleAddToCart(e, item.id)}
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', whiteSpace: 'nowrap' }}
                        >
                            {isInCart ? '✓ In cart' : '+ Add to cart'}
                        </button>
                        )}
                    </div>
                    </article>
                )
                })}
            </div>
            )}
        </section>
        </div>
    </main>
    </div>
)
}
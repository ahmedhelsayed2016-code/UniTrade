import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import './Home.css'

const categories = [
  {
    slug: 'books',
    name: 'Books',
    description: 'Course textbooks and reference guides',
    icon: 'M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v13'
  },
  {
    slug: 'electronics',
    name: 'Electronics',
    description: 'Calculators, laptops, headphones, and accessories',
    icon: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h2a2 2 0 0 1 2 2v3H6a2 2 0 0 1-2-2v-3Zm16 0h-2a2 2 0 0 0-2 2v3h2a2 2 0 0 0 2-2v-3Z'
  },
  {
    slug: 'summaries',
    name: 'Summaries',
    description: 'Lecture notes, study guides, and exam prep',
    icon: 'M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 1v4h4M9 13h6M9 17h4'
  },
  {
    slug: 'supplies',
    name: 'Supplies',
    description: 'Stationery, drafting tools, and campus gear',
    icon: 'm5 17 12-12 3 3L8 20H5v-3Zm8-8 3 3M4 8l4-4 2 2'
  }
]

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

function showSection(id) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start' })
}

export default function Home({ user, onLogout }) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)

  const [userLists, setUserLists] = useState({ userId: '', favoriteIds: [], cartIds: [] })
  const [quickNotice, setQuickNotice] = useState('')

  const [latestState, setLatestState] = useState({ loaded: false, items: [], error: '' })

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false)
  const [searchState, setSearchState] = useState({ query: '', items: [] })

  const currentUserId = String(user?.id || user?._id || '')
  const favoriteIds = new Set(userLists.userId === currentUserId ? userLists.favoriteIds : [])
  const cartIds = new Set(userLists.userId === currentUserId ? userLists.cartIds : [])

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

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/items', { credentials: 'include', signal: controller.signal })
      .then(async res => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Could not load items.')
        if (!controller.signal.aborted) {
          setLatestState({ loaded: true, items: data.items ?? [], error: '' })
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setLatestState({ loaded: true, items: [], error: err.message || 'Could not load items.' })
        }
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 180)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    if (!debouncedSearch) return
    const controller = new AbortController()

    fetch(`/api/items?search=${encodeURIComponent(debouncedSearch)}`, {
      credentials: 'include',
      signal: controller.signal
    })
      .then(async res => {
        const data = await res.json()
        if (!controller.signal.aborted && res.ok) {
          setSearchState({ query: debouncedSearch, items: data.items ?? [] })
        }
      })
      .catch(() => {})

    return () => controller.abort()
  }, [debouncedSearch])

  function jumpTo(id) {
    setMenuOpen(false)
    requestAnimationFrame(() => showSection(id))
  }

  function closeOnEscape(event) {
    if (event.key === 'Escape') {
      setSearchDropdownOpen(false)
      if (menuOpen) {
        setMenuOpen(false)
        menuButton.current?.focus()
      }
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    const trimmed = searchInput.trim()
    setSearchDropdownOpen(false)
    navigate(trimmed ? `/browse?search=${encodeURIComponent(trimmed)}` : '/browse')
  }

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

  const displayedFavCount = user ? favoriteIds.size : 0
  const displayedCartCount = user ? cartIds.size : 0
  const searchingDropdown = Boolean(debouncedSearch) && searchState.query !== debouncedSearch
  const dropdownItems = searchState.query === debouncedSearch ? searchState.items : []

  return (
    <div className="market-page" onKeyDown={closeOnEscape}>
      <header className="market-header">
        <nav className="market-width market-nav" aria-label="Main navigation">
          <Brand className="market-brand" onClick={() => setMenuOpen(false)} />
          <button
            ref={menuButton}
            className="market-menu-toggle"
            type="button"
            aria-controls="market-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            onClick={() => setMenuOpen(open => !open)}
          >
            <span aria-hidden="true" />
          </button>
          <div className="market-nav-items" id="market-navigation" data-open={menuOpen}>
            <div className="market-links">
              <button type="button" onClick={() => jumpTo('market-categories')}>Categories</button>
              <Link to="/browse" onClick={() => setMenuOpen(false)}>Browse</Link>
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
        <section className="market-hero" aria-labelledby="market-heading">
          <div className="market-welcome">
            {user && <p className="market-greeting">Welcome back, {user.firstName || user.username}.</p>}
            <h1 id="market-heading">The student marketplace for <span>campus essentials</span></h1>
            <p>Secondhand textbooks, electronics, summaries, and university supplies for students.</p>
            <div className="market-hero-actions">
              <Link className="market-primary" to="/browse">Browse &amp; filter listings</Link>
              <Link className="market-sell" to={user ? '/sell' : '/login'}>+ Sell an item</Link>
            </div>
          </div>
          <div className="market-hero-media">
            <img className="market-hero-image" src="/walnut-hero.webp" alt="Textbooks, headphones, and a canvas bag" fetchPriority="high" />
          </div>
        </section>

        <div style={{ position: 'relative' }}>
          <form className="market-search" aria-label="Marketplace search" onSubmit={handleSearchSubmit}>
            <label htmlFor="market-search-input">Search marketplace</label>
            <input
              id="market-search-input"
              type="search"
              autoComplete="off"
              placeholder="Search textbooks, calculators, notes..."
              value={searchInput}
              onFocus={() => { if (searchInput.trim()) setSearchDropdownOpen(true) }}
              onChange={e => {
                setSearchInput(e.target.value)
                setSearchDropdownOpen(Boolean(e.target.value.trim()))
              }}
            />
            <button type="submit">Search</button>
          </form>

          {searchDropdownOpen && searchInput.trim() && (
            <div
              role="listbox"
              aria-label="Instant search results"
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 30,
                marginTop: '0.4rem',
                background: '#fcfaf6',
                border: '1px solid rgba(44, 30, 20, 0.16)',
                borderRadius: '14px',
                boxShadow: '0 14px 30px rgba(44, 30, 20, 0.12)',
                maxHeight: '360px',
                overflowY: 'auto',
                padding: '0.55rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', padding: '0.35rem 0.6rem', fontSize: '0.84rem', opacity: 0.85 }}>
                <span>{searchingDropdown ? 'Searching…' : `${dropdownItems.length} matching ${dropdownItems.length === 1 ? 'item' : 'items'}`}</span>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <Link
                    to={`/browse?search=${encodeURIComponent(searchInput.trim())}`}
                    onClick={() => setSearchDropdownOpen(false)}
                    style={{ fontWeight: 600 }}
                  >
                    Open in Browse &amp; Filter →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSearchDropdownOpen(false)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                  >
                    ✕
                  </button>
                </div>
              </div>

              {!searchingDropdown && dropdownItems.length === 0 && (
                <p style={{ padding: '0.75rem', margin: 0, opacity: 0.75 }}>
                  No matching items for &ldquo;{searchInput.trim()}&rdquo;.
                </p>
              )}

              {!searchingDropdown && dropdownItems.slice(0, 5).map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSearchDropdownOpen(false)
                    navigate(`/items/${item.id}`)
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.85rem',
                    padding: '0.55rem 0.65rem',
                    border: 'none',
                    borderRadius: '10px',
                    background: 'transparent',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt=""
                      style={{ width: '52px', height: '52px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }}
                    />
                  ) : (
                    <div style={{ width: '52px', height: '52px', borderRadius: '8px', background: 'rgba(0,0,0,0.06)', display: 'grid', placeItems: 'center', fontSize: '0.7rem', flexShrink: 0 }}>
                      No img
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.title}
                    </strong>
                    <span style={{ fontSize: '0.85rem', opacity: 0.75 }}>
                      {categoryLabels[item.category] || item.category} · {conditionLabels[item.condition] || item.condition}
                    </span>
                  </div>
                  <strong style={{ whiteSpace: 'nowrap' }}>EGP {item.price}</strong>
                </button>
              ))}
            </div>
          )}
        </div>

        <section className="market-section" id="market-categories" aria-labelledby="market-categories-title" tabIndex={-1}>
          <h2 id="market-categories-title">Categories</h2>
          <ul className="market-grid market-categories">
            {categories.map(category => (
              <li
                key={category.slug}
                role="link"
                tabIndex={0}
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/browse?category=${category.slug}`)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navigate(`/browse?category=${category.slug}`)
                  }
                }}
              >
                <svg className="market-category-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={category.icon} />
                </svg>
                <div><h3>{category.name}</h3><p>{category.description}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="market-section" id="market-listings" aria-labelledby="market-listings-title" tabIndex={-1}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <h2 id="market-listings-title">Latest Listings</h2>
            <Link to="/browse" className="market-sell">
              View all &amp; filter →
            </Link>
          </div>

          {quickNotice && (
            <p role="status" style={{ padding: '0.6rem 1rem', borderRadius: '10px', background: 'rgba(44, 30, 20, 0.08)', marginBottom: '1rem' }}>
              {quickNotice}
            </p>
          )}

          {!latestState.loaded && <p role="status">Loading items…</p>}
          {latestState.loaded && latestState.error && <p role="alert">{latestState.error}</p>}

          {latestState.loaded && !latestState.error && latestState.items.length === 0 && (
            <div style={{ padding: '2rem 0' }}>
              <p>No items listed yet.</p>
              <Link className="market-primary" to={user ? '/sell' : '/login'}>
                + List the first item
              </Link>
            </div>
          )}

          {latestState.loaded && !latestState.error && latestState.items.length > 0 && (
            <ul className="market-grid market-listings">
              {latestState.items.slice(0, 8).map(item => {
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
        </section>
      </main>

      <footer className="market-footer">
        <div className="market-width market-footer-content">
          <Brand className="market-footer-brand" />
          <nav aria-label="Footer navigation">
            <button type="button" onClick={() => showSection('market-categories')}>Categories</button>
            <Link to="/browse">Browse</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
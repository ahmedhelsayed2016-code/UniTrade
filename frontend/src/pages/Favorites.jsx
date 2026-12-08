import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { getFavorites, removeFromFavorites, addToCart } from '../services/commerceService.js'
import { apiMessage } from '../services/authForm.js'

export default function Favorites({ readOnly = false }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const data = await getFavorites(controller.signal)
        if (!controller.signal.aborted) setItems(data)
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure, 'Could not load favorites.'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [])

  async function handleRemove(productId) {
    if (busyId) return
    setBusyId(productId)
    setError('')
    setNotice('')
    try {
      await removeFromFavorites(productId)
      setItems(current => current.filter(item => item._id !== productId))
    } catch (failure) {
      setError(apiMessage(failure, 'Could not remove this favorite.'))
    } finally {
      setBusyId('')
    }
  }

  async function handleAddToCart(product) {
    if (busyId) return
    setBusyId(product._id)
    setError('')
    setNotice('')
    try {
      await addToCart(product._id)
      setNotice(`${product.title} was added to your cart.`)
    } catch (failure) {
      setError(apiMessage(failure, 'Could not add this product to your cart.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="market-page">
      <header className="market-header"><nav className="market-width listing-nav">
        <Brand className="market-brand" />
        <Link to="/marketplace">Marketplace</Link>
        <Link to="/cart">My Cart</Link>
        <Link to="/requests">Requests</Link>
      </nav></header>

      <main className="listing-page commerce-page favorites-page">
        <div className="listing-heading">
          <div><h1>My Favorites</h1><p className="listing-muted">Products you want to come back to.</p></div>
          <Link className="listing-button listing-secondary" to="/marketplace">Browse marketplace</Link>
        </div>

        {error && <p className="listing-error" role="alert">{error}</p>}
        {notice && <p className="community-success" role="status">{notice}</p>}
        {loading && <p>Loading favorites...</p>}

        {!loading && !items.length && !error && (
          <div className="listing-panel listing-empty"><h2>No favorites yet</h2><p>Save products from their details page to find them here.</p><Link className="listing-button" to="/marketplace">Explore products</Link></div>
        )}

        <div className="commerce-list">
          {items.map(product => (
            <article className="listing-row commerce-row" key={product._id}>
              <Link className="commerce-image" to={`/products/${product._id}`}>
                {product.imageUrl ? <img src={product.imageUrl} alt={product.title} /> : <span>No image</span>}
              </Link>
              <div className="listing-row-info">
                <h2><Link to={`/products/${product._id}`}>{product.title}</Link></h2>
                <strong>EGP {Number(product.price).toLocaleString('en-EG')}</strong>
                <p className={`listing-status status-${product.status}`}>{product.status}</p>
              </div>
              <div className="listing-row-actions">
                <button className="listing-button" disabled={readOnly || Boolean(busyId) || product.status !== 'available'} onClick={() => handleAddToCart(product)}>
                  Add to cart
                </button>
                <button className="listing-button listing-danger" disabled={readOnly || Boolean(busyId)} onClick={() => handleRemove(product._id)}>Remove favorite</button>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  )
}

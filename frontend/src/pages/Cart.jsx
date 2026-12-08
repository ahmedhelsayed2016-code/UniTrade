import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import SellerRating from '../components/SellerRating.jsx'
import { getCart, removeFromCart } from '../services/commerceService.js'
import { requestCartItems, contactCartSeller } from '../services/communityService.js'
import { apiMessage } from '../services/authForm.js'

export default function Cart({ readOnly = false }) {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [contactGroup, setContactGroup] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const data = await getCart(controller.signal)
        if (!Array.isArray(data)) throw new Error('Invalid cart response.')
        if (!controller.signal.aborted) setItems(data.filter(item => item && item._id))
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure, 'Could not load your cart.'))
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
    setContactGroup(null)
    setError('')
    try {
      await removeFromCart(productId)
      setItems(current => current.filter(item => item._id !== productId))
    } catch (failure) {
      setError(apiMessage(failure, 'Could not remove this product.'))
    } finally {
      setBusyId('')
    }
  }

  async function handleRequest(products) {
    if (busyId || !products[0]?.seller?._id) return
    if (!window.confirm(`Send a purchase request for ${products.length} ${products.length === 1 ? 'item' : 'items'}?`)) return
    setBusyId(products.length > 1 ? products[0].seller._id : products[0]._id)
    setContactGroup(null)
    setError('')
    try {
      await requestCartItems(products.map(product => product._id))
      navigate('/requests')
    } catch (failure) {
      setError(apiMessage(failure, 'Could not send the purchase request. The product may no longer be available.'))
    } finally {
      setBusyId('')
    }
  }

  function openContact(sellerId) {
    setContactGroup(sellerId)
    setMessage('')
    setError('')
  }

  async function handleContact(event, products) {
    event.preventDefault()
    if (busyId || !message.trim()) return
    setBusyId(products[0].seller._id)
    setError('')
    try {
      await contactCartSeller(products.map(product => product._id), message.trim())
      navigate('/requests')
    } catch (failure) {
      setError(apiMessage(failure, 'Could not contact the seller.'))
    } finally {
      setBusyId('')
    }
  }

  const total = items.reduce((sum, item) => sum + Number(item.price || 0), 0)
  const sellerGroups = new Map()
  for (const product of items) {
    const key = product.seller?._id ?? product._id
    if (!sellerGroups.has(key)) sellerGroups.set(key, [])
    sellerGroups.get(key).push(product)
  }

  return (
    <div className="market-page">
      <header className="market-header"><nav className="market-width listing-nav">
        <Brand className="market-brand" />
        <Link to="/marketplace">Marketplace</Link>
        <Link to="/favorites">Favorites</Link>
        <Link to="/requests">Requests</Link>
      </nav></header>

      <main className="listing-page commerce-page cart-page">
        <div className="listing-heading">
          <div><h1>My Cart</h1><p className="listing-muted">Buy items individually or together from the same seller. Messaging is optional.</p></div>
          <Link className="listing-button listing-secondary" to="/marketplace">Continue browsing</Link>
        </div>

        {error && <p className="listing-error" role="alert">{error}</p>}
        {loading && <p>Loading your cart...</p>}

        {!loading && !items.length && !error && (
          <div className="listing-panel listing-empty"><h2>Your cart is empty</h2><p>Browse the marketplace and add something you need.</p><Link className="listing-button" to="/marketplace">Browse marketplace</Link></div>
        )}

        <div className="commerce-list">
          {[...sellerGroups].map(([sellerId, products]) => {
            const seller = products[0].seller
            const subtotal = products.reduce((sum, product) => sum + Number(product.price), 0)
            const canRequest = Boolean(seller?._id) && products.every(product => product.status === 'available')
            return <section key={sellerId} className="cart-seller-group">
              <header className="listing-heading">
                <div>
                  <h2>{seller ? `${seller.firstName} ${seller.lastName}` : 'Unknown seller'}</h2>
                  {seller?._id && <SellerRating sellerId={seller._id} />}
                  <p>{products.length} {products.length === 1 ? 'item' : 'items'} · EGP {subtotal.toLocaleString('en-EG')}</p>
                </div>
                <div className="listing-row-actions">
                  {products.length > 1 && <button className="listing-button" disabled={readOnly || Boolean(busyId) || !canRequest}
                    onClick={() => handleRequest(products)}>
                    {busyId === sellerId ? 'Sending...' : `Buy All ${products.length} Items`}
                  </button>}
                  <button className="listing-button listing-secondary" disabled={readOnly || Boolean(busyId) || !canRequest}
                    onClick={() => openContact(sellerId)}>Contact Seller</button>
                </div>
              </header>
              {products.map(product => (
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
                    <button className={products.length > 1 ? 'listing-button listing-secondary' : 'listing-button'}
                      disabled={readOnly || Boolean(busyId) || !seller?._id || product.status !== 'available'} onClick={() => handleRequest([product])}>
                      {busyId === product._id ? 'Sending...' : products.length > 1 ? 'Buy This Item' : 'Buy Now'}
                    </button>
                    <button className="listing-button listing-danger" disabled={readOnly || Boolean(busyId)} onClick={() => handleRemove(product._id)}>Remove</button>
                  </div>
                </article>
              ))}
              {contactGroup === sellerId && <form className="listing-panel community-form" onSubmit={event => handleContact(event, products)}>
                <label>Message about {products.length === 1 ? 'this item' : 'these items'}
                  <textarea value={message} onChange={event => setMessage(event.target.value)} rows={3} maxLength={500} required disabled={readOnly || Boolean(busyId)} />
                </label>
                <p className="listing-muted">This does not place an order or remove items from your cart.</p>
                <div className="listing-actions">
                  <button type="button" className="listing-button listing-secondary" disabled={readOnly || Boolean(busyId)} onClick={() => setContactGroup(null)}>Cancel</button>
                  <button className="listing-button" disabled={readOnly || Boolean(busyId)}>Send message</button>
                </div>
              </form>}
            </section>
          })}
        </div>

        {!!items.length && <div className="listing-panel commerce-total"><span>Cart total</span><strong>EGP {total.toLocaleString('en-EG')}</strong><small>Payment and checkout happen directly with the seller; UniTrade does not process payments.</small></div>}
      </main>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import SellerRating from '../components/SellerRating.jsx'
import { getProduct } from '../services/productService.js'
import { createRequest, contactSeller, reportProduct } from '../services/communityService.js'
import { addToCart, addToFavorites } from '../services/commerceService.js'
import { getProductReviews, getSellerReviews } from '../services/reviewService.js'
import { apiMessage } from '../services/authForm.js'

function displayLabel(value = '') {
  const text = String(value ?? '').replaceAll('-', ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function ReviewSection({ sellerId, productId }) {
  const sellerFeedback = Boolean(sellerId)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const result = sellerFeedback
          ? await getSellerReviews(sellerId, controller.signal)
          : await getProductReviews(productId, controller.signal)
        if (!controller.signal.aborted) {
          if (!result || !Array.isArray(result.reviews)) {
            throw new Error('Review response is missing the review list.')
          }
          setData(result)
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure, 'Could not load reviews.'))
      }
    }
    load()
    return () => controller.abort()
  }, [sellerId, productId, sellerFeedback])

  if (!sellerFeedback && (!data || !data.reviewCount) && !error) return null
  if (!data) return <section className="listing-panel review-section">
    <h2>{sellerFeedback ? 'Seller reviews' : 'Reviews for this item'}</h2>
    {error ? <p className="listing-error" role="alert">{error}</p> : <p className="listing-muted">Loading reviews...</p>}
  </section>

  return (
    <section className="listing-panel review-section">
      <div className="listing-heading">
        <div><h2>{sellerFeedback ? 'Seller reviews' : 'Reviews for this item'}</h2><p className="listing-muted">{sellerFeedback ? 'Feedback across all completed exchanges with this seller.' : 'Feedback from completed exchanges involving this item.'}</p></div>
        <div className="review-summary"><strong>{data.reviewCount > 0 && Number.isFinite(data.averageRating) ? data.averageRating.toFixed(1) : '—'} ★</strong><span>{data.reviewCount} {data.reviewCount === 1 ? 'review' : 'reviews'}</span></div>
      </div>
      {error && <p className="listing-error" role="alert">{error}</p>}
      {!error && data.reviews.length === 0 && <p className="listing-muted">{sellerFeedback ? 'No seller reviews yet.' : 'No reviews for this item yet.'}</p>}
      {data.reviewCount > data.reviews.length && <p className="listing-muted">Showing the latest {data.reviews.length} reviews.</p>}
      <div className="review-list">
        {data.reviews.map(review => (
          <article className="review-card" key={review._id}>
            <div className="review-card-heading">
              <strong>{review.reviewer ? `${review.reviewer.firstName} ${review.reviewer.lastName}` : 'Student'}</strong>
              <span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(Math.max(0, Math.min(5, Math.trunc(Number(review.rating) || 0))))}{'☆'.repeat(5 - Math.max(0, Math.min(5, Math.trunc(Number(review.rating) || 0))))}</span>
            </div>
            {review.comment && <p>{review.comment}</p>}
            <small>{new Date(review.createdAt).toLocaleDateString()}</small>
          </article>
        ))}
      </div>
    </section>
  )
}

function ProductDetails({ id, user }) {
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [failedImage, setFailedImage] = useState(false)
  const [mode, setMode] = useState('')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    async function loadProduct() {
      try {
        const data = await getProduct(id, controller.signal)
        if (!controller.signal.aborted) setProduct(data)
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure, 'Could not load the product.'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    loadProduct()
    return () => controller.abort()
  }, [id])

  function requireLogin() {
    if (user) return true
    navigate('/login', { state: { from: `/products/${id}` } })
    return false
  }

  function openForm(nextMode) {
    if (!requireLogin()) return
    setMode(nextMode)
    setMessage('')
    setNotice('')
    setActionError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy || !message.trim()) return
    setBusy(true)
    setActionError('')
    try {
      if (mode === 'contact') {
        await contactSeller(id, message.trim())
        navigate('/requests')
      } else {
        await reportProduct(id, message.trim())
        setNotice('Report submitted to the moderators.')
        setMode('')
        setMessage('')
      }
    } catch (failure) {
      setActionError(apiMessage(failure, 'Could not submit your request.'))
    } finally {
      setBusy(false)
    }
  }

  async function buyNow() {
    if (!requireLogin() || busy) return
    if (!window.confirm(`Send a purchase request for ${product.title}?`)) return
    setBusy(true)
    setActionError('')
    setNotice('')
    setMode('')
    try {
      await createRequest(id)
      navigate('/requests')
    } catch (failure) {
      setActionError(apiMessage(failure, 'Could not send the purchase request.'))
    } finally {
      setBusy(false)
    }
  }

  async function runCommerceAction(action, successMessage) {
    if (!requireLogin() || busy) return
    setBusy(true)
    setActionError('')
    setNotice('')
    try {
      await action(id)
      setNotice(successMessage)
    } catch (failure) {
      setActionError(apiMessage(failure, 'Could not complete this action.'))
    } finally {
      setBusy(false)
    }
  }

  const isOwner = Boolean(user && product?.seller?._id && String(user.id) === String(product.seller._id))

  return (
    <div className="market-page">
      <header className="market-header">
        <nav className="market-width listing-nav">
          <Brand className="market-brand" />
          <Link to="/marketplace">Marketplace</Link>
          {user && <><Link to="/cart">My Cart</Link><Link to="/favorites">Favorites</Link><Link to="/requests">Requests</Link></>}
        </nav>
      </header>
      <main className="listing-page">
        <Link className="listing-back" to="/marketplace">← Back to Marketplace</Link>
        {loading && <p>Loading product...</p>}
        {error && <p className="listing-error" role="alert">{error}</p>}
        {product && <>
          <div className="listing-panel listing-detail-grid">
            <div className="listing-detail-image">
              {product.imageUrl && !failedImage
                ? <img src={product.imageUrl} alt={product.title} onError={() => setFailedImage(true)} />
                : <span>No image available</span>}
            </div>
            <div className="listing-detail-info">
              <p className="listing-muted">{displayLabel(product.category)}</p>
              <h1>{product.title}</h1>
              <strong className="listing-detail-price">EGP {Number(product.price).toLocaleString('en-EG')}</strong>
              <p>Condition: {displayLabel(product.condition)}</p>
              <p className={`listing-status status-${product.status}`}>{product.status}</p>
              <div className="listing-seller">
                <h2>Seller information</h2>
                <p>{product.seller ? `${product.seller.firstName} ${product.seller.lastName}` : 'Unknown seller'}</p>
                {product.seller?._id && <SellerRating key={product.seller._id} sellerId={product.seller._id} />}
              </div>
              {user?.accountType === 'demo' ? <p>Listing actions are disabled in Demo Mode.</p> : isOwner ? <div className="listing-actions"><Link className="listing-button" to={`/products/${id}/edit`}>Edit listing</Link></div> : <div className="listing-actions">
                <button className="listing-button" disabled={busy} onClick={buyNow}>Buy Now</button>
                <button className="listing-button listing-secondary" disabled={busy} onClick={() => openForm('contact')}>Contact Seller</button>
                <button className="listing-button listing-secondary" disabled={busy} onClick={() => runCommerceAction(addToCart, 'Product added to your cart.')}>Add to Cart</button>
                <button className="listing-button listing-secondary" disabled={busy} onClick={() => runCommerceAction(addToFavorites, 'Product saved to your favorites.')}>Save to Favorites</button>
                <button className="listing-button listing-danger" disabled={busy} onClick={() => openForm('report')}>Report listing</button>
              </div>}
              {notice && <p className="community-success" role="status">{notice}</p>}
              {actionError && <p className="listing-error" role="alert">{actionError}</p>}
              {mode && <form className="community-form" onSubmit={handleSubmit}>
                <label>{mode === 'contact' ? 'Message to the seller' : 'Reason for reporting'}
                  <textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={500} rows={4} required disabled={busy}
                    placeholder={mode === 'contact' ? 'Is this still available? When can we meet?' : 'Explain the problem with this listing.'} />
                </label>
                {mode === 'contact' && <p className="listing-muted">Ask a question without placing an order. You can request a purchase later from Requests.</p>}
                <div className="listing-actions">
                  <button type="button" className="listing-button listing-secondary" disabled={busy} onClick={() => setMode('')}>Cancel</button>
                  <button className="listing-button" disabled={busy}>{busy ? 'Sending...' : mode === 'contact' ? 'Send message' : 'Submit report'}</button>
                </div>
              </form>}
            </div>
          </div>
          <section className="listing-panel listing-description"><h2>Description</h2><p>{product.description}</p></section>
          {product.seller?._id && <ReviewSection key={`seller-${product.seller._id}`} sellerId={product.seller._id} />}
          <ReviewSection key={`item-${id}`} productId={id} />
        </>}
      </main>
    </div>
  )
}

export default function ItemDetails({ user }) {
  const { id } = useParams()
  return <ProductDetails key={id} id={id} user={user} />
}

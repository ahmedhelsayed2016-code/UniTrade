import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import SellerRating from '../components/SellerRating.jsx'
import { getRequests, changeRequest, sendMessage } from '../services/communityService.js'
import { getMyReviews, createReview } from '../services/reviewService.js'
import { apiMessage } from '../services/authForm.js'

function name(student) {
  return [student?.firstName, student?.lastName].filter(Boolean).join(' ') || 'Unknown student'
}

function RequestCard({ request, user, busy, reviewed, onAction, onMessage, onReview }) {
  const [message, setMessage] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const isSeller = String(request.seller?._id) === String(user.id)
  const isBuyer = String(request.buyer?._id) === String(user.id)
  const inquiry = request.status === 'inquiry'
  const active = ['inquiry', 'pending', 'accepted'].includes(request.status)

  async function reply(event) {
    event.preventDefault()
    if (message.trim() && await onMessage(request._id, message.trim())) setMessage('')
  }

  async function submitReview(event) {
    event.preventDefault()
    if (await onReview(request._id, rating, comment.trim())) {
      setReviewOpen(false)
      setComment('')
    }
  }

  return (
    <article className="listing-panel community-card">
      <div className="listing-heading">
        <div>
          <h2>{request.title}</h2>
          <p>EGP {Number(request.price).toLocaleString('en-EG')} · {isSeller ? `Buyer: ${name(request.buyer)}` : `Seller: ${name(request.seller)}`}</p>
          <small>{inquiry ? (isSeller ? 'Incoming inquiry' : 'Your inquiry') : (isSeller ? 'Incoming request' : 'Sent request')}</small>
          {isBuyer && request.seller?._id && <SellerRating key={`${request.seller._id}-${reviewed}`} sellerId={request.seller._id} />}
        </div>
        <span className={`listing-status status-${request.status}`}>{request.status}</span>
      </div>
      {request.items?.length ? <ul className="request-items">
        {request.items.map(item => <li key={item.product}>
          <span>{item.title}</span><span>EGP {Number(item.price).toLocaleString('en-EG')}</span>
        </li>)}
      </ul> : request.product?.status === 'available' && <Link className="listing-back" to={`/products/${request.product._id}`}>View product →</Link>}
      {inquiry && <p className="listing-muted">This is a conversation, not a purchase request. No items are reserved.</p>}
      {!request.messages?.length && <p className="listing-muted">No messages. Chatting is optional.</p>}
      {!!request.messages?.length && <div className="community-messages" aria-label="Private messages">
        {(request.messages ?? []).map(item => {
          const mine = String(item.sender) === String(user.id)
          return <div key={item._id} className={`community-message ${mine ? 'community-mine' : ''}`}>
            <strong>{mine ? 'You' : name(isSeller ? request.buyer : request.seller)}</strong><p>{item.text}</p>
          </div>
        })}
      </div>}
      {active && (request.messages?.length ?? 0) < 50 && <form className="community-form community-reply" onSubmit={reply}>
        <label>Reply<textarea rows={2} maxLength={500} value={message} onChange={event => setMessage(event.target.value)} required disabled={busy} /></label>
        <button className="listing-button" disabled={busy}>Send message</button>
      </form>}
      {active && (request.messages?.length ?? 0) >= 50 && <p className="listing-muted">This conversation has reached its 50-message limit.</p>}
      <div className="listing-actions">
        {inquiry && <>
          {isBuyer && <button className="listing-button" disabled={busy} onClick={() => onAction(request._id, 'request')}>{request.items?.length > 1 ? 'Buy All Items' : 'Buy Now'}</button>}
          <button className="listing-button listing-secondary" disabled={busy} onClick={() => onAction(request._id, 'cancel')}>Close inquiry</button>
        </>}
        {request.status === 'pending' && isSeller && <>
          <button className="listing-button" disabled={busy} onClick={() => onAction(request._id, 'accept')}>Accept</button>
          <button className="listing-button listing-danger" disabled={busy} onClick={() => onAction(request._id, 'reject')}>Reject</button>
        </>}
        {request.status === 'pending' && !isSeller && <button className="listing-button listing-danger" disabled={busy} onClick={() => onAction(request._id, 'cancel')}>Cancel request</button>}
        {request.status === 'accepted' && <>
          {!isSeller && <button className="listing-button" disabled={busy} onClick={() => onAction(request._id, 'complete')}>Confirm completed exchange</button>}
          <button className="listing-button listing-danger" disabled={busy} onClick={() => onAction(request._id, 'cancel')}>Cancel exchange</button>
        </>}
        {request.status === 'completed' && isBuyer && !reviewed && <button className="listing-button" disabled={busy} onClick={() => setReviewOpen(open => !open)}>Rate seller</button>}
      </div>
      {request.status === 'accepted' && isSeller && <p className="listing-muted">Ask the buyer to confirm the exchange after the handover.</p>}
      {request.status === 'completed' && isBuyer && reviewed && <p className="community-success">You have reviewed this completed exchange.</p>}
      {request.status === 'completed' && isSeller && <p className="listing-muted">The buyer can leave a review for this completed exchange.</p>}
      {reviewOpen && request.status === 'completed' && isBuyer && <form className="community-form review-form" onSubmit={submitReview}>
        <fieldset className="rating-picker" disabled={busy}>
          <legend>Seller rating</legend>
          {[1, 2, 3, 4, 5].map(value => <label key={value}>
            <input type="radio" name="rating" value={value} checked={rating === value}
              aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} onChange={() => setRating(value)} />
            <span aria-hidden="true">{value <= rating ? '★' : '☆'}</span>
          </label>)}
        </fieldset>
        <label>Comment (optional)
          <textarea rows={3} maxLength={500} value={comment} onChange={event => setComment(event.target.value)} placeholder="Share your experience with this seller and the items you purchased." disabled={busy} />
        </label>
        <div className="listing-actions">
          <button type="button" className="listing-button listing-secondary" disabled={busy} onClick={() => setReviewOpen(false)}>Cancel</button>
          <button className="listing-button" disabled={busy}>{busy ? 'Submitting...' : 'Submit review'}</button>
        </div>
      </form>}
    </article>
  )
}

export default function Requests({ user }) {
  const [requests, setRequests] = useState([])
  const [reviewedIds, setReviewedIds] = useState(() => new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('all')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const [requestData, reviewData] = await Promise.all([
          getRequests(controller.signal),
          getMyReviews(controller.signal)
        ])
        if (!Array.isArray(requestData) || !Array.isArray(reviewData)) throw new Error('Invalid requests response.')
        if (!controller.signal.aborted) {
          setRequests(requestData.filter(request => request && request._id))
          setReviewedIds(new Set(reviewData.filter(Boolean).map(review => String(review.exchange))))
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure, 'Could not load requests and reviews.'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [])

  async function run(operation) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await operation()
    } catch (failure) {
      setError(apiMessage(failure, 'Could not complete the action.'))
      setBusy(false)
      return false
    }
    try {
      const data = await getRequests()
      if (!Array.isArray(data)) throw new Error('Invalid requests response.')
      setRequests(data.filter(request => request && request._id))
    }
    catch { setError('Action saved, but the list could not refresh. Click Refresh.') }
    finally { setBusy(false) }
    return true
  }

  function handleAction(id, action) {
    if (action === 'request' && !window.confirm('Send a purchase request for these items?')) return
    if (['complete', 'cancel', 'reject'].includes(action) && !window.confirm(`Confirm ${action} action?`)) return
    return run(() => changeRequest(id, action))
  }

  async function handleReview(exchangeId, rating, comment) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await createReview(exchangeId, rating, comment)
      setReviewedIds(current => new Set([...current, String(exchangeId)]))
      return true
    } catch (failure) {
      setError(apiMessage(failure, 'Could not submit your review.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const visible = requests.filter(request => tab === 'all' ||
    (tab === 'inquiries' ? request.status === 'inquiry' : request.status !== 'inquiry' &&
      (tab === 'incoming' ? String(request.seller?._id) === String(user.id) : String(request.buyer?._id) === String(user.id))))

  return (
    <div className="market-page">
      <header className="market-header"><nav className="market-width listing-nav">
        <Brand className="market-brand" /><Link to="/marketplace">Marketplace</Link><Link to="/my-listings">My Listings</Link><Link to="/cart">My Cart</Link>
      </nav></header>
      <main className="listing-page requests-page">
        <div className="listing-heading"><div><h1>Purchase Requests</h1><p className="listing-muted">Manage your purchases, sales, conversations and completed exchanges.</p></div>
          <button className="listing-button listing-secondary" disabled={busy || loading} onClick={() => run(async () => {})}>Refresh</button></div>
        <div className="community-tabs" aria-label="Filter requests">
          {[['all', 'All'], ['incoming', 'Incoming sales'], ['sent', 'My purchases'], ['inquiries', 'Inquiries']].map(([value, label]) =>
            <button key={value} className={`listing-button ${tab === value ? '' : 'listing-secondary'}`} aria-pressed={tab === value} onClick={() => setTab(value)}>{label}</button>)}
        </div>
        {loading && <p>Loading requests...</p>}
        {error && <p className="listing-error" role="alert">{error}</p>}
        {!loading && !visible.length && <div className="listing-panel listing-empty"><h2>No requests here yet</h2></div>}
        {visible.map(request => <RequestCard key={request._id} request={request} user={user} busy={busy || user.accountType === 'demo'}
          reviewed={reviewedIds.has(String(request._id))}
          onAction={handleAction}
          onMessage={(id, text) => run(() => sendMessage(id, text))}
          onReview={handleReview} />)}
      </main>
    </div>
  )
}

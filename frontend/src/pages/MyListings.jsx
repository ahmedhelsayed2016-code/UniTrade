import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { getMyProducts, deleteProduct } from '../services/productService.js'
import { apiMessage } from '../services/authForm.js'

function ListingImage({ product }) {
  const [failed, setFailed] = useState(false)
  return <div className="listing-thumbnail">
    {product.imageUrl && !failed ? <img src={product.imageUrl} alt={product.title} onError={() => setFailed(true)} /> : <span>No image</span>}
  </div>
}
const notes = {
  pending: 'Awaiting approval', rejected: 'Rejected. Edit and resubmit for approval.',
  reserved: 'Reserved for an accepted request.', sold: 'Exchange completed.'
}
export default function MyListings() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    async function loadProducts() {
      try {
        const data = await getMyProducts(controller.signal)
        if (!controller.signal.aborted) setProducts(data)
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiMessage(failure, 'Could not load your listings.'))
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }
    loadProducts()
    return () => controller.abort()
  }, [])
  async function handleDelete(id) {
    if (deletingId || !window.confirm('Remove this listing and cancel its pending requests?')) return
    setError('')
    setDeletingId(id)
    try {
      await deleteProduct(id)
      setProducts(previous => previous.filter(product => product._id !== id))
    } catch (failure) { setError(apiMessage(failure, 'Could not delete the listing.')) }
    finally { setDeletingId(null) }
  }
  return <div className="market-page">
    <header className="market-header"><nav className="market-width listing-nav">
      <Brand className="market-brand" /><Link to="/marketplace">Marketplace</Link><Link to="/requests">Requests</Link><Link to="/profile">My Profile</Link>
    </nav></header>
    <main className="listing-page">
      <div className="listing-heading"><div><h1>My Listings</h1>
        {!loading && !error && <p className="listing-muted" aria-live="polite">{products.length} {products.length === 1 ? 'product' : 'products'}</p>}
      </div><Link className="listing-button" to="/sell">+ Sell an Item</Link></div>
      {loading && <p>Loading your listings...</p>}
      {error && <p className="listing-error" role="alert">{error}</p>}
      {!loading && !error && !products.length && <div className="listing-panel listing-empty"><h2>No listings yet</h2><p>Publish your first product to get started.</p><Link className="listing-button" to="/sell">Create a listing</Link></div>}
      <div className="listing-rows">
        {products.map(product => {
          const editable = ['available', 'pending', 'rejected'].includes(product.status)
          return <article className="listing-row" key={product._id}>
            <ListingImage key={`${product._id}-${product.updatedAt}`} product={product} />
            <div className="listing-row-info"><h2>{product.title}</h2><strong>EGP {product.price.toLocaleString('en-EG')}</strong>
              <p className={`listing-status status-${product.status}`}>{product.status}</p>
              {notes[product.status] && <small>{notes[product.status]}</small>}
            </div>
            <div className="listing-row-actions">
              {product.status === 'available' && <Link className="listing-button listing-secondary" to={`/products/${product._id}`}>View</Link>}
              {editable && <>
                <Link className="listing-button listing-secondary" to={`/products/${product._id}/edit`}>Edit</Link>
                <button className="listing-button listing-danger" onClick={() => handleDelete(product._id)} disabled={Boolean(deletingId)}>{deletingId === product._id ? 'Removing...' : 'Delete'}</button>
              </>}
              {['reserved', 'sold'].includes(product.status) && <Link className="listing-button listing-secondary" to="/requests">View requests</Link>}
            </div>
          </article>
        })}
      </div>
    </main>
  </div>
}

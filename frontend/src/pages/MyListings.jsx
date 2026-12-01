import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'

import {
  getMyProducts,
  deleteProduct
} from '../services/productService.js'

import { apiMessage } from '../services/authForm.js'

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

        if (!controller.signal.aborted) {
          setProducts(data)
        }

      } catch (failure) {

        if (!controller.signal.aborted) {
          setError(
            apiMessage(failure, 'Could not load your listings.')
          )
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadProducts()

    return () => controller.abort()

  }, [])

  async function handleDelete(id) {

    if (deletingId) return

    const confirmed = window.confirm(
      'Are you sure you want to remove this listing?'
    )

    if (!confirmed) return

    setError('')
    setDeletingId(id)

    try {

      await deleteProduct(id)

      setProducts(previous =>
        previous.filter(product => product._id !== id)
      )

    } catch (failure) {

      setError(
        apiMessage(failure, 'Could not delete the listing.')
      )

    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="market-page">

      <header className="market-header">

        <nav className="market-width listing-nav">

          <Brand className="market-brand" />

          <Link to="/marketplace">Marketplace</Link>

          <Link to="/profile">My Profile</Link>

        </nav>

      </header>

      <main className="listing-page">

        <div className="listing-heading">

          <div>
            <h1>My Listings</h1>
            <p className="listing-muted">
              Manage the products you are selling.
            </p>
          </div>

          <Link className="listing-button" to="/sell">
            + Sell an Item
          </Link>

        </div>

        {loading && <p>Loading your listings...</p>}

        {error && (
          <p className="listing-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && products.length === 0 && (

          <div className="listing-panel listing-empty">

            <h2>No listings yet</h2>

            <p>Publish your first product to get started.</p>

            <Link className="listing-button" to="/sell">
              Create a listing
            </Link>

          </div>

        )}

        <div className="listing-rows">

          {products.map(product => (

            <article className="listing-row" key={product._id}>

              <div className="listing-thumbnail">

                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    onError={event => {
                      event.currentTarget.hidden = true
                    }}
                  />
                ) : (
                  <span>No image</span>
                )}

              </div>

              <div className="listing-row-info">

                <h2>{product.title}</h2>

                <strong>EGP {product.price.toLocaleString('en-EG')}</strong>

                <p className={`listing-status status-${product.status}`}>
                  {product.status}
                </p>

                {product.status === 'pending' && (
                  <small>Awaiting approval</small>
                )}

              </div>

              <div className="listing-row-actions">

                {product.status === 'available' && (
                  <Link
                    className="listing-button listing-secondary"
                    to={`/products/${product._id}`}
                  >
                    View
                  </Link>
                )}

                <Link
                  className="listing-button listing-secondary"
                  to={`/products/${product._id}/edit`}
                >
                  Edit
                </Link>

                <button
                  className="listing-button listing-danger"
                  onClick={() => handleDelete(product._id)}
                  disabled={Boolean(deletingId)}
                >
                  {deletingId === product._id
                    ? 'Removing...'
                    : 'Delete'}
                </button>

              </div>

            </article>

          ))}

        </div>

      </main>

    </div>
  )
}
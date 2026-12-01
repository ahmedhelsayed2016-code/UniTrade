import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { getProduct } from '../services/productService.js'
import { apiMessage } from '../services/authForm.js'

function displayLabel(value = '') {
  const text = value.replaceAll('-', ' ')

  return text.charAt(0).toUpperCase() + text.slice(1)
}

function ProductDetails({ id }) {

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [failedImage, setFailedImage] = useState(false)

  useEffect(() => {

    const controller = new AbortController()

    async function loadProduct() {

      try {

        const data = await getProduct(id, controller.signal)

        if (!controller.signal.aborted) {
          setProduct(data)
        }

      } catch (failure) {

        if (!controller.signal.aborted) {
          setError(
            apiMessage(failure, 'Could not load the product.')
          )
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadProduct()

    return () => controller.abort()

  }, [id])

  return (
    <div className="market-page">

      <header className="market-header">

        <nav className="market-width listing-nav">

          <Brand className="market-brand" />

          <Link to="/marketplace">Marketplace</Link>

        </nav>

      </header>

      <main className="listing-page">

        <Link className="listing-back" to="/marketplace">
          ← Back to Marketplace
        </Link>

        {loading && <p>Loading product...</p>}

        {error && (
          <p className="listing-error" role="alert">
            {error}
          </p>
        )}

        {product && (

          <>

            <div className="listing-panel listing-detail-grid">

              <div className="listing-detail-image">

                {product.imageUrl && !failedImage ? (

                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    onError={() => setFailedImage(true)}
                  />

                ) : (

                  <span>No image available</span>

                )}

              </div>

              <div className="listing-detail-info">

                <p className="listing-muted">
                  {displayLabel(product.category)}
                </p>

                <h1>{product.title}</h1>

                <strong className="listing-detail-price">
                  EGP {product.price.toLocaleString('en-EG')}
                </strong>

                <p>
                  Condition: {displayLabel(product.condition)}
                </p>

                <p className={`listing-status status-${product.status}`}>
                  {product.status}
                </p>

                <div className="listing-seller">

                  <h2>Seller information</h2>

                  <p>
                    {product.seller
                      ? `${product.seller.firstName} ${product.seller.lastName}`
                      : 'Unknown seller'}
                  </p>

                </div>

                <div className="listing-actions">

                  <button className="listing-button" disabled>
                    Contact Seller
                  </button>

                  <button
                    className="listing-button listing-secondary"
                    disabled
                  >
                    Add to Cart
                  </button>

                </div>

              </div>

            </div>

            <section className="listing-panel listing-description">

              <h2>Description</h2>

              <p>{product.description}</p>

            </section>

          </>

        )}

      </main>

    </div>
  )
}

export default function ItemDetails() {

  const { id } = useParams()

  return <ProductDetails key={id} id={id} />
}
import { Link, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import ProductForm from '../components/ProductForm.jsx'
import { createProduct } from '../services/productService.js'

export default function SellItem({ readOnly = false }) {

  const navigate = useNavigate()

  async function handleCreate(productData) {
    await createProduct(productData)

    navigate('/my-listings', {
      replace: true
    })
  }

  return (
    <div className="market-page">

      <header className="market-header">
        <nav className="market-width listing-nav">

          <Brand className="market-brand" />

          <Link to="/my-listings">
            My Listings
          </Link>

        </nav>
      </header>

      <main className="listing-page">

        <h1>Sell an Item</h1>

        <p className="listing-muted">
          Give your university essentials a second life.
        </p>

        <ProductForm
          readOnly={readOnly}
          onSubmit={handleCreate}
          buttonText="Publish listing"
        />

      </main>

    </div>
  )
}
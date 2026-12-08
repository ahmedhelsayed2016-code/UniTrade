import { useNavigate } from 'react-router-dom'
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
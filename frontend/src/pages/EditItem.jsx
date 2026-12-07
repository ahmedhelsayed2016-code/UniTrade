import { useState, useEffect } from 'react'
import {
  useParams,
  useNavigate
} from 'react-router-dom'

import ProductForm from '../components/ProductForm.jsx'

import {
  getMyProduct,
  updateProduct
} from '../services/productService.js'

import { apiMessage } from '../services/authForm.js'

function EditListing({ id }) {

  const navigate = useNavigate()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {

    const controller = new AbortController()

    async function loadProduct() {
      try {
        const data = await getMyProduct(id, controller.signal)

        if (!controller.signal.aborted) {
          setProduct(data)
        }

      } catch (failure) {

        if (!controller.signal.aborted) {
          setError(
            apiMessage(failure, 'Could not load your listing.')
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

  async function handleUpdate(productData) {

    await updateProduct(id, productData)

    navigate('/my-listings', {
      replace: true
    })
  }

  return (
    <div className="market-page">

      

      <main className="listing-page">

        <h1>Edit Listing</h1>

        {loading && <p>Loading listing...</p>}

        {error && (
          <p className="listing-error" role="alert">
            {error}
          </p>
        )}

        {!loading && product && (

          <ProductForm
            initialProduct={product}
            onSubmit={handleUpdate}
            buttonText="Save changes"
            editing
          />

        )}

      </main>

    </div>
  )
}

export default function EditItem() {

  const { id } = useParams()

  return <EditListing key={id} id={id} />
}
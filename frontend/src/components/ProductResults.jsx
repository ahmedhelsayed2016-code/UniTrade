import { useEffect, useState } from 'react'
import ProductList from './ProductList.jsx'

export default function ProductResults({ query, emptyMessage, showCount = true }) {
  const [products, setProducts] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      try {
        const url = new URL('/api/products', window.location.origin)
        url.search = query
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          if (response.status === 400) {
            const problem = await response.json()
            setError(problem.message)
            return
          }
          throw new Error('Could not load products.')
        }

        const items = await response.json()
        setProducts(items)
      } catch {
        if (!controller.signal.aborted) {
          setError('Could not load products. Please try again later.')
        }
      }
    }

    loadProducts()
    return () => controller.abort()
  }, [query])

  if (error) return <p className="marketplace-message" role="alert">{error}</p>
  if (products === null) return <p className="marketplace-message" role="status">Loading products…</p>

  return (
    <>
      {showCount && <h2 className="marketplace-count" aria-live="polite">
        {products.length} {products.length === 1 ? 'listing' : 'listings'}
      </h2>}
      {products.length > 0
        ? <ProductList products={products} />
        : <p className="marketplace-message">{emptyMessage}</p>}
    </>
  )
}

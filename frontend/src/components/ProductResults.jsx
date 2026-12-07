import { useEffect, useState } from 'react'
import ProductList from './ProductList.jsx'

export default function ProductResults({ query, search = '', emptyMessage }) {
  const [products, setProducts] = useState(null)
  const [total, setTotal] = useState(0)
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
        if (!Array.isArray(items)) throw new Error('Invalid products response.')
        if (controller.signal.aborted) return
        const validItems = items.filter(item => item && item._id)
        setTotal(Number(response.headers.get('X-Total-Count') ?? validItems.length))
        setProducts(validItems)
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

  const keyword = search.trim().replace(/\s+/g, ' ').toLowerCase()
  const filteredProducts = products.filter(product =>
    (product.title || '').toLowerCase().includes(keyword) ||
    (product.description || '').toLowerCase().includes(keyword)
  )
  const resultCount = keyword ? filteredProducts.length : total

  return (
    <>
      <p className="marketplace-count" aria-live="polite">
        {filteredProducts.length < resultCount ? `Showing ${filteredProducts.length} of ` : ''}{resultCount} {resultCount === 1 ? 'product' : 'products'}
      </p>
      {filteredProducts.length > 0
        ? <ProductList products={filteredProducts} />
        : <p className="marketplace-message">{emptyMessage}</p>}
    </>
  )
}

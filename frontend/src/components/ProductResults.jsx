import { useEffect, useState } from 'react'
import ProductList from './ProductList.jsx'

const pageSize = 10

export default function ProductResults({ query, page, onPageChange, emptyMessage }) {
  const [products, setProducts] = useState(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      try {
        const url = new URL('/api/products', window.location.origin)
        url.search = query
        if (page !== undefined) {
          url.searchParams.set('page', page)
          url.searchParams.set('limit', pageSize)
        }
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
  }, [query, page])

  if (error) return <p className="marketplace-message" role="alert">{error}</p>
  if (products === null) return <p className="marketplace-message" role="status">Loading products…</p>

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4))

  return (
    <>
      <p className="marketplace-count" aria-live="polite">
        {products.length < total ? `Showing ${products.length} of ` : ''}{total} {total === 1 ? 'product' : 'products'}
      </p>
      {products.length > 0
        ? <ProductList products={products} />
        : <p className="marketplace-message">{total > 0 ? 'No products on this page.' : emptyMessage}</p>}
      {page !== undefined && (totalPages > 1 || page > 1) && (
        <nav className="marketplace-pagination" aria-label="Marketplace pagination">
          <button type="button" disabled={page <= 1} onClick={() => onPageChange(Math.min(page - 1, totalPages))}>Previous</button>
          {Array.from({ length: Math.min(5, totalPages) }, (_, index) => firstPage + index).map(number => (
            <button key={number} type="button" aria-label={`Page ${number}`}
              aria-current={number === page ? 'page' : undefined} onClick={() => onPageChange(number)}>{number}</button>
          ))}
          <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</button>
        </nav>
      )}
    </>
  )
}

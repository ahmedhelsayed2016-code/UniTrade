
import { useEffect, useState } from 'react'
import ProductList from './ProductList.jsx'

function getVisiblePages(currentPage, totalPages) {
  const maxVisiblePages = 10

  const start = Math.max(
    1,
    Math.min(currentPage - 4, totalPages - maxVisiblePages + 1)
  )

  const end = Math.min(
    totalPages,
    start + maxVisiblePages - 1
  )

  return Array.from(
    { length: end - start + 1 },
    (_, index) => start + index
  )
}

export default function ProductResults({
  query,
  emptyMessage,
  showPagination = false,
  page = 1,
  pageSize = 10,
  onPageChange
}) {
  const [products, setProducts] = useState(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      setProducts(null)
      setError('')

      try {
        const url = new URL('/api/products', window.location.origin)
        url.search = query

        const response = await fetch(url, {
          signal: controller.signal
        })

        if (!response.ok) {
          if (response.status === 400) {
            const problem = await response.json()
            setError(problem.message || 'Invalid search or filter.')
            return
          }

          throw new Error('Could not load products.')
        }

        const items = await response.json()

        if (!Array.isArray(items)) {
          throw new Error('Invalid products response.')
        }

        if (controller.signal.aborted) return

        const validItems = items.filter(item => item && item._id)

        const totalHeader = response.headers.get('X-Total-Count')

        const parsedTotal = totalHeader === null
          ? validItems.length
          : Number(totalHeader)

        setTotal(
          Number.isSafeInteger(parsedTotal) && parsedTotal >= 0
            ? parsedTotal
            : validItems.length
        )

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

  if (error) {
    return <p className="marketplace-message" role="alert">{error}</p>
  }

  if (products === null) {
    return <p className="marketplace-message" role="status">
      Loading products…
    </p>
  }

  const totalPages = Math.ceil(total / pageSize)

  const firstProduct = total === 0
    ? 0
    : (page - 1) * pageSize + 1

  const lastProduct = Math.min(page * pageSize, total)

  const visiblePages = getVisiblePages(page, totalPages)

  return (
    <>
    <p className="marketplace-count" aria-live="polite">
        Showing {firstProduct}–{lastProduct} of {total} products
      </p>

      {products.length > 0
        ? <ProductList products={products} />
        : <p className="marketplace-message">{emptyMessage}</p>
      }

      {showPagination && totalPages > 1 && (
        <nav
          className="market-pagination"
          aria-label="Product result pages"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            ‹ Previous
          </button>

          {visiblePages[0] > 1 && (
            <>
              <button onClick={() => onPageChange(1)}>
                1
              </button>

              {visiblePages[0] > 2 && (
                <span className="market-pagination-ellipsis">
                  ...
                </span>
              )}
            </>
          )}

          {visiblePages.map(pageNumber => (
            <button
              type="button"
              key={pageNumber}
              aria-current={pageNumber === page ? 'page' : undefined}
              disabled={pageNumber === page}
              onClick={() => onPageChange(pageNumber)}
            >
              {pageNumber}
            </button>
          ))}

          {visiblePages[visiblePages.length - 1] < totalPages && (
            <>
              {visiblePages[visiblePages.length - 1] < totalPages - 1 && (
                <span className="market-pagination-ellipsis">
                  ...
                </span>
              )}

              <button onClick={() => onPageChange(totalPages)}>
                {totalPages}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next ›
          </button>
        </nav>
      )}
    </>
  )
}

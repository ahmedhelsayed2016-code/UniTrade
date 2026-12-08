import { useSearchParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import FilterSidebar from '../components/FilterSidebar.jsx'
import SearchBar from '../components/SearchBar.jsx'
import ProductResults from '../components/ProductResults.jsx'
import './Marketplace.css'

const PAGE_SIZE = 10
const marketplaceParams = [
  'search',
  'category',
  'condition',
  'minPrice',
  'maxPrice',
  'sort',
  'page'
]

export default function Marketplace() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = (searchParams.get('search') || '').trim()

  const filters = {
    category: searchParams.get('category') || '',
    condition: searchParams.get('condition') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
  }

  const sort = searchParams.get('sort') || 'newest'
  const requestedPage = Number(searchParams.get('page') || 1)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1

  const queryParams = new URLSearchParams(
    [...searchParams].filter(([name]) => marketplaceParams.includes(name))
  )

  queryParams.set('page', String(page))
  queryParams.set('limit', String(PAGE_SIZE))

  const query = queryParams.toString()
  const hasFilters = Object.values(filters).some(Boolean)

  function updateParams(changes, options) {
    const next = new URLSearchParams(searchParams)

    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }

    if (!Object.hasOwn(changes, 'page')) {
      next.set('page', '1')
    }

    setSearchParams(next, options)
  }

  function searchListings(keyword) {
    updateParams(
      { search: keyword, page: '1' },
      { replace: true }
    )
  }
  return (
    <div className="market-page marketplace">
      <header className="market-header">
        <div className="market-width marketplace-brandbar">
          <Brand className="market-brand" />
        </div>
      </header>

      <main className="market-width market-main">
        <h1 className="marketplace-title">Marketplace</h1>

        <div className="marketplace-layout">
          <div className="marketplace-toolbar">
            <SearchBar
              className="marketplace-search"
              label="Search listings"
              placeholder="Search listings"
              search={search}
              onSearch={searchListings}
            />

            <label className="marketplace-sort">
              Sort by
              <select
                name="sort"
                value={sort}
                onChange={event => updateParams({ sort: event.target.value })}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
              </select>
            </label>
          </div>

          <FilterSidebar filters={filters} onApply={updateParams} />

          <section className="marketplace-results" aria-label="Product results">
            <ProductResults
              key={query}
              query={query}
              emptyMessage={search || hasFilters
                ? 'No listings match your search or filters.'
                : 'No products are available yet.'}
              showPagination
              page={page}
              pageSize={PAGE_SIZE}
              onPageChange={nextPage => updateParams({ page: String(nextPage) })}
            />
          </section>
        </div>
      </main>
    </div>
  )
}

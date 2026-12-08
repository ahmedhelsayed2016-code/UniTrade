import { Link, useSearchParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import FilterSidebar from '../components/FilterSidebar.jsx'
import SearchBar from '../components/SearchBar.jsx'
import ProductResults from '../components/ProductResults.jsx'
import './Marketplace.css'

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
  const requestedPage = Number(searchParams.get('page'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const query = new URLSearchParams(
    Object.entries({ ...filters, search, sort }).filter(([, value]) => value)
  ).toString()
  const hasFilters = Object.values(filters).some(Boolean)

  function updateParams(changes, options) {
    const next = new URLSearchParams(searchParams)
    if (!Object.hasOwn(changes, 'page')) next.delete('page')
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    setSearchParams(next, options)
  }

  function searchListings(keyword) {
    if (keyword !== search) updateParams({ search: keyword }, { replace: true })
  }

  return (
    <div className="market-page marketplace">
      <header className="market-header">
        <nav className="market-width marketplace-brandbar" aria-label="Main navigation">
          <Brand className="market-brand" />
          <div className="marketplace-nav">
            <Link to="/">Home</Link>
            <Link to="/marketplace" aria-current="page">Marketplace</Link>
          </div>
        </nav>
      </header>
      <main className="market-width market-main">
        <h1 className="marketplace-title">Marketplace</h1>
        <div className="marketplace-layout">
          <div className="marketplace-toolbar">
            <SearchBar className="marketplace-search" label="Search listings" placeholder="Search listings"
              search={search} onSearch={searchListings} />
            <label className="marketplace-sort">
              Sort by
              <select name="sort" value={sort} onChange={event => updateParams({ sort: event.target.value })}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
              </select>
            </label>
          </div>
          <FilterSidebar filters={filters} onApply={updateParams} />
          <section className="marketplace-results" aria-label="Product results">
            <ProductResults key={`${query}&page=${page}`} query={query} page={page}
              onPageChange={nextPage => updateParams({ page: nextPage > 1 ? nextPage : '' })}
              emptyMessage={search || hasFilters
              ? 'No listings match your search or filters.'
              : 'No products are available yet.'} />
          </section>
        </div>
      </main>
    </div>
  )
}


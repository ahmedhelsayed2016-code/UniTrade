import { Link, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import SearchBar from '../components/SearchBar.jsx'
import ProductResults from '../components/ProductResults.jsx'
import './Home.css'

const categories = [
  { name: 'Textbooks', description: 'Course books and study guides', icon: 'M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v13' },
  { name: 'Electronics', description: 'Headphones, laptops, and accessories', icon: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h2a2 2 0 0 1 2 2v3H6a2 2 0 0 1-2-2v-3Zm16 0h-2a2 2 0 0 0-2 2v3h2a2 2 0 0 0 2-2v-3Z' },
  { name: 'University supplies', description: 'Stationery, calculators, and campus gear', icon: 'm5 17 12-12 3 3L8 20H5v-3Zm8-8 3 3M4 8l4-4 2 2' }
]
function showSection(id) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start' })
}
export default function Home({ user }) {
  const navigate = useNavigate()
  const listingsQuery = new URLSearchParams({ sort: 'newest', limit: '3' })
  function searchMarketplace(keyword) {
    const query = new URLSearchParams()
    if (keyword) query.set('search', keyword)
    navigate({ pathname: '/marketplace', search: query.toString() })
  }

  return <div className="market-page campus-home">
    <main className="market-width market-main">
      <section className="market-hero" aria-labelledby="market-heading">
        <div className="market-welcome">
          {user && <p className="market-greeting">Welcome back, {user.firstName || user.username}.</p>}
          <h1 id="market-heading">Buy and sell <span>on campus</span></h1>
          <p>Secondhand textbooks, electronics, and university supplies for students.</p>
          <SearchBar className="market-search" label="Search marketplace" placeholder="Search listings"
            onSearch={searchMarketplace} />
          <div className="market-hero-actions">
            <Link className="market-primary" to="/marketplace">Browse marketplace</Link>
            {!user && <Link className="market-sell" to="/register">Create an account</Link>}
            {user?.accountType !== 'demo' && <Link className="market-sell" to="/sell">+ Sell an item</Link>}
          </div>
        </div>
        <div className="market-hero-media">
          <img className="market-hero-image" src="/walnut-hero.webp" alt="Textbooks, headphones, and a canvas bag" fetchPriority="high" />
        </div>
      </section>
      <section className="market-section" id="market-categories" aria-labelledby="market-categories-title" tabIndex={-1}>
        <h2 id="market-categories-title">Marketplace categories</h2>
        <ul className="market-grid market-categories">
          {categories.map(category => <li key={category.name}>
            <svg className="market-category-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={category.icon} /></svg>
            <div><h3><Link to={`/marketplace?category=${category.name.toLowerCase().replaceAll(' ', '-')}`}>{category.name}</Link></h3><p>{category.description}</p></div>
          </li>)}
        </ul>
      </section>
      <section className="market-section" id="market-listings" aria-labelledby="market-listings-title" tabIndex={-1}>
        <div className="home-section-heading">
          <h2 id="market-listings-title">Recent listings</h2>
          <Link to="/marketplace">View all listings</Link>
        </div>
        <ProductResults query={listingsQuery.toString()}
          emptyMessage="No products are available yet." />
      </section>
    </main>
    <footer className="market-footer"><div className="market-width market-footer-content">
      <Brand className="market-footer-brand" />
      <nav aria-label="Footer navigation">
        <button type="button" onClick={() => showSection('market-categories')}>Categories</button>
        <button type="button" onClick={() => showSection('market-listings')}>Listings</button>
      </nav>
    </div></footer>
  </div>
}

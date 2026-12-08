import { Link } from 'react-router-dom'
import Brand from './Brand.jsx'

export default function AccountHeader() {
  return (
    <header className="market-header">
      <nav className="market-width listing-nav" aria-label="Main navigation">
        <Brand className="market-brand" />
        <Link to="/marketplace">Browse marketplace</Link>
      </nav>
    </header>
  )
}

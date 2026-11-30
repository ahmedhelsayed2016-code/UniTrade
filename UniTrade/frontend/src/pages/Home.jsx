import {Link} from 'react-router-dom'
import Navbar from '../components/Navbar'
import SearchBar from '../components/SearchBar'
import ProductCard from '../components/ProductCard'
import {Status,Empty,useLoad} from '../components/MarketUI'
import {products} from '../services/productService'
import {getCategories} from '../services/categoryService'
import './Home.css'
const load=()=>products.list({sort:'newest'})
export default function Home({user}){
 const result=useLoad(load),categories=useLoad(getCategories)
 return <div className="market-page shop"><Navbar/><main className="market-width market-main"><section className="market-hero" aria-labelledby="market-heading"><div className="market-welcome">{user&&<p className="market-greeting">Welcome back, {user.firstName||user.username}.</p>}<h1 id="market-heading">The student marketplace for <span>campus essentials</span></h1><p>Secondhand textbooks, electronics, and university supplies for students.</p><div className="market-hero-actions"><Link className="market-primary" to="/search">Browse listings</Link><Link className="market-sell" to={user?'/products/new':'/register'}>+ Sell an item</Link></div></div><div className="market-hero-media"><img className="market-hero-image" src="/walnut-hero.webp" alt="Textbooks, headphones, and a canvas bag" fetchPriority="high"/></div></section><SearchBar/><section className="market-section"><h2>Marketplace categories</h2><Status loading={categories.loading} error={categories.error}/><div className="shop-category-grid">{categories.data?.map(c=><Link className="shop-card shop-category" key={c.slug} to={'/search?'+new URLSearchParams({category:c.slug})}>{c.name}<span>Browse items →</span></Link>)}</div></section><section className="market-section"><div className="shop-actions shop-between"><h2>Latest listings</h2><Link to="/search">View all listings →</Link></div><Status {...result}/>{result.data&&(result.data.products.length?<div className="shop-grid">{result.data.products.slice(0,6).map(p=><ProductCard key={p._id} product={p}/>)}</div>:<Empty>No products have been listed yet.</Empty>)}</section></main><footer className="shop-footer">UniTrade · Give campus essentials a second life.</footer></div>
}

import {market} from '../services/marketApi'
import {Layout,Status,Empty,useLoad,useAction} from '../components/MarketUI'
import ProductCard from '../components/ProductCard'
const load=()=>market.get('/favorites').then(r=>r.data.products)
export default function Favorites(){const result=useLoad(load);const action=useAction(result.reload);return <Layout title="Favorites"><Status loading={result.loading} error={result.error||action.error} notice={action.notice}/>{result.data&&(result.data.length?<div className="shop-grid">{result.data.map(p=><ProductCard key={p._id} product={p}><button className="shop-btn secondary" disabled={action.busy} onClick={()=>action.run(()=>market.delete(`/favorites/${p._id}`),'Removed from favorites.')}>Remove</button></ProductCard>)}</div>:<Empty>No saved products yet.</Empty>)}</Layout>}

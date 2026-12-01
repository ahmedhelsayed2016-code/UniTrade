import {useCallback} from 'react'
import {useParams,useNavigate} from 'react-router-dom'
import {Layout,Status,useLoad} from '../components/MarketUI'
import ProductForm from '../components/ProductForm'
import {getCategories} from '../services/categoryService'
import {products} from '../services/productService'
import {useAuth} from '../context/AuthContext'
import {sid} from '../services/marketApi'
export default function EditProduct(){const {id}=useParams();const {user}=useAuth();const load=useCallback(()=>products.get(id),[id]);const p=useLoad(load),cats=useLoad(getCategories);const navigate=useNavigate();return <Layout title="Edit listing"><Status loading={p.loading||cats.loading} error={p.error||cats.error}/>{p.data&&cats.data&&(sid(p.data.seller)===sid(user)?<ProductForm key={id} initial={p.data} categories={cats.data} onSave={async data=>{await products.update(id,data);navigate(`/products/${id}`)}}/>:<p role="alert">You cannot edit this listing.</p>)}</Layout>}

import {useNavigate} from 'react-router-dom'
import {Layout,Status,useLoad} from '../components/MarketUI'
import ProductForm from '../components/ProductForm'
import {getCategories} from '../services/categoryService'
import {products} from '../services/productService'
export default function CreateProduct(){const cats=useLoad(getCategories);const navigate=useNavigate();return <Layout title="Sell an item" subtitle="Add details and photos to your campus listing."><Status {...cats}/>{cats.data&&<ProductForm categories={cats.data} onSave={async data=>{const r=await products.create(data);navigate(`/products/${r.data.product._id}`)}}/>}</Layout>}

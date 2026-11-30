import {useCallback} from 'react'
import {useParams} from 'react-router-dom'
import {market,name} from '../services/marketApi'
import {Layout,Status,useLoad} from '../components/MarketUI'
import ReviewPanel from '../components/ReviewPanel'
export default function SellerProfile(){const {id}=useParams();const load=useCallback(()=>market.get(`/sellers/${id}`).then(r=>r.data),[id]);const result=useLoad(load);const d=result.data;return <Layout title={d?name(d.seller):'Seller profile'} subtitle={d?.seller.university}><Status {...result}/>{d&&<ReviewPanel endpoint={`/sellers/${id}/ratings`} owner={d.seller} average={d.averageRating} count={d.ratingsCount} reviews={d.reviews} onChange={result.reload}/>}</Layout>}

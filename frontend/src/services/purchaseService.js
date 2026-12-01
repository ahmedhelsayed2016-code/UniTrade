import {market} from './marketApi'
export const purchases={list:role=>market.get('/purchases/my',{params:{role}}).then(r=>r.data.requests),checkout:()=>market.post('/purchases/checkout'),status:(id,status)=>market.patch(`/purchases/${id}/status`,{status})}

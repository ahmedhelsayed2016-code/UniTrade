import {market} from './marketApi'
export const cart = {get:()=>market.get('/cart').then(r=>r.data),add:(productId,quantity)=>market.post('/cart/items',{productId,quantity}),update:(id,quantity)=>market.patch(`/cart/items/${id}`,{quantity}),remove:id=>market.delete(`/cart/items/${id}`)}

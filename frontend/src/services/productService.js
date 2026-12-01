import {market} from './marketApi'
export const products = {
  list: params => market.get('/products',{params}).then(r=>r.data),
  mine: () => market.get('/products/mine').then(r=>r.data),
  get: id => market.get(`/products/${id}`).then(r=>r.data.product),
  create: data => market.post('/products',data),
  update: (id,data) => market.patch(`/products/${id}`,data),
  remove: id => market.delete(`/products/${id}`),
}

import {market} from './marketApi'
export const getCategories=()=>market.get('/categories').then(r=>r.data.categories)

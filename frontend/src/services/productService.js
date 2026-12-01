import axios from 'axios'

const productApi = axios.create({
  baseURL: '/api/products',
  withCredentials: true
})

export async function createProduct(product) {
  const { data } = await productApi.post('/', product)
  return data
}

export async function getProduct(id, signal) {
  const { data } = await productApi.get(`/${id}`, { signal })
  return data
}

export async function getMyProducts(signal) {
  const { data } = await productApi.get('/mine', { signal })
  return data
}

export async function getMyProduct(id, signal) {
  const { data } = await productApi.get(`/mine/${id}`, { signal })
  return data
}

export async function updateProduct(id, product) {
  const { data } = await productApi.patch(`/${id}`, product)
  return data
}

export async function deleteProduct(id) {
  await productApi.delete(`/${id}`)
}
import axios from 'axios'

const api = axios.create({ baseURL: '/api/commerce', withCredentials: true })

export async function getCart(signal) {
  const { data } = await api.get('/cart', { signal })
  return data.items ?? []
}

export async function addToCart(productId) {
  const { data } = await api.post(`/cart/${productId}`)
  return data
}

export async function removeFromCart(productId) {
  const { data } = await api.delete(`/cart/${productId}`)
  return data
}

export async function getFavorites(signal) {
  const { data } = await api.get('/favorites', { signal })
  return data.items ?? []
}

export async function addToFavorites(productId) {
  const { data } = await api.post(`/favorites/${productId}`)
  return data
}

export async function removeFromFavorites(productId) {
  const { data } = await api.delete(`/favorites/${productId}`)
  return data
}

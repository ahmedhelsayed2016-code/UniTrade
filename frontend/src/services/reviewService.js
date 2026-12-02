import axios from 'axios'

const api = axios.create({ baseURL: '/api/reviews', withCredentials: true })

export async function getProductReviews(productId, signal) {
  const { data } = await api.get(`/product/${productId}`, { signal })
  return data
}

export async function getMyReviews(signal) {
  const { data } = await api.get('/mine', { signal })
  return data
}

export async function getSellerRating(sellerId, signal) {
  const { data } = await api.get(`/seller/${sellerId}`, { signal })
  return data
}

export async function getSellerReviews(sellerId, signal) {
  const { data } = await api.get(`/seller/${sellerId}`, { signal, params: { details: 1 } })
  return data
}

export async function createReview(exchangeId, rating, comment) {
  const { data } = await api.post('/', { exchangeId, rating, comment })
  return data
}

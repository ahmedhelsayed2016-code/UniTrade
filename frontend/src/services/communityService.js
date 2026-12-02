import axios from 'axios'

const api = axios.create({ baseURL: '/api/community', withCredentials: true })

export async function createRequest(productId, message) {
  const { data } = await api.post('/requests', { productId, message, kind: 'purchase' })
  return data
}
export async function contactSeller(productId, message) {
  const { data } = await api.post('/requests', { productId, message, kind: 'inquiry' })
  return data
}
export async function requestCartItems(productIds, message) {
  const { data } = await api.post('/requests', { productIds, message, kind: 'purchase' })
  return data
}
export async function contactCartSeller(productIds, message) {
  const { data } = await api.post('/requests', { productIds, message, kind: 'inquiry' })
  return data
}
export async function getRequests(signal) {
  const { data } = await api.get('/requests', { signal })
  return data
}
export async function changeRequest(id, action) {
  const { data } = await api.patch(`/requests/${id}`, { action })
  return data
}
export async function sendMessage(id, message) {
  const { data } = await api.post(`/requests/${id}/messages`, { message })
  return data
}
export async function reportProduct(productId, reason) {
  const { data } = await api.post('/reports', { productId, reason })
  return data
}
export async function getModeration(signal) {
  const { data } = await api.get('/moderation', { signal })
  return data
}
export async function moderateProduct(id, action, updatedAt) {
  const { data } = await api.patch(`/moderation/products/${id}`, { action, updatedAt })
  return data
}
export async function dismissReport(id) {
  const { data } = await api.patch(`/moderation/reports/${id}`, {})
  return data
}

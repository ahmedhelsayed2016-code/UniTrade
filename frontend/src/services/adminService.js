import axios from 'axios'

const api = axios.create({ baseURL: '/api/admin', withCredentials: true })
const data = response => response.data
const key = id => encodeURIComponent(id)

export const getAdminSession = config => api.get('/session', config).then(data)
export const getAdminStats = config => api.get('/stats', config).then(data)
export const getAdminCollections = () => api.get('/collections').then(data)
export const updateAdminProfile = body => api.patch('/settings', body).then(data)
export const changeAdminPassword = body => api.patch('/settings/password', body).then(data)

export const listAdmins = params => api.get('/admins', { params }).then(data)
export const getAdmin = id => api.get(`/admins/${key(id)}`).then(data)
export const createAdmin = body => api.post('/admins', body).then(data)
export const updateAdmin = (id, body) => api.patch(`/admins/${key(id)}`, body).then(data)
export const deleteAdmin = id => api.delete(`/admins/${key(id)}`).then(data)
export const resetAdminPassword = (id, password) => api.patch(`/admins/${key(id)}/password`, { password }).then(data)

export const listUsers = params => api.get('/users', { params }).then(data)
export const getUser = id => api.get(`/users/${key(id)}`).then(data)
export const createUser = body => api.post('/users', body).then(data)
export const updateUser = (id, body) => api.patch(`/users/${key(id)}`, body).then(data)
export const deleteUser = id => api.delete(`/users/${key(id)}`).then(data)
export const resetUserPassword = (id, password) => api.patch(`/users/${key(id)}/password`, { password }).then(data)

export const listProducts = params => api.get('/products', { params }).then(data)
export const getProduct = id => api.get(`/products/${key(id)}`).then(data)
export const createProduct = body => api.post('/products', body).then(data)
export const updateProduct = (id, body) => api.patch(`/products/${key(id)}`, body).then(data)
export const deleteProduct = id => api.delete(`/products/${key(id)}`).then(data)

export const listRequests = params => api.get('/requests', { params }).then(data)
export const getRequest = id => api.get(`/requests/${key(id)}`).then(data)

export const listReviews = params => api.get('/reviews', { params }).then(data)
export const getReview = id => api.get(`/reviews/${key(id)}`).then(data)
export const deleteReview = id => api.delete(`/reviews/${key(id)}`).then(data)

export const listReports = params => api.get('/reports', { params }).then(data)
export const getReport = id => api.get(`/reports/${key(id)}`).then(data)

export const moderateProduct = (id, body) => api.patch(`/products/${key(id)}/moderation`, body).then(data)
export const cancelRequest = id => api.patch(`/requests/${key(id)}`, { action: 'cancel' }).then(data)
export const resolveReport = (id, action) => api.patch(`/reports/${key(id)}`, { action }).then(data)

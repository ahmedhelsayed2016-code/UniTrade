import * as api from '../../services/adminService'
import { universities } from '../../services/authForm'

const options = values => values.map(value => ({ value, label: value.replaceAll('-', ' ') }))
const select = (name, label, values) => ({ name, label, options: options(values) })
const identity = [
  { name: 'firstName', label: 'First name', maxLength: 60 },
  { name: 'lastName', label: 'Last name', maxLength: 60 },
  { name: 'username', label: 'Username', minLength: 3, maxLength: 30, pattern: '[A-Za-z0-9_.\\-]{3,30}' },
  { name: 'email', label: 'Email', type: 'email', maxLength: 254 }
]
const role = select('role', 'Role', ['student', 'moderator'])
const university = select('university', 'University', [...new Set([...universities.map(value => value.toLowerCase()), 'other'])])
const status = select('status', 'Account status', ['active', 'suspended'])
const category = select('category', 'Category', ['textbooks', 'electronics', 'university-supplies', 'accessories', 'others'])
const condition = select('condition', 'Condition', ['new', 'like-new', 'used'])
const name = row => [row.firstName, row.lastName].filter(Boolean).join(' ')
const column = (key, label, render) => ({ key, label, render })
const title = value => value?.title ?? 'Unavailable'
const accountColumns = [column('name', 'Name', name), column('username', 'Username'), column('email', 'Email'),
  column('role', 'Role'), column('suspended', 'Status', row => row.suspended ? 'Suspended' : 'Active')]
const price = value => new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(value)
const sort = select('sort', 'Sort', ['newest', 'oldest'])
const priceSort = select('sort', 'Sort', ['newest', 'oldest', 'price-asc', 'price-desc'])
export const passwordField = { name: 'password', label: 'New password', type: 'password', minLength: 8 }
const initialPassword = { ...passwordField, label: 'Password', createOnly: true }

export const resources = {
  admins: {
    label: 'Administrators', path: 'administrators', list: api.listAdmins, get: api.getAdmin,
    create: api.createAdmin, update: api.updateAdmin, remove: api.deleteAdmin,
    fields: [...identity, initialPassword], filters: [status, sort], columns: accountColumns
  },
  students: {
    label: 'Users', path: 'users', list: api.listUsers, get: api.getUser,
    create: api.createUser, update: api.updateUser, remove: api.deleteUser,
    fields: [...identity, university, { name: 'otherUniversity', label: 'Other university', when: ['university', 'other'] },
      { name: 'major', label: 'Major', maxLength: 120 }, { name: 'birthDate', label: 'Birth date', type: 'date' },
      select('gender', 'Gender', ['Male', 'Female']), role, initialPassword],
    filters: [role, { name: 'university', label: 'University' }, status, sort], columns: accountColumns
  },
  products: {
    label: 'Products', path: 'products', list: api.listProducts, get: api.getProduct,
    create: api.createProduct, update: api.updateProduct, remove: api.deleteProduct,
    fields: [
      { name: 'seller', label: 'Seller', createOnly: true, type: 'seller' }, { name: 'title', label: 'Title', maxLength: 120 },
      { name: 'description', label: 'Description', type: 'textarea', maxLength: 2000 },
      { name: 'price', label: 'Price (EGP)', type: 'number' }, category, condition,
      { name: 'imageData', label: 'Product photo', type: 'file' }
    ],
    filters: [category, condition, select('status', 'Status', ['pending', 'available', 'reserved', 'sold', 'rejected', 'removed']),
      { name: 'seller', label: 'Seller ID' }, priceSort],
    columns: [column('title', 'Title'), column('price', 'Price', row => price(row.price)),
      column('seller', 'Seller', row => name(row.seller ?? {})), column('status', 'Status')]
  },
  purchaserequests: {
    label: 'Purchase Requests', path: 'requests', list: api.listRequests, get: api.getRequest,
    filters: [select('status', 'Status', ['inquiry', 'pending', 'accepted', 'rejected', 'completed', 'cancelled']), priceSort],
    columns: [column('title', 'Title'), column('buyer', 'Buyer', row => name(row.buyer ?? {})),
      column('seller', 'Seller', row => name(row.seller ?? {})), column('price', 'Total', row => price(row.price)), column('status', 'Status')]
  },
  reviews: {
    label: 'Reviews', path: 'reviews', list: api.listReviews, get: api.getReview, remove: api.deleteReview,
    filters: [select('rating', 'Rating', ['1', '2', '3', '4', '5']), sort],
    columns: [column('product', 'Product', row => title(row.product)), column('reviewer', 'Reviewer', row => name(row.reviewer ?? {})),
      column('seller', 'Seller', row => name(row.seller ?? {})), column('rating', 'Rating'), column('comment', 'Comment')]
  },
  reports: {
    label: 'Reports', path: 'reports', list: api.listReports, get: api.getReport,
    filters: [select('status', 'Status', ['open', 'resolved']), sort],
    columns: [column('product', 'Product', row => title(row.product)), column('reporter', 'Reporter', row => name(row.reporter ?? {})),
      column('reason', 'Reason'), column('status', 'Status'), column('resolution', 'Resolution')]
  }
}

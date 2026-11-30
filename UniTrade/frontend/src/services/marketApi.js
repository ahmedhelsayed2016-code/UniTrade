import axios from 'axios'
export const market = axios.create({baseURL:'/api',withCredentials:true})
export const message = e => e.response?.data?.message || e.message || 'Something went wrong.'
export const price = n => new Intl.NumberFormat('en-EG',{style:'currency',currency:'EGP'}).format(n ?? 0)
export const name = student => student ? [student.firstName,student.lastName].filter(Boolean).join(' ') || student.username : 'Student'
export const sid = v => String(v?._id ?? v?.id ?? v ?? '')

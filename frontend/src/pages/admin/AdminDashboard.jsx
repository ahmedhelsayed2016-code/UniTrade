import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminEmpty, AdminLoading, AdminTable } from '../../components/admin/AdminControls'
import { getAdminStats } from '../../services/adminService'
import { resources } from './adminResources'

const number = new Intl.NumberFormat('en')
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const statuses = ['available', 'pending', 'reserved', 'sold', 'rejected', 'removed']
const activityLabels = {
  students: 'User', admins: 'Administrator', products: 'Product',
  purchaserequests: 'Purchase request', reviews: 'Review', reports: 'Report'
}
const activityColumns = [
  { key: 'collection', label: 'Record type', render: row => activityLabels[row.collection] ?? row.collection },
  { key: 'id', label: 'Record ID', render: row => resources[row.collection]
    ? <Link to={'/admin/database/' + row.collection + '?record=' + row.id}><code>{row.id}</code></Link>
    : <code>{row.id}</code> },
  { key: 'updatedAt', label: 'Last updated', render: row => row.updatedAt
    ? <time dateTime={row.updatedAt}>{date.format(new Date(row.updatedAt))}</time>
    : 'Unavailable' }
]
const shortcuts = [
  ['/admin/users', 'Manage users'], ['/admin/products', 'Manage products'],
  ['/admin/database', 'Database Explorer'], ['/moderator', 'Open moderation']
]

export default function AdminDashboard() {
  const [result, setResult] = useState({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getAdminStats({ signal: controller.signal }).then(stats => {
      if (!controller.signal.aborted) setResult({ state: 'ready', stats })
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ state: 'error' })
    })
    return () => controller.abort()
  }, [attempt])

  const stats = result.stats
  const metrics = stats && [
    ['Students', stats.users.students], ['Moderators', stats.users.moderators],
    ['Administrators', stats.admins.total], ['Products', stats.products.total],
    ['Available products', stats.products.byStatus.available], ['Pending listings', stats.products.byStatus.pending],
    ['Sold products', stats.products.byStatus.sold], ['Rejected products', stats.products.byStatus.rejected],
    ['Purchase requests', stats.requests.total], ['Completed purchases', stats.requests.completedPurchases],
    ['Reviews', stats.reviews], ['Open reports', stats.reports.byStatus.open]
  ]

  return (
    <div className="admin-overview">
      <section className="admin-shortcuts admin-panel" aria-labelledby="admin-shortcuts-title">
        <h2 id="admin-shortcuts-title">Quick links</h2>
        <div>{shortcuts.map(([href, label]) => <Link className="admin-button" key={href} to={href}>{label}</Link>)}</div>
      </section>
      {result.state === 'loading' && <AdminLoading label="Loading dashboard statistics…" />}
      {result.state === 'error' && (
        <AdminEmpty title="Could not load dashboard statistics" role="alert">
          <button type="button" className="admin-button" onClick={() => {
            setResult({ state: 'loading' })
            setAttempt(value => value + 1)
          }}>Try again</button>
        </AdminEmpty>
      )}
      {stats && <>
        <dl className="admin-metrics" aria-label="Database statistics">
          {metrics.map(([label, value]) => (
            <div className="admin-panel" key={label}><dt>{label}</dt><dd>{number.format(value)}</dd></div>
          ))}
        </dl>
        <div className="admin-overview-detail">
          <section className="admin-panel" aria-labelledby="admin-product-status">
            <h2 id="admin-product-status">Product status</h2>
            {stats.products.total === 0 ? <p className="admin-state">No products to display.</p> : (
              <ul className="admin-bars">
                {statuses.map(status => {
                  const count = stats.products.byStatus[status]
                  return <li key={status}>
                    <span>{status}</span>
                    <meter min={0} max={stats.products.total} value={count} aria-label={status + ' products'} />
                    <strong>{number.format(count)}</strong>
                  </li>
                })}
              </ul>
            )}
          </section>
          <section className="admin-panel" aria-labelledby="admin-activity">
            <h2 id="admin-activity">Recent activity</h2>
            <AdminTable caption="Recently updated database records" columns={activityColumns}
              rows={stats.recentActivity ?? []} rowKey={row => row.collection + ':' + row.id}
              empty="No recent activity." />
          </section>
        </div>
      </>}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { AdminLoading, AdminTable } from '../../components/admin/AdminControls'
import { getAdminCollections } from '../../services/adminService'
import AdminManagement from './AdminManagement'
import { resources } from './adminResources'

const columns = [
  { key: 'name', label: 'Collection', render: row => <Link to={'/admin/database/' + row.name}>{row.name}</Link> },
  { key: 'count', label: 'Documents' },
  { key: 'operations', label: 'Operations', render: row => row.operations.join(', ') }
]

export default function AdminDatabase() {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    getAdminCollections().then(data => { if (active) setResult({ data }) })
      .catch(() => { if (active) setResult({ error: true }) })
    return () => { active = false }
  }, [attempt])
  if (!result) return <AdminLoading label="Loading collections." />
  return <section className="admin-panel">
    <h2>Application collections</h2>
    {result.error ? <div role="alert"><p>Could not load collections.</p>
      <button className="admin-button" onClick={() => { setResult(null); setAttempt(value => value + 1) }}>Retry</button></div>
      : <AdminTable caption="Collections and supported operations" columns={columns} rows={result.data} rowKey={row => row.name} />}
  </section>
}

export function AdminCollection({ account }) {
  const { collection } = useParams()
  return Object.hasOwn(resources, collection) ? <AdminManagement key={collection} collection={collection} account={account} explorer />
    : <Navigate to="/admin/database" replace />
}

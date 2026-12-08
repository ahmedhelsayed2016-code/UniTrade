import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { AdminConfirmDialog, AdminEmpty, AdminLoading, AdminPagination, AdminSearchFilters, AdminTable } from '../../components/admin/AdminControls'
import AdminRecordForm from '../../components/admin/AdminRecordForm'
import { apiMessage } from '../../services/authForm'
import { cancelRequest, moderateProduct, resolveReport } from '../../services/adminService'
import { passwordField, resources } from './adminResources'

const base = '/admin/'
const labels = {
  seller: 'Seller', buyer: 'Buyer', reviewer: 'Reviewer', reporter: 'Reporter', sender: 'Sender',
  product: 'Product', additionalProducts: 'Additional products', cart: 'Cart', favorites: 'Favorites',
  exchange: 'Purchase request'
}
const related = { seller: 'students', buyer: 'students', reviewer: 'students', reporter: 'students', sender: 'students',
  product: 'products', additionalProducts: 'products', cart: 'products', favorites: 'products', exchange: 'purchaserequests' }
const relatedLists = [['products', 'seller'], ['purchaserequests', 'user'], ['reviews', 'user'], ['reports', 'reporter']]
const fieldLabel = key => labels[key] ?? key.replace(/^_id$/, 'ID').replace(/([a-z])([A-Z])/g, '$1 $2')
const recordId = value => typeof value === 'string' ? value : value?._id

function recordPath(collection, explorer) {
  return base + (explorer ? 'database/' + collection : resources[collection].path)
}

function RecordValue({ field, value, explorer }) {
  if (related[field] && !Array.isArray(value) && recordId(value)) {
    const id = recordId(value)
    const label = value.title ?? value.username ?? id
    return <Link to={recordPath(related[field], explorer) + '?record=' + id}>{label}</Link>
  }
  if (Array.isArray(value)) return value.length ? <ul className="admin-record-list">
    {value.map((entry, index) => <li key={entry?._id ?? index}><RecordValue field={field} value={entry} explorer={explorer} /></li>)}
  </ul> : 'None'
  if (value && typeof value === 'object') return <RecordFields record={value} explorer={explorer} />
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return value ?? '—'
}

function RecordFields({ record, explorer }) {
  return <dl className="admin-record-fields">
    {Object.entries(record).filter(([key]) => key !== 'imageUrl').map(([field, value]) => (
      <div key={field}><dt>{fieldLabel(field)}</dt><dd><RecordValue field={field} value={value} explorer={explorer} /></dd></div>
    ))}
  </dl>
}

function recordActions(collection, row, account, config) {
  const key = row._id
  if (collection === 'admins' || collection === 'students') {
    if (collection === 'admins' && key === account.id) return []
    return [
      [row.suspended ? 'Reactivate' : 'Suspend', () => config.update(key, { suspended: !row.suspended })],
      [collection === 'students' ? 'Archive account' : 'Delete administrator', () => config.remove(key)]
    ]
  }
  if (collection === 'products') return [
    ...(row.status === 'pending' ? ['approve', 'reject'].map(action => [
      action === 'approve' ? 'Approve listing' : 'Reject listing',
      () => moderateProduct(key, { action, updatedAt: row.updatedAt })
    ]) : []),
    ...(!['sold', 'removed'].includes(row.status) ? [['Remove listing', () => config.remove(key)]] : [])
  ]
  if (collection === 'purchaserequests' && ['inquiry', 'pending', 'accepted'].includes(row.status)) {
    return [['Cancel request', () => cancelRequest(key)]]
  }
  if (collection === 'reviews') return [['Delete review', () => config.remove(key)]]
  if (collection === 'reports' && row.status === 'open') return [
    ['Dismiss report', () => resolveReport(key, 'dismiss')],
    ['Remove reported product', () => resolveReport(key, 'remove')]
  ]
  return []
}

export default function AdminManagement({ collection, explorer = false }) {
  const config = resources[collection]
  const { account } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const record = params.get('record')
  const query = [...params].filter(([key]) => key !== 'record')
  const queryKey = new URLSearchParams(query).toString()
  const [searchDraft, setSearchDraft] = useState(null)
  const draft = searchDraft?.queryKey === queryKey ? searchDraft.values : Object.fromEntries(query)
  const [result, setResult] = useState(null)
  const [detail, setDetail] = useState(null)
  const [editor, setEditor] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    let active = true
    config.list(Object.fromEntries(new URLSearchParams(queryKey))).then(data => {
      if (active) setResult({ queryKey, version, data })
    }).catch(error => {
      if (active) setResult({ queryKey, version, error: apiMessage(error, 'Could not load records.') })
    })
    return () => { active = false }
  }, [config, queryKey, version])

  useEffect(() => {
    if (!record) return
    let active = true
    config.get(record).then(data => { if (active) setDetail({ record, version, data }) })
      .catch(error => { if (active) setDetail({ record, version, error: apiMessage(error, 'Could not load the record.') }) })
    return () => { active = false }
  }, [config, record, version])

  function pick(id) {
    setEditor('')
    const next = new URLSearchParams(params)
    if (id) next.set('record', id)
    else next.delete('record')
    setParams(next)
  }

  function submitSearch() {
    setEditor('')
    setParams(Object.entries(draft).flatMap(([key, value]) => key !== 'page' && value.trim() ? [[key, value.trim()]] : []))
  }

  function page(nextPage) {
    const next = new URLSearchParams(query)
    next.set('page', nextPage)
    setParams(next)
    setEditor('')
  }

  const refresh = () => setVersion(value => value + 1)
  const list = result?.queryKey === queryKey && result.version === version ? result : null
  const selected = record && detail?.record === record && detail.version === version ? detail : null
  const row = selected?.data
  const self = collection === 'admins' && row?._id === account.id
  const canEdit = config.update && !self && (collection !== 'products' || ['available', 'pending', 'rejected'].includes(row?.status))

  async function save(body) {
    if (editor === 'create') {
      const created = await config.create(body)
      pick(created._id)
    } else if (editor === 'password') await config.reset(row._id, body.password)
    else await config.update(row._id, body)
    setFeedback({ text: 'Changes saved.' })
    setEditor('')
    refresh()
  }

  async function run() {
    if (busy) return
    setBusy(true)
    try {
      await confirm.action()
      if (confirm.label.startsWith('Delete')) pick(null)
      setFeedback({ text: confirm.label + ' succeeded.' })
      refresh()
    } catch (error) {
      setFeedback({ error: true, text: apiMessage(error, 'Could not complete the action.') })
    } finally {
      setConfirm(null)
      setBusy(false)
    }
  }

  const columns = [
    ...(explorer ? [{ key: '_id', label: 'Document ID' }] : []), ...config.columns,
    { key: 'actions', label: 'Details', render: item => <button type="button" className="admin-button"
      aria-label={'View record ' + item._id} onClick={() => pick(item._id)}>View</button> }
  ]

  return <div className="admin-overview">
    {explorer && <p><Link to="/admin/database">All collections</Link> / {collection}</p>}
    {feedback && <p className={feedback.error ? 'admin-error' : 'admin-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <section className="admin-panel">
      <div className="admin-section-heading"><h2>{explorer ? 'Documents' : config.label}</h2>
        {config.create && <button type="button" className="admin-button admin-primary" onClick={() => setEditor('create')}>Create record</button>}
      </div>
      <AdminSearchFilters values={draft} onChange={(key, value) => setSearchDraft({ queryKey, values: { ...draft, [key]: value } })}
        onSubmit={submitSearch} filters={config.filters} />
      {!list && <AdminLoading />}
      {list?.error && <AdminEmpty title={list.error} role="alert"><button className="admin-button" onClick={refresh}>Retry</button></AdminEmpty>}
      {list?.data && <>
        <AdminTable caption={config.label + ' records'} columns={columns} rows={list.data.items} />
        <AdminPagination page={list.data.page} totalPages={list.data.totalPages} onChange={page} />
        {list.data.page > 1 && !list.data.items.length && <button className="admin-button" onClick={() => page(1)}>Back to first page</button>}
      </>}
    </section>
    {editor === 'create' && <section className="admin-panel"><h2>Create record</h2>
      <AdminRecordForm key="create" fields={config.reset ? [...config.fields, { ...passwordField, label: 'Password' }] : config.fields}
        onSave={save} onCancel={() => setEditor('')} />
    </section>}
    {record && editor !== 'create' && <section className="admin-panel">
      <div className="admin-section-heading"><h2>Record details</h2><button className="admin-button" onClick={() => pick(null)}>Close</button></div>
      {!selected && <AdminLoading />}
      {selected?.error && <p role="alert" className="admin-error">{selected.error}</p>}
      {row && <>
        <div className="admin-actions">
          {self && <Link to="/admin/settings">Manage my account</Link>}
          {canEdit && <button className="admin-button" onClick={() => setEditor('edit')}>Edit</button>}
          {config.reset && !self && <button className="admin-button" onClick={() => setEditor('password')}>Reset password</button>}
          {recordActions(collection, row, account, config).map(([label, action]) => (
            <button className="admin-button" key={label} onClick={() => setConfirm({ label, action })}>{label}</button>
          ))}
        </div>
        {editor && <AdminRecordForm key={editor + record} fields={editor === 'password' ? [passwordField] : config.fields}
          initial={row} editing onSave={save} onCancel={() => setEditor('')} />}
        {collection === 'students' && <nav className="admin-actions" aria-label="Related records">
          {relatedLists.map(([type, filter]) => <Link key={type} to={recordPath(type, explorer) + '?' + filter + '=' + row._id}>{resources[type].label}</Link>)}
        </nav>}
        {row.imageUrl && <img className="admin-record-image" src={row.imageUrl} alt={row.title ?? 'Record photo'} />}
        <RecordFields record={row} explorer={explorer} />
        {explorer && <details><summary>Formatted JSON</summary><pre className="admin-json">{JSON.stringify(row, null, 2)}</pre></details>}
      </>}
    </section>}
    <AdminConfirmDialog open={Boolean(confirm)} title={confirm?.label ?? 'Confirm action'} busy={busy}
      onCancel={() => setConfirm(null)} onConfirm={run}>
      <p>{confirm?.label === 'Archive account' ? 'This suspends sign-in and keeps the account’s history.'
        : confirm?.label === 'Delete administrator' || confirm?.label === 'Delete review' ? 'This permanently removes the selected record.'
          : 'Apply this action to the selected record?'}</p>
    </AdminConfirmDialog>
  </div>
}

import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import AdminRecordForm from '../../components/admin/AdminRecordForm'
import { updateAdminProfile, changeAdminPassword } from '../../services/adminService'
import { passwordField, resources } from './adminResources'

const passwordFields = [
  { name: 'currentPassword', label: 'Current password', type: 'password', autoComplete: 'current-password' },
  passwordField
]

export default function AdminSettings() {
  const { account, onLogout, onAccountChange } = useOutletContext()
  const [notice, setNotice] = useState('')
  const [passwordKey, setPasswordKey] = useState(0)
  return <div className="admin-overview">
    {notice && <p className="admin-success" role="status">{notice}</p>}
    <section className="admin-panel">
      <h2>Administrator profile</h2>
      <p>Role: Administrator</p>
      <AdminRecordForm key={account.email} editing fields={resources.admins.fields} initial={account} onSave={async body => {
        const result = await updateAdminProfile(body)
        onAccountChange(result.admin)
        setNotice('Profile updated.')
      }} />
    </section>
    <section className="admin-panel">
      <h2>Change password</h2>
      <AdminRecordForm key={passwordKey} fields={passwordFields} submitLabel="Change password" onSave={async body => {
        const result = await changeAdminPassword(body)
        onAccountChange(result.admin)
        setPasswordKey(value => value + 1)
        setNotice('Password changed. Older sessions have expired.')
      }} />
    </section>
    <section className="admin-panel"><button type="button" className="admin-button" onClick={onLogout}>Logout</button></section>
  </div>
}

import { useEffect, useState } from 'react'
import { listUsers } from '../../services/adminService'
import { readPhoto, photoError, passwordError, apiMessage } from '../../services/authForm'

function SellerPicker({ value, onChange }) {
  const [search, setSearch] = useState('')
  const [result, setResult] = useState({ items: [] })

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      listUsers({ status: 'active', limit: 20, ...(search.trim() && { search: search.trim() }) })
        .then(data => { if (active) setResult(data) })
        .catch(() => { if (active) setResult({ items: [], error: true }) })
    }, 200)
    return () => { active = false; clearTimeout(timer) }
  }, [search])

  return <div className="admin-fields">
    <label>Find seller<input type="search" value={search} maxLength={120} onChange={event => {
      setSearch(event.target.value)
      onChange('')
    }} /></label>
    <label>Seller<select required value={value ?? ''} onChange={event => onChange(event.target.value)}>
      <option value="">Select a seller</option>
      {result.items.map(user => <option key={user._id} value={user._id}>{user.firstName} {user.lastName} · {user.username}</option>)}
    </select></label>
    {result.error && <p role="alert">Could not load sellers. Change the search to retry.</p>}
    {result.total > result.items.length && <p>Refine your search to see other sellers.</p>}
  </div>
}

export default function AdminRecordForm({ fields, initial = {}, editing, onSave, onCancel, submitLabel = 'Save' }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(field => [
    field.name, field.type === 'date' ? initial[field.name]?.slice(0, 10) ?? '' :
      initial[field.name] ?? (field.name === 'role' ? 'student' : '')
  ])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const visible = fields.filter(field => (!field.createOnly || !editing) &&
    (!field.when || values[field.when[0]] === field.when[1]))
  const update = (key, value) => setValues(previous => ({ ...previous, [key]: value }))

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const body = {}
      for (const field of visible) {
        const value = values[field.name]
        if (field.name === 'password') {
          const message = passwordError(value)
          if (message) throw new Error(message)
        }
        if (field.type === 'file') {
          if (value) {
            const message = photoError(value)
            if (message) throw new Error(message)
            body[field.name] = await readPhoto(value)
          }
        } else body[field.name] = value
      }
      await onSave(body)
    } catch (failure) {
      setError(apiMessage(failure, failure.response ? 'Could not save changes.' : failure.message || 'Could not save changes.'))
    } finally {
      setBusy(false)
    }
  }

  return <form className="admin-form" onSubmit={submit}>
    <fieldset className="admin-fields" disabled={busy}>
      {visible.map(field => {
        const { name, label, type, options, minLength, maxLength, pattern } = field
        const value = values[name]
        const onChange = event => update(name, event.target.value)
        if (type === 'seller') return <SellerPicker key={name} value={value} onChange={next => update(name, next)} />
        return <label key={name}>{label}
          {options ? <select value={value} onChange={onChange} required>
            <option value="">Select {label.toLowerCase()}</option>
            {value && !options.some(option => option.value === value) && <option value={value}>{value}</option>}
            {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select> : type === 'textarea' ? <textarea rows={4} value={value} onChange={onChange} maxLength={maxLength} required />
            : type === 'file' ? <input type="file" accept="image/jpeg,image/png,image/webp" required={!editing}
              onChange={event => update(name, event.target.files[0] ?? '')} />
              : <input type={type ?? 'text'} value={value} onChange={onChange} required minLength={minLength}
                maxLength={maxLength} pattern={pattern} min={type === 'number' ? 0 : undefined}
                step={type === 'number' ? 'any' : undefined}
                autoComplete={type === 'password' ? field.autoComplete ?? 'new-password' : undefined} />}
        </label>
      })}
    </fieldset>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-actions">
      <button className="admin-button admin-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      {onCancel && <button type="button" className="admin-button" disabled={busy} onClick={onCancel}>Cancel</button>}
    </div>
  </form>
}

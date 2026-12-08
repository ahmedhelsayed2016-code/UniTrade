import { useEffect, useRef } from 'react'

export function AdminLoading({ label = 'Loading…' }) {
  return <p className="admin-state admin-panel" role="status">{label}</p>
}

export function AdminEmpty({ title, children, role }) {
  return <section className="admin-state admin-panel" role={role}><h2>{title}</h2>{children}</section>
}

export function AdminTable({ caption, columns, rows, rowKey = row => row._id, empty = 'No records found.' }) {
  if (!rows.length) return <p className="admin-state">{empty}</p>
  return (
    <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table className="admin-table">
        <caption>{caption}</caption>
        <thead><tr>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map(row => (
          <tr key={rowKey(row)}>{columns.map(column => (
            <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>
          ))}</tr>
        ))}</tbody>
      </table>
    </div>
  )
}

export function AdminSearchFilters({ values, onChange, onSubmit, filters = [] }) {
  return (
    <form className="admin-filters" role="search" onSubmit={event => { event.preventDefault(); onSubmit() }}>
      <label>Search<input type="search" maxLength={120} value={values.search ?? ''} onChange={event => onChange('search', event.target.value)} /></label>
      {filters.map(({ name, label, options }) => (
        <label key={name}>{label}
          {options ? <select value={values[name] ?? ''} onChange={event => onChange(name, event.target.value)}>
            <option value="">All</option>
            {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select> : <input maxLength={120} value={values[name] ?? ''} onChange={event => onChange(name, event.target.value)} />}
        </label>
      ))}
      <button className="admin-button" type="submit">Apply</button>
    </form>
  )
}

export function AdminPagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null
  return (
    <nav className="admin-pagination" aria-label="Pagination">
      <button className="admin-button" type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {totalPages}</span>
      <button className="admin-button" type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  )
}

export function AdminConfirmDialog({ open, title, children, onCancel, onConfirm, confirmLabel = 'Confirm', busy = false }) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    if (open && !element.open) element.showModal()
    else if (!open && element.open) element.close()
  }, [open])
  return (
    <dialog ref={dialog} className="admin-dialog admin-panel" aria-label={title}
      onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
      <h2>{title}</h2>
      {children}
      <div className="admin-pagination">
        <button className="admin-button" type="button" autoFocus disabled={busy} onClick={onCancel}>Cancel</button>
        <button className="admin-button admin-primary" type="button" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  )
}

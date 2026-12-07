import { useId, useState } from 'react'

export default function SearchBar({ className, label, search = '', placeholder = 'Search by title or description', onSearch }) {
  const id = useId()
  const [draft, setDraft] = useState(search)
  const [previousSearch, setPreviousSearch] = useState(search)

  if (previousSearch !== search) {
    setPreviousSearch(search)
    if (draft.trim() !== search) setDraft(search)
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSearch(draft.trim())
  }

  return (
    <form className={className} role="search" onSubmit={handleSubmit}>
      <label htmlFor={id}>{label}</label>
      <input id={id} name="search" type="search" value={draft}
        onChange={event => setDraft(event.target.value)} placeholder={placeholder} />
      <button type="submit">Search</button>
    </form>
  )
}

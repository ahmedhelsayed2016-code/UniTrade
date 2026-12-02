import { useEffect, useEffectEvent, useId, useState } from 'react'

export default function SearchBar({ className, label, search = '', placeholder = 'Search by title or description', onLiveSearch, onSearch }) {
  const id = useId()
  const [draft, setDraft] = useState(search)
  const [previousSearch, setPreviousSearch] = useState(search)
  const applyLiveSearch = useEffectEvent(onLiveSearch)

  // Sync external changes (such as Back) without disturbing the cursor while typing.
  if (previousSearch !== search) {
    setPreviousSearch(search)
    if (draft.trim() !== search) setDraft(search)
  }

  useEffect(() => {
    const keyword = draft.trim()
    if (keyword === search) return
    const timer = setTimeout(() => applyLiveSearch(keyword), 250)
    return () => clearTimeout(timer)
  }, [draft, search])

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

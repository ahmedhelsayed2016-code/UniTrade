import { useId } from 'react'

export default function SearchBar({ className, label, search = '', onSearch }) {
  const id = useId()

  function handleSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    onSearch(fields.get('search').trim())
  }

  return (
    <form className={className} role="search" onSubmit={handleSubmit}>
      <label htmlFor={id}>{label}</label>
      <input key={search} id={id} name="search" type="search"
        defaultValue={search} placeholder="Search by title or description" />
      <button type="submit">Search</button>
    </form>
  )
}

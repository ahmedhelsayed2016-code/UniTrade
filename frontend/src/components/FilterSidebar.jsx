import { useState } from 'react'

export default function FilterSidebar({ filters, onApply }) {
  const [expanded, setExpanded] = useState(false)

  function applyFilters(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    if (values.minPrice && values.maxPrice && Number(values.minPrice) > Number(values.maxPrice)) {
      form.elements.maxPrice.setCustomValidity('Maximum price must be at least the minimum price.')
      form.elements.maxPrice.reportValidity()
      return
    }
    onApply(values)
  }

  function clearFilters(event) {
    const form = event.currentTarget.form
    form.reset()
    form.elements.maxPrice.setCustomValidity('')
    onApply({ category: '', condition: '', minPrice: '', maxPrice: '' })
  }

  return (
    <aside className="marketplace-filters" aria-label="Product filters">
      <h2 className="marketplace-filter-heading">Filters</h2>
      <button className="marketplace-filter-toggle" type="button"
        aria-expanded={expanded} aria-controls="listing-filter-fields"
        onClick={() => setExpanded(!expanded)}>
        Filters <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      <form key={JSON.stringify(filters)} id="listing-filter-fields" className="marketplace-filter-fields"
        data-expanded={expanded} onSubmit={applyFilters}
        onInput={event => event.currentTarget.elements.maxPrice.setCustomValidity('')}>
        <label>
          Category
          <select name="category" defaultValue={filters.category}>
            <option value="">All categories</option>
            <option value="textbooks">Textbooks</option>
            <option value="electronics">Electronics</option>
            <option value="university-supplies">University supplies</option>
            <option value="accessories">Accessories</option>
            <option value="others">Others</option>
          </select>
        </label>
        <fieldset>
          <legend>Condition</legend>
          <label><input type="radio" name="condition" value="" defaultChecked={!filters.condition} /> All conditions</label>
          <label><input type="radio" name="condition" value="new" defaultChecked={filters.condition === 'new'} /> New</label>
          <label><input type="radio" name="condition" value="like-new" defaultChecked={filters.condition === 'like-new'} /> Like new</label>
          <label><input type="radio" name="condition" value="used" defaultChecked={filters.condition === 'used'} /> Used</label>
        </fieldset>
        <fieldset>
          <legend>Price range (EGP)</legend>
          <div className="marketplace-price-range">
            <label>Min<input type="number" name="minPrice" min="0" step="any" defaultValue={filters.minPrice} /></label>
            <label>Max<input type="number" name="maxPrice" min="0" step="any" defaultValue={filters.maxPrice} /></label>
          </div>
        </fieldset>
        <div className="marketplace-filter-actions">
          <button type="submit">Apply filters</button>
          <button type="button" className="marketplace-clear" onClick={clearFilters}>Clear all filters</button>
        </div>
      </form>
    </aside>
  )
}

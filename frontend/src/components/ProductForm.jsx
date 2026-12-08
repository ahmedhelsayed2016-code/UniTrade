import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { readPhoto, photoError, apiMessage } from '../services/authForm.js'

const categories = [
  { value: 'textbooks', label: 'Textbooks' },
  { value: 'electronics', label: 'Electronics' },
  { value: 'university-supplies', label: 'University supplies' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'others', label: 'Others' }
]

const conditions = [
  { value: 'new', label: 'New' },
  { value: 'like-new', label: 'Like new' },
  { value: 'used', label: 'Used' }
]

export default function ProductForm({
  initialProduct = {},
  onSubmit,
  readOnly = false,
  buttonText = 'Publish listing',
  editing = false
}) {
  const [form, setForm] = useState({
    title: initialProduct.title ?? '',
    description: initialProduct.description ?? '',
    price: initialProduct.price ?? '',
    category: initialProduct.category ?? '',
    condition: initialProduct.condition ?? ''
  })
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState('')
  const [imageError, setImageError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function handleChange(event) {
    const { name, value } = event.target
    setForm(previous => ({ ...previous, [name]: value }))
    setError('')
  }

  function handleImage(event) {
    const file = event.target.files[0]
    setImageError('')
    setPreview('')
    setImage(null)

    if (!file) return

    const validation = photoError(file)

    if (validation) {
      setImageError(validation)
      event.target.value = ''
      return
    }

    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (readOnly) return
    if (saving) return

    setError('')

    if (imageError) return setError(imageError)
    if (!initialProduct.imageUrl && !image) return setError('Please select a product image.')
    if (!form.title.trim() || !form.description.trim()) {
      return setError('Enter a title and description.')
    }

    if (
      form.price === '' ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      return setError('Enter a valid price.')
    }

    setSaving(true)

    try {
      const productData = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        price: Number(form.price)
      }

      if (image) productData.imageData = await readPhoto(image)

      await onSubmit(productData)
    } catch (failure) {
      setError(apiMessage(failure, 'Could not save the listing.'))
    } finally {
      setSaving(false)
    }
  }

  const displayedImage = preview || initialProduct.imageUrl

  return (
    <form className="listing-panel" onSubmit={handleSubmit}>
      <fieldset className="listing-fields" disabled={saving || readOnly}>
        <div className="listing-form-grid">
          <div className="listing-upload-section">
            <label className="listing-image-preview">
              {displayedImage
                ? <img src={displayedImage} alt="Product preview" />
                : <span>+ Add product photo (required)</span>}
              <input
                type="file"
                aria-label="Product image"
                required={!initialProduct.imageUrl}
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImage}
              />
            </label>

            <p className="listing-muted">
               JPG, PNG or WebP — Maximum 5 MB
            </p>

            {editing && initialProduct.imageUrl && (
              <p className="listing-muted">
                Select another image to replace the current one.
              </p>
            )}

            {imageError && (
              <p className="listing-error" role="alert">{imageError}</p>
            )}
          </div>

          <div className="listing-inputs">
            <label>
              Product title
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Scientific calculator"
                maxLength={120}
                required
              />
            </label>

            <label>
              Category
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                required
              >
                <option value="">Select category</option>
                {categories.map(category => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Condition
              <select
                name="condition"
                value={form.condition}
                onChange={handleChange}
                required
              >
                <option value="">Select condition</option>
                {conditions.map(condition => (
                  <option key={condition.value} value={condition.value}>
                    {condition.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Price (EGP)
              <input
                type="number"
                name="price"
                value={form.price}
                onChange={handleChange}
                min="0"
                step="any"
                placeholder="0.00"
                required
              />
            </label>
          </div>
        </div>

        <label className="listing-description-field">
          Description
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={6}
            maxLength={2000}
            placeholder="Describe your product..."
            required
          />
        </label>

        <p className="listing-muted" style={{ marginTop: 12 }}>
          {editing
            ? 'Saving sends this listing back for approval and cancels any pending purchase requests.'
            : 'Your listing will be public after a moderator approves it.'}
        </p>

        {error && <p className="listing-error" role="alert">{error}</p>}

        <div className="listing-actions">
          <Link className="listing-button listing-secondary" to="/my-listings">
            Cancel
          </Link>
          <button className="listing-button" type="submit" disabled={readOnly}>
            {saving ? 'Saving...' : buttonText}
          </button>
        </div>
      </fieldset>
    </form>
  )
}

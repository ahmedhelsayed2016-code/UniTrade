    import { useEffect, useState } from 'react'
    import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
    import Brand from '../components/Brand.jsx'
    import PhotoUpload from '../components/PhotoUpload.jsx'
    import { readPhoto } from '../services/authForm.js'
    import './Register.css'
    import './Profile.css'

    const categories = [
    { value: 'books', label: 'Books' },
    { value: 'electronics', label: 'Electronics' },
    { value: 'summaries', label: 'Summaries' },
    { value: 'supplies', label: 'Supplies' }
    ]

    const conditions = [
    { value: 'new', label: 'New' },
    { value: 'like-new', label: 'Like new' },
    { value: 'used', label: 'Used' }
    ]

    function itemImageError(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        return 'Choose a JPG, PNG, or WebP image.'
    }
    if (file.size === 0 || file.size > 1024 * 1024) {
        return 'Choose a non-empty image of 1 MB or less.'
    }
    return ''
    }

    export default function SellItem({ user }) {
    const { id } = useParams()
    const isEditing = Boolean(id)
    const navigate = useNavigate()

    const [isSaving, setIsSaving] = useState(false)
    const [error, setError] = useState('')
    const [loadedState, setLoadedState] = useState({ id: '', item: null, loadError: '' })

    const isLoadingItem = isEditing && loadedState.id !== id
    const existingItem = isEditing && loadedState.id === id ? loadedState.item : null
    const loadError = isEditing && loadedState.id === id ? loadedState.loadError : ''

    useEffect(() => {
        if (!isEditing) return
        const controller = new AbortController()

        fetch(`/api/items/${id}`, { credentials: 'include', signal: controller.signal })
        .then(async res => {
            const data = await res.json()
            if (!res.ok) throw new Error(data.message || 'Could not load item.')
            if (!controller.signal.aborted) {
            setLoadedState({ id, item: data.item, loadError: '' })
            }
        })
        .catch(err => {
            if (!controller.signal.aborted) {
            setLoadedState({ id, item: null, loadError: err.message || 'Could not load item.' })
            }
        })

        return () => controller.abort()
    }, [id, isEditing])

    if (!user) {
        return <Navigate to="/login" replace />
    }

    async function handleSubmit(event) {
        event.preventDefault()
        if (isSaving) return

        const form = event.currentTarget
        const values = Object.fromEntries(new FormData(form))
        const photoFile = form.elements.photo?.files?.[0]

        if (photoFile) {
        const validation = itemImageError(photoFile)
        if (validation) {
            setError(validation)
            return
        }
        }

        setIsSaving(true)
        setError('')

        try {
        const payload = {
        title: values.title,
        description: values.description,
        price: Number(values.price),
        category: values.category,
        condition: values.condition,
        ...(isEditing && values.status ? { status: values.status } : {}),
        ...(photoFile ? { image: await readPhoto(photoFile) } : {})
        }

        const url = isEditing ? `/api/items/${id}` : '/api/items'
        const method = isEditing ? 'PATCH' : 'POST'

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        })

        const data = await res.json()
        if (!res.ok) {
            throw new Error(data.message || 'Could not save the item. Please try again.')
        }

        navigate(isEditing ? `/items/${id}` : '/')
            } catch (err) {
        setError(err.message || 'Could not save the item. Please try again.')
        setIsSaving(false)
        }
    }

    const isOwner = !isEditing || (existingItem && existingItem.seller?.id === user.id)

    return (
        <main className="register-page profile-page">
        <div className="profile-navigation">
            <Brand className="profile-brand" />
            <Link to={isEditing ? `/items/${id}` : '/'} className="profile-home">
            <span aria-hidden="true">←</span> {isEditing ? 'Back to item' : 'Home'}
            </Link>
        </div>

        <article className="register-card profile-card">
            <header className="profile-header">
            <div className="profile-identity">
                <h1>{isEditing ? 'Edit your listing' : 'List an item for sale'}</h1>
                <p>
                {isEditing
                    ? 'Update the price, description, photo, or mark the item as sold.'
                    : 'Share textbooks, electronics, summaries, or supplies with students on campus.'}
                </p>
            </div>
            </header>

            {isLoadingItem && <p role="status">Loading item details…</p>}
            {!isLoadingItem && loadError && <p role="alert" className="register-status password-error">{loadError}</p>}
            {!isLoadingItem && existingItem && !isOwner && (
            <p role="alert" className="register-status password-error">
                You can only edit items that you listed.
            </p>
            )}

            {(!isEditing || (!isLoadingItem && existingItem && isOwner)) && (
            <form className="profile-section" onSubmit={handleSubmit}>
                <fieldset className="register-fields profile-fields" disabled={isSaving}>
                <label className="register-field">
                    Item title
                    <input
                    name="title"
                    defaultValue={existingItem?.title ?? ''}
                    placeholder="e.g., Casio fx-991ES Plus Calculator"
                    minLength={3}
                    maxLength={100}
                    required
                    />
                </label>

                <div className="register-names">
                    <label className="register-field">
                    Category
                    <select name="category" defaultValue={existingItem?.category ?? 'books'} required>
                        {categories.map(cat => (
                        <option key={cat.value} value={cat.value}>{cat.label}</option>
                        ))}
                    </select>
                    </label>

                    <label className="register-field">
                    Condition
                    <select name="condition" defaultValue={existingItem?.condition ?? 'used'} required>
                        {conditions.map(cond => (
                        <option key={cond.value} value={cond.value}>{cond.label}</option>
                        ))}
                    </select>
                    </label>
                </div>

                <div className="register-names">
                    <label className="register-field">
                    Price (EGP)
                    <input
                        name="price"
                        type="number"
                        min={0}
                        max={1000000}
                        step="any"
                        defaultValue={existingItem?.price ?? ''}
                        placeholder="e.g., 350"
                        required
                    />
                    </label>

                    {isEditing && (
                    <label className="register-field">
                        Listing status
                        <select name="status" defaultValue={existingItem?.status ?? 'available'}>
                        <option value="available">Available</option>
                        <option value="sold">Sold</option>
                        </select>
                    </label>
                    )}
                </div>

                <label className="register-field">
                    Description
                    <textarea
                        name="description"
                        rows={4}
                        minLength={5}
                        maxLength={1000}
                        defaultValue={existingItem?.description ?? ''}
                        placeholder="Mention the condition, edition/model, and where you can meet on campus."
                        required
                    />
                    </label>

                <PhotoUpload
                    name="photo"
                    label={isEditing ? 'Replace item photo (optional)' : 'Item photo (JPG, PNG, or WebP up to 1 MB)'}
                />

                <div className="profile-actions">
                    <button className="register-submit" type="submit">
                    {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Publish listing'}
                    </button>
                    <Link className="profile-secondary" to={isEditing ? `/items/${id}` : '/'}>
                    Cancel
                    </Link>
                </div>
                </fieldset>

                {error && <p role="alert" className="register-status password-error">{error}</p>}
            </form>
            )}
        </article>
        </main>
    )
    }
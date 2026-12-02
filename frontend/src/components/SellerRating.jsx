import { useEffect, useState } from 'react'
import { getSellerRating } from '../services/reviewService.js'

export default function SellerRating({ sellerId }) {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    getSellerRating(sellerId, controller.signal)
      .then(result => { if (!controller.signal.aborted) setSummary(result) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [sellerId])

  if (error) return <p className="listing-muted">Seller rating is unavailable.</p>
  if (!summary) return <p className="listing-muted">Loading seller rating…</p>
  if (!summary.reviewCount) return <p className="listing-muted">No seller reviews yet.</p>

  return <p>
    Seller rating <strong><span aria-hidden="true">★ </span>{summary.averageRating.toFixed(1)}/5</strong>
    {' · '}{summary.reviewCount} {summary.reviewCount === 1 ? 'review' : 'reviews'}
  </p>
}

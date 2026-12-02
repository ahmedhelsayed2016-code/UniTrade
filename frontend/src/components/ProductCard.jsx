import { useState } from 'react'
import { Link } from 'react-router-dom'
import './ProductCard.css'

function displayLabel(value = '') {

  const text = String(value ?? '').replaceAll('-', ' ')

  return text.charAt(0).toUpperCase() + text.slice(1)
}

export default function ProductCard({ product }) {

  const [failedImageUrl, setFailedImageUrl] = useState(null)

  const {
    title,
    price,
    category,
    condition,
    status,
    imageUrl,
    seller,
    sellerRating
  } = product

  const showImage = imageUrl && imageUrl !== failedImageUrl

  const sellerName = [
    seller?.firstName,
    seller?.lastName
  ].filter(Boolean).join(' ')

  return (

    <Link
      className="listing-card-link"
      to={`/products/${product._id}`}
    >

      <article className="product-card">

        <div className="product-card-media">

          {showImage ? (

            <img
              src={imageUrl}
              alt={title}
              loading="lazy"
              onError={() => setFailedImageUrl(imageUrl)}
            />

          ) : (

            <span>No image available</span>

          )}

        </div>

        <div className="product-card-body">

          <div className="product-card-meta">

            <span>{displayLabel(category)}</span>

            <span className="product-card-condition">
              {displayLabel(condition)}
            </span>

          </div>

          <h3>{title}</h3>

          <strong className="product-card-price">
            EGP {Number(price ?? 0).toLocaleString('en-EG')}
          </strong>

          <div className="product-card-footer">

            <span>
              Seller: {sellerName || 'Unknown seller'}
            </span>

            <span>{displayLabel(status)}</span>

            <span>
              {sellerRating?.reviewCount > 0 && Number.isFinite(sellerRating.averageRating)
                ? <>Seller rating: <strong>★ {sellerRating.averageRating.toFixed(1)}/5</strong> ({sellerRating.reviewCount} {sellerRating.reviewCount === 1 ? 'review' : 'reviews'})</>
                : sellerRating?.reviewCount === 0 ? 'No seller reviews yet' : 'Seller rating unavailable'}
            </span>

          </div>

        </div>

      </article>

    </Link>

  )
}

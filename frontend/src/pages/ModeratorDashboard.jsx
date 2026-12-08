import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'

import {
  getModeration,
  moderateProduct,
  dismissReport
} from '../services/communityService.js'

import { apiMessage } from '../services/authForm.js'

function name(student) {
  return [
    student?.firstName,
    student?.lastName
  ].filter(Boolean).join(' ') || 'Unknown student'
}

function ListingPreview({ product }) {
  const [failed, setFailed] = useState(false)

  if (!product) {
    return <p>Listing no longer exists.</p>
  }

  return (
    <div className="community-preview">
      <div className="listing-thumbnail">
        {product.imageUrl && !failed
          ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              onError={() => setFailed(true)}
            />
          )
          : <span>No image</span>}
      </div>

      <div>
        <h3>{product.title}</h3>

        <p>
          EGP {Number(product.price).toLocaleString('en-EG')}
          {' · '}
          {product.category}
          {' · '}
          {product.condition}
        </p>

        <p>Seller: {name(product.seller)}</p>

        <p className={`listing-status status-${product.status}`}>
          {product.status}
        </p>

        <p className="community-description">
          {product.description}
        </p>
      </div>
    </div>
  )
}

export default function ModeratorDashboard({ admin = false, readOnly = false }) {
  const [dashboard, setDashboard] = useState({
    pending: [],
    available: [],
    reports: []
  })

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('pending')

  async function refreshDashboard(signal) {
    const response = await getModeration(signal)

    console.log('Moderation response:', response)

    const data = response?.data ?? response

    console.log('Moderation data:', data)
    console.log('Pending products:', data?.pending)

    if (
      !Array.isArray(data?.pending) ||
      !Array.isArray(data?.available) ||
      !Array.isArray(data?.reports)
    ) {
      throw new Error('Invalid moderation response.')
    }

    if (signal?.aborted) return

    setDashboard({
      pending: data.pending,
      available: data.available,
      reports: data.reports
    })

    setError('')
  }

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        await refreshDashboard(controller.signal)

      } catch (failure) {
        if (!controller.signal.aborted) {
          console.error('Moderation loading error:', failure)

          setError(
            apiMessage(
              failure,
              failure.message || 'Could not load moderation dashboard.'
            )
          )
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    load()

    return () => controller.abort()
  }, [])

  useEffect(() => {
    console.log('Dashboard state:', dashboard)
    console.log('Pending count:', dashboard.pending.length)
    console.log('Available count:', dashboard.available.length)
    console.log('Reports count:', dashboard.reports.length)
  }, [dashboard])

  async function run(operation) {
    if (busy) return

    setBusy(true)
    setError('')

    try {
      await operation()
      await refreshDashboard()

    } catch (failure) {
      console.error('Moderation action error:', failure)

      setError(
        apiMessage(
          failure,
          failure.message || 'Could not perform this action.'
        )
      )

    } finally {
      setBusy(false)
    }
  }

  function moderate(product, action) {
    const messages = {
      reject: 'Are you sure you want to reject this listing?',
      remove: 'Are you sure you want to remove this listing?'
    }

    if (
      action !== 'approve' &&
      !window.confirm(messages[action])
    ) {
      return
    }

    return run(() =>
      moderateProduct(
        product._id,
        action,
        product.updatedAt
      )
    )
  }

  function handleDismiss(reportId) {
    if (!window.confirm('Dismiss this report?')) {
      return
    }

    return run(() => dismissReport(reportId))
  }

  return (
    <div className="market-page">

      <header className="market-header">
        <nav className="market-width listing-nav">
          <Brand className="market-brand" />

          <Link to="/marketplace">
            Marketplace
          </Link>

          {!readOnly && <Link to={admin ? '/admin' : '/profile'}>
            {admin ? 'Administrator dashboard' : 'My Profile'}
          </Link>}
        </nav>
      </header>

      <main className="listing-page moderator-page">

        <div className="listing-heading">
          <div>
            <h1>Moderator Dashboard</h1>

            <p className="listing-muted">
              Manage listings and investigate reported products.
            </p>
          </div>

          <button
            className="listing-button listing-secondary"
            disabled={busy || loading}
            onClick={() => run(async () => {})}
          >
            {busy ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="community-tabs">

          <button
            className={`listing-button ${
              tab === 'pending' ? '' : 'listing-secondary'
            }`}
            aria-pressed={tab === 'pending'}
            onClick={() => setTab('pending')}
          >
            Pending Listings ({dashboard.pending.length})
          </button>

          <button
            className={`listing-button ${
              tab === 'available' ? '' : 'listing-secondary'
            }`}
            aria-pressed={tab === 'available'}
            onClick={() => setTab('available')}
          >
            Available Listings ({dashboard.available.length})
          </button>

          <button
            className={`listing-button ${
              tab === 'reports' ? '' : 'listing-secondary'
            }`}
            aria-pressed={tab === 'reports'}
            onClick={() => setTab('reports')}
          >
            Open Reports ({dashboard.reports.length})
          </button>

        </div>

        {loading && (
          <p>Loading dashboard...</p>
        )}

        {error && (
          <p role="alert" className="listing-error">
            {error}
          </p>
        )}

        {tab === 'pending' && (
          <>
            {!loading &&
              !error &&
              dashboard.pending.length === 0 && (
                <div className="listing-panel listing-empty">
                  <h2>No listings awaiting approval</h2>

                  <p>
                    All submitted listings have been reviewed.
                  </p>
                </div>
              )}

            {dashboard.pending.map(product => (
              <article
                className="listing-panel community-card"
                key={product._id}
              >

                <ListingPreview
                  key={`${product._id}-${product.updatedAt}`}
                  product={product}
                />

                <div className="listing-actions">

                  <button
                    className="listing-button"
                    disabled={busy || readOnly}
                    onClick={() => moderate(product, 'approve')}
                  >
                    Approve
                  </button>

                  <button
                    className="listing-button listing-danger"
                    disabled={busy || readOnly}
                    onClick={() => moderate(product, 'reject')}
                  >
                    Reject
                  </button>

                </div>
              </article>
            ))}
          </>
        )}

        {tab === 'available' && (
          <>
            {!loading &&
              !error &&
              dashboard.available.length === 0 && (
                <div className="listing-panel listing-empty">
                  <h2>No available listings</h2>

                  <p>
                    There are currently no approved products.
                  </p>
                </div>
              )}

            {dashboard.available.map(product => (
              <article
                className="listing-panel community-card"
                key={product._id}
              >

                <ListingPreview product={product} />

                <div className="listing-actions">

                  <button
                    className="listing-button listing-danger"
                    disabled={busy || readOnly}
                    onClick={() => moderate(product, 'remove')}
                  >
                    Remove Listing
                  </button>

                </div>
              </article>
            ))}
          </>
        )}

        {tab === 'reports' && (
          <>
            {!loading &&
              !error &&
              dashboard.reports.length === 0 && (
                <div className="listing-panel listing-empty">
                  <h2>No open reports</h2>

                  <p>
                    There are no reported listings to investigate.
                  </p>
                </div>
              )}

            {dashboard.reports.map(report => (
              <article
                className="listing-panel community-card"
                key={report._id}
              >

                <ListingPreview product={report.product} />

                <div className="community-report">

                  <strong>
                    Reported by {name(report.reporter)}
                  </strong>

                  <p>{report.reason}</p>

                </div>

                <div className="listing-actions">

                  <button
                    className="listing-button listing-secondary"
                    disabled={busy || readOnly}
                    onClick={() => handleDismiss(report._id)}
                  >
                    Dismiss Report
                  </button>

                  {report.product &&
                    [
                      'pending',
                      'available',
                      'reserved',
                      'rejected'
                    ].includes(report.product.status) && (

                      <button
                        className="listing-button listing-danger"
                        disabled={busy || readOnly}
                        onClick={() =>
                          moderate(report.product, 'remove')
                        }
                      >
                        Remove Listing
                      </button>

                    )}

                </div>
              </article>
            ))}
          </>
        )}

      </main>
    </div>
  )
}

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

        {product.imageUrl && !failed ? (

          <img
            src={product.imageUrl}
            alt={product.title}
            onError={() => setFailed(true)}
          />

        ) : (

          <span>No image</span>

        )}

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


export default function ModeratorDashboard() {

  const [dashboard, setDashboard] = useState({
    pending: [],
    available: [],
    reports: []
  })

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [tab, setTab] = useState('pending')


  // Load dashboard information

  async function refreshDashboard(signal) {

    const data = await getModeration(signal)

    setDashboard({
      pending: Array.isArray(data.pending)
        ? data.pending
        : [],

      available: Array.isArray(data.available)
        ? data.available
        : [],

      reports: Array.isArray(data.reports)
        ? data.reports
        : []
    })

  }


  // Initial dashboard loading

  useEffect(() => {

    const controller = new AbortController()

    async function load() {

      try {

        await refreshDashboard(controller.signal)

      } catch (failure) {

        if (!controller.signal.aborted) {

          setError(
            apiMessage(
              failure,
              'Could not load moderation dashboard.'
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


  // Perform moderator actions and refresh the dashboard

  async function run(operation) {

    if (busy) return

    setBusy(true)
    setError('')

    try {

      await operation()

      await refreshDashboard()

    } catch (failure) {

      setError(
        apiMessage(
          failure,
          'Could not perform this action.'
        )
      )

    } finally {

      setBusy(false)

    }

  }


  // Approve, reject or remove a product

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


  // Dismiss a report

  function handleDismiss(reportId) {

    if (!window.confirm('Dismiss this report?')) {
      return
    }

    return run(() => dismissReport(reportId))

  }


  // Render dashboard

  return (

    <div className="market-page">

      {/* Navigation */}

      <header className="market-header">

        <nav className="market-width listing-nav">

          <Brand className="market-brand" />

          <Link to="/marketplace">
            Marketplace
          </Link>

          <Link to="/profile">
            My Profile
          </Link>

        </nav>

      </header>


      <main className="listing-page">

        {/* Dashboard Heading */}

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
            Refresh
          </button>

        </div>


        {/* Dashboard Tabs */}

        <div className="community-tabs">

          <button
            className={`listing-button ${
              tab === 'pending'
                ? ''
                : 'listing-secondary'
            }`}
            aria-pressed={tab === 'pending'}
            onClick={() => setTab('pending')}
          >
            Pending Listings ({dashboard.pending.length})
          </button>


          <button
            className={`listing-button ${
              tab === 'available'
                ? ''
                : 'listing-secondary'
            }`}
            aria-pressed={tab === 'available'}
            onClick={() => setTab('available')}
          >
            Available Listings ({dashboard.available.length})
          </button>


          <button
            className={`listing-button ${
              tab === 'reports'
                ? ''
                : 'listing-secondary'
            }`}
            aria-pressed={tab === 'reports'}
            onClick={() => setTab('reports')}
          >
            Open Reports ({dashboard.reports.length})
          </button>

        </div>


        {/* Loading */}

        {loading && (
          <p>Loading dashboard...</p>
        )}


        {/* Error */}

        {error && (

          <p
            role="alert"
            className="listing-error"
          >
            {error}
          </p>

        )}


        {/* TAB 1: PENDING LISTINGS */}

        {tab === 'pending' && (

          <>

            {!loading && dashboard.pending.length === 0 && (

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
                    disabled={busy}
                    onClick={() => moderate(product, 'approve')}
                  >
                    Approve
                  </button>

                  <button
                    className="listing-button listing-danger"
                    disabled={busy}
                    onClick={() => moderate(product, 'reject')}
                  >
                    Reject
                  </button>

                </div>

              </article>

            ))}

          </>

        )}


        {/* TAB 2: AVAILABLE LISTINGS */}

        {tab === 'available' && (

          <>

            {!loading && dashboard.available.length === 0 && (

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

                <ListingPreview
                  product={product}
                />

                <div className="listing-actions">

                  <button
                    className="listing-button listing-danger"
                    disabled={busy}
                    onClick={() => moderate(product, 'remove')}
                  >
                    Remove Listing
                  </button>

                </div>

              </article>

            ))}

          </>

        )}


        {/* TAB 3: OPEN REPORTS */}

        {tab === 'reports' && (

          <>

            {!loading && dashboard.reports.length === 0 && (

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

                <ListingPreview
                  product={report.product}
                />


                <div className="community-report">

                  <strong>
                    Reported by {name(report.reporter)}
                  </strong>

                  <p>{report.reason}</p>

                </div>


                <div className="listing-actions">

                  <button
                    className="listing-button listing-secondary"
                    disabled={busy}
                    onClick={() => handleDismiss(report._id)}
                  >
                    Dismiss Report
                  </button>


                  {report.product &&
                    ['pending', 'available', 'reserved', 'rejected']
                      .includes(report.product.status) && (

                      <button
                        className="listing-button listing-danger"
                        disabled={busy}
                        onClick={() => moderate(report.product, 'remove')}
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
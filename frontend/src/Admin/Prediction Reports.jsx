import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  RotateCcw,
  Users,
  AlertTriangle,
  TrendingUp,
  Activity,
  Trash2,
  Calendar,
  Clock,
} from 'lucide-react'
import Sidebar from '../components/Sidebar'
import { apiUrl } from '../api'
import './Overview.css'
import './Prediction Reports.css'

function PredictionReports() {
  const [isNavOpen, setIsNavOpen] = useState(false)
  const [currentDate] = useState(() => new Date())
  const [reports, setReports] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterLevel, setFilterLevel] = useState('All')
  const [filterRoute, setFilterRoute] = useState('All')

  const dateLabel = currentDate.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const dateTime = [
    currentDate.getFullYear(),
    String(currentDate.getMonth() + 1).padStart(2, '0'),
    String(currentDate.getDate()).padStart(2, '0'),
  ].join('-')

  // Fetch all student prediction inquiries from backend
  const fetchReports = async () => {
    setIsLoading(true)
    try {
      const res = await fetch(apiUrl('/api/predictions'))
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          setReports(data)
        }
      }
    } catch (err) {
      console.error('Failed to load student prediction reports:', err)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [])

  // Delete a student prediction report
  const handleDeleteReport = async (predId) => {
    if (!window.confirm(`Are you sure you want to delete prediction record #PR-00${predId}?`)) {
      return
    }
    try {
      const res = await fetch(apiUrl(`/api/predictions/${predId}`), {
        method: 'DELETE',
      })
      if (res.ok) {
        setReports((prev) => prev.filter((r) => r.id !== predId))
      }
    } catch (err) {
      console.error('Failed to delete prediction record:', err)
    }
  }

  // Extract distinct route names for filter
  const distinctRoutes = useMemo(() => {
    const set = new Set(reports.map((r) => r.route).filter(Boolean))
    return Array.from(set).sort()
  }, [reports])

  // Summary statistics
  const stats = useMemo(() => {
    const total = reports.length
    const high = reports.filter((r) => String(r.status).toUpperCase() === 'HIGH').length
    const moderate = reports.filter((r) => String(r.status).toUpperCase() === 'MODERATE').length
    const low = reports.filter((r) => String(r.status).toUpperCase() === 'LOW').length
    const uniqueStudents = new Set(reports.map((r) => r.user_email?.toLowerCase()).filter(Boolean)).size

    return { total, high, moderate, low, uniqueStudents }
  }, [reports])

  // Filtered reports
  const filteredReports = useMemo(() => {
    return reports.filter((item) => {
      const s = search.toLowerCase()
      const studentName = String(item.user_name || '').toLowerCase()
      const studentEmail = String(item.user_email || '').toLowerCase()
      const route = String(item.route || '').toLowerCase()
      const repId = `pr-${item.id}`.toLowerCase()
      const travelDate = String(item.date || '').toLowerCase()

      const matchSearch =
        !search.trim() ||
        studentName.includes(s) ||
        studentEmail.includes(s) ||
        route.includes(s) ||
        repId.includes(s) ||
        travelDate.includes(s)

      const itemStatus = String(item.status || '').toUpperCase()
      const matchFilter = filterLevel === 'All' || itemStatus === filterLevel.toUpperCase()

      const matchRoute = filterRoute === 'All' || item.route === filterRoute

      return matchSearch && matchFilter && matchRoute
    })
  }, [reports, search, filterLevel, filterRoute])

  return (
    <div className="admin-overview-shell">
      <header id="header" className="admin-overview-header">
        <div className="header-intro">
          <button
            className="menu-toggle"
            type="button"
            aria-label={isNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isNavOpen}
            aria-controls="dashboard-navigation"
            onClick={() => setIsNavOpen(!isNavOpen)}
          >
            <span />
            <span />
            <span />
          </button>
          <p className="header-brand">Campus Transit System</p>
          <time className="current-date" dateTime={dateTime}>{dateLabel}</time>
        </div>
        <button className="account-button admin-privilege-button" type="button" aria-label="Admin privileges">
          <span>Admin Privileges</span>
        </button>
      </header>

      <Sidebar role="admin" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

      <main className="admin-reports-page">
        <div className="reports-heading-row">
          <div className="admin-reports-heading">
            <h1>Student Prediction Query Reports</h1>
            <p>Historical audit of AI crowd prediction requests submitted by students across campus routes.</p>
          </div>

          <button
            type="button"
            className="btn-refresh-reports"
            onClick={fetchReports}
            disabled={isLoading}
            title="Refresh latest student prediction queries from database"
          >
            <RotateCcw size={15} className={isLoading ? 'animate-spin' : ''} />
            {isLoading ? 'Loading Reports...' : 'Refresh Reports'}
          </button>
        </div>

        {/* 1. Summary Statistics Grid */}
        <section className="reports-stats-grid" aria-label="Prediction statistics summary">
          <article className="reports-stat-card">
            <div className="reports-stat-head">
              <span className="reports-stat-lbl">Total Student Queries</span>
              <Activity size={18} color="#2563eb" />
            </div>
            <p className="reports-stat-val">{stats.total}</p>
            <p className="reports-stat-sub">Lifetime student inquiries recorded</p>
          </article>

          <article className="reports-stat-card">
            <div className="reports-stat-head">
              <span className="reports-stat-lbl">High Crowd Inquiries</span>
              <AlertTriangle size={18} color="#dc2626" />
            </div>
            <p className="reports-stat-val">{stats.high}</p>
            <p className="reports-stat-sub">Predicted above 75% capacity</p>
          </article>

          <article className="reports-stat-card">
            <div className="reports-stat-head">
              <span className="reports-stat-lbl">Moderate / Low Queries</span>
              <TrendingUp size={18} color="#16a34a" />
            </div>
            <p className="reports-stat-val">{stats.moderate + stats.low}</p>
            <p className="reports-stat-sub">Balanced transit demand forecasts</p>
          </article>

          <article className="reports-stat-card">
            <div className="reports-stat-head">
              <span className="reports-stat-lbl">Active Student Users</span>
              <Users size={18} color="#7c3aed" />
            </div>
            <p className="reports-stat-val">{stats.uniqueStudents}</p>
            <p className="reports-stat-sub">Distinct students who ran AI predictions</p>
          </article>
        </section>

        {/* 2. Prediction Reports Table Card */}
        <section className="reports-card" aria-label="Prediction inquiries table">
          <div className="reports-controls">
            <div className="reports-search">
              <Search size={16} color="#64748b" />
              <input
                type="search"
                placeholder="Search by student name, email, route, or date..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="reports-filter">
              <select value={filterLevel} onChange={(e) => setFilterLevel(e.target.value)}>
                <option value="All">All Crowd Levels ({reports.length})</option>
                <option value="HIGH">High Crowd ({stats.high})</option>
                <option value="MODERATE">Moderate Crowd ({stats.moderate})</option>
                <option value="LOW">Low Crowd ({stats.low})</option>
              </select>

              {distinctRoutes.length > 0 && (
                <select value={filterRoute} onChange={(e) => setFilterRoute(e.target.value)}>
                  <option value="All">All Routes</option>
                  {distinctRoutes.map((rName) => (
                    <option key={rName} value={rName}>
                      {rName}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="reports-table-scroll">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Report ID</th>
                  <th>Student Name</th>
                  <th>Email Address</th>
                  <th>Route Inquired</th>
                  <th>Travel Schedule</th>
                  <th>Predicted Passengers</th>
                  <th>Predicted Level</th>
                  <th>Queried On</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((item) => {
                  const statusKey = String(item.status || 'LOW').toLowerCase()
                  const firstLetter = (item.user_name || item.user_email || 'S')[0].toUpperCase()

                  return (
                    <tr key={item.id}>
                      <td style={{ fontWeight: 700, color: '#172554' }}>
                        #PR-00{item.id}
                      </td>
                      <td>
                        <div className="student-user-cell">
                          <span className="student-avatar">{firstLetter}</span>
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>
                            {item.user_name || 'Student'}
                          </span>
                        </div>
                      </td>
                      <td style={{ color: '#64748b', fontSize: '12px' }}>
                        {item.user_email || '—'}
                      </td>
                      <td style={{ fontWeight: 600, color: '#1e3a8a' }}>
                        {item.route}
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#334155' }}>
                          <Calendar size={12} color="#64748b" /> {item.date} &bull; <Clock size={12} color="#64748b" /> {item.time}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>
                          {item.predicted_passengers} / {item.capacity}
                        </span>{' '}
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          ({item.occupancy_rate}%)
                        </span>
                      </td>
                      <td>
                        <span className={`crowd-pill ${statusKey}`}>
                          {item.status}
                        </span>
                      </td>
                      <td style={{ color: '#64748b', fontSize: '11px' }}>
                        {item.created_at || 'Just now'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-delete-report"
                          onClick={() => handleDeleteReport(item.id)}
                          title="Delete prediction inquiry"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  )
                })}

                {!filteredReports.length && (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                      {isLoading ? (
                        <span>Loading student prediction history from database...</span>
                      ) : (
                        <span>No student prediction inquiries found matching your filters.</span>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}

export default PredictionReports
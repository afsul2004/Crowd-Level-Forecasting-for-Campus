import { useEffect, useMemo, useState } from 'react'
import { BusFront, Calendar, Clock3, Plus, Search, ShieldCheck } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import { apiUrl } from '../api'
import './Overview.css'
import './Passenger Records.css'

const defaultPassengerObservations = [
    { id: 1, route: 'Route 1 - Cholapuram to Kumbakonam', timestamp: '2026-11-16 12:15:00', count: 35, capacity: 40 },
    { id: 2, route: 'Route 2 - Cholapuram to Swamimalai', timestamp: '2026-11-16 15:30:00', count: 15, capacity: 42 },
    { id: 3, route: 'Route 3 - Cholapuram to NatchiyarKovil', timestamp: '2026-11-15 14:00:00', count: 18, capacity: 38 },
    { id: 4, route: 'Route 4 - Cholapuram to Thanjavur', timestamp: '2026-11-15 17:45:00', count: 32, capacity: 35 }
]

function getRecordValue(record, ...keys) {
    for (const key of keys) {
        if (record[key] !== undefined && record[key] !== null) return record[key]
    }
    return ''
}

function getDateValue(timestamp) {
    const datePrefix = String(timestamp).match(/^\d{4}-\d{2}-\d{2}/)
    if (datePrefix) return datePrefix[0]

    const parsedDate = new Date(timestamp)
    return Number.isNaN(parsedDate.getTime()) ? '' : parsedDate.toLocaleDateString('en-CA')
}

function getCategory(occupancy) {
    if (occupancy >= 75) return 'HIGH'
    if (occupancy >= 40) return 'MEDIUM'
    return 'LOW'
}

function PassengerRecords() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [currentDate, setCurrentDate] = useState(() => new Date())
    const [records, setRecords] = useState(defaultPassengerObservations)
    const [search, setSearch] = useState('')
    const [selectedDate, setSelectedDate] = useState('')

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

    useEffect(() => {
        const now = new Date()
        const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        const timeout = window.setTimeout(() => setCurrentDate(new Date()), nextDay.getTime() - now.getTime())

        return () => window.clearTimeout(timeout)
    }, [currentDate])

    useEffect(() => {
        const controller = new AbortController()

        async function loadObservations() {
            try {
                const response = await fetch(apiUrl('/api/passenger-records'), { signal: controller.signal })
                if (response.ok) {
                    const data = await response.json()
                    if (Array.isArray(data) && data.length) {
                        setRecords(data)
                    }
                }
            } catch {
                // Keep default observations
            }
        }

        loadObservations()
        return () => controller.abort()
    }, [])

    const filteredRecords = useMemo(() => records.filter((record) => {
        const route = getRecordValue(record, 'route_name', 'route', 'Route_name')
        const timestamp = getRecordValue(record, 'observation_timestamp', 'observed_at', 'timestamp')
        const matchesSearch = String(route).toLowerCase().includes(search.trim().toLowerCase())
        const matchesDate = !selectedDate || getDateValue(timestamp) === selectedDate

        return matchesSearch && matchesDate
    }), [records, search, selectedDate])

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
                <button
                    className="account-button admin-privilege-button"
                    type="button"
                    aria-label="Admin privileges"
                >
                    <span>Admin Privileges</span>
                </button>
            </header>

            <Sidebar role="admin" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

            <main className="passenger-records-page">
                <div className="passenger-records-heading">
                    <div>
                        <h1>Passenger Count Ground-Truth Records</h1>
                        <p>Official observed boarding data used for training and evaluating machine learning crowd forecasting models.</p>
                    </div>
                    <button className="passenger-records-add-button" type="button" disabled>
                        <Plus size={18} />
                        Log Passenger Observation
                    </button>
                </div>

                <aside className="passenger-records-integrity" aria-label="Ground-truth integrity note">
                    <ShieldCheck size={22} className="passenger-records-integrity-icon" />
                    <p>
                        <strong>Ground-Truth Integrity Note:</strong> The counts recorded here represent physically observed passenger
                        boardings from campus sensors and turnstiles, strictly distinct from ML-predicted counts.
                    </p>
                </aside>

                <section className="passenger-records-card" aria-label="Passenger observations">
                    <div className="passenger-records-controls">
                        <label className="passenger-records-search">
                            <Search size={18} aria-hidden="true" />
                            <span className="visually-hidden">Search by route</span>
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search by route name..."
                            />
                        </label>
                        <label className="passenger-records-date">
                            <Calendar size={18} aria-hidden="true" />
                            <span className="visually-hidden">Filter by observation date</span>
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(event) => setSelectedDate(event.target.value)}
                            />
                        </label>
                        <div className="passenger-records-controls-right">
                            {selectedDate && (
                                <button
                                    type="button"
                                    className="passenger-records-clear-filter"
                                    onClick={() => setSelectedDate('')}
                                >
                                    Clear Date
                                </button>
                            )}
                            <span className="passenger-records-count">
                                {`${filteredRecords.length} of ${records.length} records`}
                            </span>
                        </div>
                    </div>

                    <div className="passenger-records-table-scroll">
                        <table className="passenger-records-table">
                            <thead>
                                <tr>
                                    <th scope="col">Bus Route</th>
                                    <th scope="col">Observation Timestamp</th>
                                    <th scope="col">Observed Count</th>
                                    <th scope="col">Vehicle Capacity</th>
                                    <th scope="col">Occupancy Rate</th>
                                    <th scope="col">Observed Category</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRecords.length ? filteredRecords.map((record, index) => {
                                    const route = getRecordValue(record, 'route_name', 'route', 'Route_name') || 'Unknown route'
                                    const timestamp = getRecordValue(record, 'observation_timestamp', 'observed_at', 'timestamp')
                                    const countValue = getRecordValue(record, 'observed_count', 'passenger_count', 'count')
                                    const capacityValue = getRecordValue(record, 'vehicle_capacity', 'capacity')
                                    const count = countValue === '' ? Number.NaN : Number(countValue)
                                    const capacity = capacityValue === '' ? Number.NaN : Number(capacityValue)
                                    const hasCounts = Number.isFinite(count) && Number.isFinite(capacity) && capacity > 0
                                    const occupancy = hasCounts ? Math.round((count / capacity) * 100) : null
                                    const category = occupancy === null ? '' : getCategory(occupancy)
                                    const formattedTimestamp = timestamp && !Number.isNaN(new Date(timestamp).getTime())
                                        ? new Date(timestamp).toLocaleString()
                                        : String(timestamp || '—')

                                    return (
                                        <tr key={record.id ?? `${route}-${timestamp}-${index}`}>
                                            <td className="passenger-records-route">
                                                <BusFront size={17} />
                                                <span>{route}</span>
                                            </td>
                                            <td>
                                                <span className="passenger-records-timestamp">
                                                    <Clock3 size={15} />
                                                    <span>{formattedTimestamp}</span>
                                                </span>
                                            </td>
                                            <td className="passenger-records-strong">
                                                {Number.isFinite(count) ? `${count} passengers` : '—'}
                                            </td>
                                            <td>
                                                {Number.isFinite(capacity) && capacity > 0 ? `${capacity} seats` : '—'}
                                            </td>
                                            <td>
                                                {occupancy === null ? '—' : (
                                                    <span className="passenger-records-occupancy">
                                                        <span className="passenger-records-meter" aria-hidden="true">
                                                            <span
                                                                className={`passenger-records-meter-fill ${category.toLowerCase()}`}
                                                                style={{ width: `${Math.min(occupancy, 100)}%` }}
                                                            />
                                                        </span>
                                                        <span className="passenger-records-occupancy-num">{occupancy}%</span>
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {category && (
                                                    <span className={`passenger-records-category ${category.toLowerCase()}`}>
                                                        {category}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    )
                                }) : (
                                    <tr>
                                        <td className="passenger-records-message" colSpan="6">
                                            No passenger records match your current search or date filter.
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

export default PassengerRecords

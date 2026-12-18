import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock3, User, Bus } from 'lucide-react'
import Sidebar from './components/Sidebar'
import { apiUrl } from './api'
import './Busroutes.css'

function ScheduleItem({ route, days, capacity, departure, stopping }) {
    return (
        <article className="schedule-item">
            <div className="schedule-clock-icon">
                <Clock3 size={19} aria-hidden="true" />
            </div>
            <div className="activity-item-copy schedule-item-copy">
                <h3>{route}</h3>
                <p>{days}<span className="schedule-dot">·</span>{capacity}</p>
            </div>
            <span className="departure-time">{departure}</span>
            {stopping && <span className="route-stops">Stops: {stopping}</span>}
        </article>
    )
}

function Busroutes() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [activeFilter, setActiveFilter] = useState('All')
    const [search, setSearch] = useState('')
    const [currentDate, setCurrentDate] = useState(() => new Date())
    const [allocatedRoute, setAllocatedRoute] = useState(null)
    const [allocatedSchedules, setAllocatedSchedules] = useState([])
    const [campusSchedules, setCampusSchedules] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [userName, setUserName] = useState(() => sessionStorage.getItem('campusUserName') || '')
    const navigate = useNavigate()
    const userEmail = sessionStorage.getItem('campusUserEmail')
    const dateTime = [
        currentDate.getFullYear(),
        String(currentDate.getMonth() + 1).padStart(2, '0'),
        String(currentDate.getDate()).padStart(2, '0'),
    ].join('-')
    const dateLabel = currentDate.toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })

    useEffect(() => {
        const now = new Date()
        const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        const timeout = window.setTimeout(
            () => setCurrentDate(new Date()),
            nextDay.getTime() - now.getTime(),
        )

        return () => window.clearTimeout(timeout)
    }, [currentDate])

    useEffect(() => {
        const controller = new AbortController()

        async function loadRoutesAndSchedules() {
            setLoading(true)
            setError('')

            try {
                // 1. Try to load user allocated route
                if (userEmail) {
                    try {
                        const response = await fetch(apiUrl('/api/checkuser'), { signal: controller.signal })
                        if (response.ok) {
                            const data = await response.json()
                            if (Array.isArray(data)) {
                                const accountRows = data.filter((row) => (
                                    String(row[2]).trim().toLowerCase() === userEmail.trim().toLowerCase()
                                ))

                                if (accountRows.length) {
                                    const dbUserName = String(accountRows[0][1] || '').trim()
                                    setUserName(dbUserName)
                                    if (dbUserName) sessionStorage.setItem('campusUserName', dbUserName)

                                    const [id, , , , name, origin, destination, stops, capacity, status] = accountRows[0]
                                    const schedules = accountRows
                                        .filter((row) => String(row[4]).trim() === String(name).trim())
                                        .map(([scheduleId, , , , , , , , , , departure, days]) => ({
                                            id: scheduleId,
                                            departure,
                                            days,
                                        }))

                                    setAllocatedRoute({ id, name, origin, destination, stops, capacity, status })
                                    setAllocatedSchedules(schedules)
                                }
                            }
                        }
                    } catch {
                        // ignore and fall through to campus schedules
                    }
                }

                // 2. Load all campus schedules and routes for comprehensive overview
                const [rRes, sRes] = await Promise.all([
                    fetch(apiUrl('/api/Busroot'), { signal: controller.signal }),
                    fetch(apiUrl('/api/busschedule'), { signal: controller.signal }),
                ])

                if (rRes.ok && sRes.ok) {
                    const rData = await rRes.json()
                    const sData = await sRes.json()

                    const routeMap = new Map()
                    if (Array.isArray(rData)) {
                        rData.forEach((r) => {
                            routeMap.set(String(r[1]).trim().toLowerCase(), {
                                origin: r[2],
                                destination: r[3],
                                stops: r[4],
                                capacity: r[5] || 50,
                                status: r[6] || 'Active',
                            })
                        })
                    }

                    if (Array.isArray(sData)) {
                        const compiled = sData.map((s) => {
                            const rInfo = routeMap.get(String(s[1]).trim().toLowerCase()) || {}
                            return {
                                id: s[0],
                                route: s[1],
                                departure: s[2],
                                days: s[3],
                                origin: rInfo.origin || '',
                                destination: rInfo.destination || '',
                                stops: rInfo.stops || '',
                                capacity: rInfo.capacity || 50,
                                status: rInfo.status || 'Active',
                            }
                        })
                        setCampusSchedules(compiled)
                    }
                }
            } catch (loadError) {
                if (loadError.name !== 'AbortError') {
                    setError(loadError.message || 'Unable to load bus routes.')
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false)
            }
        }

        loadRoutesAndSchedules()
        return () => controller.abort()
    }, [userEmail])

    const searchTerm = search.trim().toLowerCase()

    // Filter schedules
    const targetSchedules = allocatedRoute && allocatedSchedules.length
        ? allocatedSchedules.map((s) => ({
            ...s,
            route: allocatedRoute.name,
            origin: allocatedRoute.origin,
            destination: allocatedRoute.destination,
            stops: allocatedRoute.stops,
            capacity: allocatedRoute.capacity,
            status: allocatedRoute.status,
        }))
        : campusSchedules

    const filteredSchedules = useMemo(() => {
        return targetSchedules.filter((schedule) => {
            const matchesStatus =
                activeFilter === 'All' ||
                String(schedule.status || '').trim().toLowerCase() === activeFilter.toLowerCase()

            const matchesSearch = [
                schedule.route,
                schedule.origin,
                schedule.destination,
                schedule.stops,
                schedule.departure,
                schedule.days,
            ].some((v) => String(v || '').toLowerCase().includes(searchTerm))

            return matchesStatus && matchesSearch
        })
    }, [targetSchedules, activeFilter, searchTerm])

    return (
        <>
            <header id="header">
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
                    <p style={{ fontSize: '20px' }} className="header-brand">Campus Transit System</p>
                    <time className="current-date" dateTime={dateTime}>{dateLabel}</time>
                </div>
                <button
                    className="account-button"
                    type="button"
                    aria-label={userEmail ? `Signed in as ${userName || 'Student'}` : 'Sign in'}
                    onClick={() => navigate(userEmail ? '/MyProfile' : '/')}>
                    <span>{userEmail ? userName || 'Student' : 'Sign in'}</span>
                    <User size={18} aria-hidden="true" />
                </button>
            </header>
            <Sidebar role="student" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

            <div className="Body">
                <h1>Campus Bus Routes &amp; Schedules</h1>
                <p>Explore all active campus transit routes, stops, and scheduled departures.</p>

                {allocatedRoute && (
                    <section className="allocated-route-summary" aria-label="Allocated route and total buses">
                        <div>
                            <p className="allocated-route-label">Your allocated route</p>
                            <h2>{allocatedRoute.name}</h2>
                            <p>{allocatedRoute.origin} to {allocatedRoute.destination}</p>
                            <p>Stops: {allocatedRoute.stops}</p>
                            <span className={`allocated-route-status ${String(allocatedRoute.status).trim().toLowerCase()}`}>
                                {allocatedRoute.status}
                            </span>
                        </div>
                        <div className="allocated-bus-total">
                            <span>Total Buses</span>
                            <strong>{allocatedSchedules.length}</strong>
                            <span>Scheduled departures</span>
                        </div>
                    </section>
                )}

                <div className="bus-routes-container">
                    <input
                        type="search"
                        placeholder="Search for a route name, stop or time..."
                        className="search-bar"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                    <span className="route-filter-label">Status:</span>
                    {['All', 'Active', 'Maintenance'].map((filter) => (
                        <button
                            key={filter}
                            className={`route-filter-button${activeFilter === filter ? ' is-active' : ''}`}
                            type="button"
                            aria-pressed={activeFilter === filter}
                            onClick={() => setActiveFilter(filter)}
                        >
                            {filter}
                        </button>
                    ))}
                    <span className="route-result-count">
                        {loading ? 'Loading schedules...' : `${filteredSchedules.length} of ${targetSchedules.length} departures`}
                    </span>
                </div>

                {loading && <p className="route-page-message" role="status">Loading bus route schedules...</p>}
                {error && <p className="route-page-message route-page-error" role="alert">{error}</p>}

                <article className="bus-routes-list" aria-label="Bus route schedules">
                    {!loading && !error && filteredSchedules.map((schedule) => (
                        <ScheduleItem
                            key={`${schedule.id}-${schedule.route}-${schedule.departure}-${schedule.days}`}
                            route={schedule.route}
                            stopping={schedule.stops}
                            days={schedule.days}
                            capacity={`${schedule.capacity} seats`}
                            departure={schedule.departure}
                        />
                    ))}

                    {!loading && !error && targetSchedules.length > 0 && !filteredSchedules.length && (
                        <p className="route-page-message">No schedules match the selected search or status filter.</p>
                    )}

                    {!loading && !error && targetSchedules.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '36px 20px', background: '#fff', borderRadius: '12px' }}>
                            <Bus size={36} color="#64748b" style={{ margin: '0 auto 12px' }} />
                            <p className="route-page-message" style={{ margin: 0 }}>No bus route schedules found in the database.</p>
                        </div>
                    )}
                </article>
            </div>
        </>
    )
}

export default Busroutes

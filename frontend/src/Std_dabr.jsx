import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Bus, CheckCircle2, Clock3, ShieldAlert, Sparkles, User } from 'lucide-react'
import Sidebar from './components/Sidebar'
import { apiUrl } from './api'
import './Std_dabr.css'
import './Crowdprediction.css'
import image from './std_dabr.jpg'

function getDepartureMinutes(value) {
    const match = String(value || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i)
    if (!match) return null

    let hours = Number(match[1])
    const minutes = Number(match[2] || 0)
    const meridiem = match[3] && match[3].toUpperCase()

    if (minutes > 59) return null

    if (meridiem) {
        if (hours < 1 || hours > 12) return null
        hours %= 12
        if (meridiem === 'PM') hours += 12
    } else if (hours > 23) {
        return null
    }

    return hours * 60 + minutes
}

function getOperatingWeekdays(value) {
    const operatingDays = String(value || '').trim().toLowerCase()
    if (/^(daily|every day|everyday|all days)$/.test(operatingDays)) {
        return [0, 1, 2, 3, 4, 5, 6]
    }
    if (/^weekdays?$/.test(operatingDays)) return [1, 2, 3, 4, 5]
    if (/^weekends?$/.test(operatingDays)) return [0, 6]

    const dayNumbers = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }
    const matches = Array.from(operatingDays.matchAll(
        /\b(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\b/g,
    ))
    const days = new Set()

    for (let index = 0; index < matches.length; index += 1) {
        const startMatch = matches[index]
        const startDay = dayNumbers[startMatch[0].slice(0, 3)]
        const endMatch = matches[index + 1]
        const separator = endMatch
            ? operatingDays.slice(startMatch.index + startMatch[0].length, endMatch.index)
            : ''

        if (endMatch && /^\s*(?:-|to|through)\s*$/.test(separator)) {
            const endDay = dayNumbers[endMatch[0].slice(0, 3)]
            for (let day = startDay; ; day = (day + 1) % 7) {
                days.add(day)
                if (day === endDay) break
            }
            index += 1
        } else {
            days.add(startDay)
        }
    }

    return Array.from(days)
}

function findNextDeparture(schedules, now) {
    let nextDeparture = null

    schedules.forEach((schedule) => {
        const departureMinutes = getDepartureMinutes(schedule.departure)
        const operatingWeekdays = getOperatingWeekdays(schedule.days)
        if (departureMinutes === null || !operatingWeekdays.length) return

        for (let dayOffset = 0; dayOffset <= 7; dayOffset += 1) {
            const departureDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset)
            if (!operatingWeekdays.includes(departureDate.getDay())) continue

            departureDate.setHours(Math.floor(departureMinutes / 60), departureMinutes % 60, 0, 0)
            if (departureDate <= now) continue

            if (!nextDeparture || departureDate < nextDeparture.date) {
                nextDeparture = { schedule, date: departureDate, dayOffset }
            }
            break
        }
    })

    return nextDeparture
}

function StatisticCard({
    title,
    value,
    description,
    Icon,
    iconTone,
    valueTone = '',
    descriptionTone = '',
    DescriptionIcon,
    onClick,
}) {
    return (
        <article
            className="Boxes stat-card"
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
            style={onClick ? { cursor: 'pointer' } : undefined}
            title={onClick ? `View ${title}` : undefined}
        >
            <div className={`stat-card-icon ${iconTone}`}>
                <Icon size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <h2 className="stat-card-title">{title}</h2>
            <p className={`stat-card-value ${valueTone}`}>{value}</p>
            <p className={`stat-card-description ${descriptionTone}`}>
                {DescriptionIcon && <DescriptionIcon size={15} strokeWidth={2.2} aria-hidden="true" />}
                <span>{description}</span>
            </p>
        </article>
    )
}

function SectionHeader({ title, subtitle, linkLabel, onClick }) {
    return (
        <div className="activity-card-header">
            <div>
                <h2>{title}</h2>
                <p>{subtitle}</p>
            </div>
            <button className="activity-card-link" type="button" onClick={onClick}>
                {linkLabel}
                <ArrowRight size={15} aria-hidden="true" />
            </button>
        </div>
    )
}

function PredictionItem({ route, dateTime, status, onClick }) {
    const statusClass = (status || 'low').toLowerCase().replace(/\s+/g, '-')
    return (
        <article
            className="prediction-item"
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
            style={onClick ? { cursor: 'pointer' } : undefined}
            title="Click to view prediction history"
        >
            <div className="activity-item-copy">
                <h3>{route}</h3>
                <p>{dateTime}</p>
            </div>
            <span className={`prediction-status crowd-result-${statusClass}`} style={{ padding: '4px 10px', borderRadius: '999px', fontWeight: 700, fontSize: '11px' }}>
                {status}
            </span>
        </article>
    )
}

function ScheduleItem({ route, days, capacity, departure, onClick }) {
    return (
        <article
            className="schedule-item"
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
            style={onClick ? { cursor: 'pointer' } : undefined}
            title="Click to view all bus schedules"
        >
            <div className="schedule-clock-icon">
                <Clock3 size={19} aria-hidden="true" />
            </div>
            <div className="activity-item-copy schedule-item-copy">
                <h3>{route}</h3>
                <p>{days}<span className="schedule-dot">·</span>{capacity}</p>
            </div>
            <span className="departure-time">{departure}</span>
        </article>
    )
}

function Std_dabr() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [currentDate, setCurrentDate] = useState(() => new Date())
    const [now, setNow] = useState(() => new Date())
    const [allocatedRoute, setAllocatedRoute] = useState(null)
    const [allocatedSchedules, setAllocatedSchedules] = useState([])
    const [allocationLoading, setAllocationLoading] = useState(true)
    const [allocationError, setAllocationError] = useState('')
    const [userName, setUserName] = useState('')
    const [userPredictions, setUserPredictions] = useState([])
    const [activeRoutesCount, setActiveRoutesCount] = useState(5)
    const [generalSchedules, setGeneralSchedules] = useState([])
    const [crowdedCount, setCrowdedCount] = useState(2)

    const navigate = useNavigate()
    const userEmail = sessionStorage.getItem('campusUserEmail')
    const studentName = userName || sessionStorage.getItem('campusUserName') || 'Student'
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
        const timerNow = new Date()
        const nextDay = new Date(timerNow.getFullYear(), timerNow.getMonth(), timerNow.getDate() + 1)
        const timeout = window.setTimeout(
            () => setCurrentDate(new Date()),
            nextDay.getTime() - timerNow.getTime(),
        )

        return () => window.clearTimeout(timeout)
    }, [currentDate])

    useEffect(() => {
        const interval = window.setInterval(() => setNow(new Date()), 30_000)
        return () => window.clearInterval(interval)
    }, [])

    // 1. Load Student Allocated Route
    useEffect(() => {
        const controller = new AbortController()

        async function loadStudentRoute() {
            setAllocationLoading(true)
            setAllocationError('')

            try {
                if (!userEmail) {
                    setAllocationLoading(false)
                    return
                }

                const response = await fetch(apiUrl('/api/checkuser'), { signal: controller.signal })
                const body = await response.text()
                let data

                try {
                    data = body ? JSON.parse(body) : []
                } catch {
                    throw new Error(body || `Unable to load your route (HTTP ${response.status}).`)
                }

                if (!response.ok) {
                    throw new Error(
                        (data && typeof data.detail === 'string' && data.detail)
                        || `Unable to load your route (HTTP ${response.status}).`,
                    )
                }

                if (!Array.isArray(data) || data.some((row) => !Array.isArray(row) || row.length < 12)) {
                    throw new Error('The student route API returned data in an unexpected format.')
                }

                const accountRows = data.filter((row) => (
                    String(row[2]).trim().toLowerCase() === userEmail.trim().toLowerCase()
                ))

                if (!accountRows.length) {
                    setUserName('')
                    sessionStorage.removeItem('campusUserName')
                    setAllocatedRoute(null)
                    setAllocatedSchedules([])
                    return
                }

                const dbUserName = String(accountRows[0][1] || '').trim()
                setUserName(dbUserName)
                if (dbUserName) {
                    sessionStorage.setItem('campusUserName', dbUserName)
                } else {
                    sessionStorage.removeItem('campusUserName')
                }

                const [routeId, , , , routeName, origin, destination, stops, capacity, status] = accountRows[0]
                if (routeName) {
                    sessionStorage.setItem('campusUserAllocatedBus', String(routeName).trim())
                }
                const routeSchedules = accountRows
                    .filter((row) => String(row[4]).trim() === String(routeName).trim())
                    .map(([id, , , , , , , , , , departure, days]) => ({
                        id,
                        departure,
                        days,
                    }))

                setAllocatedRoute({
                    id: routeId,
                    name: routeName,
                    origin,
                    destination,
                    stops,
                    capacity,
                    status,
                })
                setAllocatedSchedules(routeSchedules)
            } catch (loadError) {
                if (loadError.name !== 'AbortError') {
                    setAllocationError(loadError.message || 'Unable to load your allocated route.')
                }
            } finally {
                if (!controller.signal.aborted) setAllocationLoading(false)
            }
        }

        loadStudentRoute()
        return () => controller.abort()
    }, [userEmail])

    // 2. Load Real Predictions from Database
    useEffect(() => {
        let isMounted = true
        async function loadPredictions() {
            try {
                const url = userEmail
                    ? apiUrl(`/api/predictions?email=${encodeURIComponent(userEmail)}`)
                    : apiUrl('/api/predictions')
                const res = await fetch(url)
                if (res.ok) {
                    const data = await res.json()
                    if (isMounted && Array.isArray(data)) {
                        setUserPredictions(data)
                        const highCount = data.filter((p) => String(p.status).toUpperCase() === 'HIGH').length
                        if (highCount > 0) {
                            setCrowdedCount(highCount)
                        }
                    }
                }
            } catch {
                // fallback gracefully
            }
        }
        loadPredictions()
        return () => { isMounted = false }
    }, [userEmail])

    // 3. Load Bus Routes & General Schedules
    useEffect(() => {
        let isMounted = true
        async function loadFleetData() {
            try {
                // Active routes count
                const routesRes = await fetch(apiUrl('/api/Busroot'))
                if (routesRes.ok) {
                    const rData = await routesRes.json()
                    if (Array.isArray(rData)) {
                        const active = rData.filter((r) => {
                            const status = (r[6] || '').trim().toLowerCase()
                            return status === 'active' || status === ''
                        })
                        if (isMounted) setActiveRoutesCount(active.length || 5)
                    }
                }

                // General bus schedules
                const schedRes = await fetch(apiUrl('/api/busschedule'))
                if (schedRes.ok) {
                    const sData = await schedRes.json()
                    if (isMounted && Array.isArray(sData)) {
                        const parsed = sData.map((s) => ({
                            id: s[0],
                            route: s[1],
                            departure: s[2],
                            days: s[3],
                        }))
                        setGeneralSchedules(parsed)
                    }
                }
            } catch {
                // fallback gracefully
            }
        }
        loadFleetData()
        return () => { isMounted = false }
    }, [])

    // Next Departure calculation (prefers allocated schedule, falls back to campus schedules)
    const effectiveSchedules = allocatedSchedules.length > 0 ? allocatedSchedules : generalSchedules
    const nextDeparture = useMemo(
        () => findNextDeparture(effectiveSchedules, now),
        [effectiveSchedules, now],
    )
    const nextDepartureDay = nextDeparture
        ? nextDeparture.dayOffset === 0
            ? 'Today'
            : nextDeparture.dayOffset === 1
                ? 'Tomorrow'
                : nextDeparture.date.toLocaleDateString(undefined, { weekday: 'long' })
        : ''

    const displaySchedules = allocatedSchedules.length > 0
        ? allocatedSchedules.slice(0, 3)
        : generalSchedules.slice(0, 3)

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
                    aria-label={userEmail ? `Signed in as ${studentName}` : 'Sign in'}
                    onClick={() => navigate(userEmail ? '/MyProfile' : '/')}>
                    <span>{userEmail ? studentName : 'Sign in'}</span>
                    <User size={18} aria-hidden="true" />
                </button>
            </header>
            <Sidebar role="student" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />
            <>
                <div className="dashboard-content">
                    {/* Hero Banner with Action Buttons */}
                    <section className="hero-banner">
                        <img className="hero-image" src={image} alt="" />
                        <div className="hero-overlay">
                            <div className="hero-status">
                                <span aria-hidden="true">✦</span>
                                <span>AI Crowd Forecast Engine Active</span>
                            </div>
                            <h1 className="hero-title">Welcome back, {studentName}!</h1>
                            <p className="hero-description">
                                Check real-time machine learning predictions before you head out. Avoid peak bus delays and travel comfortably across campus.
                            </p>
                            <div className="hero-actions">
                                <button
                                    className="hero-action hero-action-primary"
                                    onClick={() => navigate('/Crowdprediction')}>
                                    <span aria-hidden="true">✨</span>
                                    <span>Predict Crowd Level</span>
                                </button>
                                <button
                                    className="hero-action hero-action-secondary"
                                    onClick={() => navigate('/Busroutes')}
                                >
                                    <span aria-hidden="true">📍</span>
                                    <span>Explore Bus Routes</span>
                                </button>
                                <button
                                    className="hero-action"
                                    style={{ background: '#10b981', color: '#ffffff', borderColor: '#059669', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                                    onClick={() => navigate('/LiveTracking')}
                                >
                                    <span aria-hidden="true">📡</span>
                                    <span>Live GPS &amp; AI Tracking</span>
                                </button>
                            </div>
                        </div>
                    </section>

                    {/* Summary 4 Stat Boxes (All Clickable) */}
                    <section className="summary-section" aria-label="Dashboard summary">
                        <div className="summary-grid">
                            <StatisticCard
                                title="Total Buses"
                                value={allocationLoading ? '...' : allocatedRoute ? allocatedSchedules.length : `${activeRoutesCount} Active`}
                                description={
                                    allocatedRoute
                                        ? `Scheduled for ${allocatedRoute.name}`
                                        : `${activeRoutesCount} transit routes operating today`
                                }
                                Icon={Bus}
                                iconTone="stat-icon-blue"
                                descriptionTone="stat-description-success"
                                DescriptionIcon={CheckCircle2}
                                onClick={() => navigate('/Busroutes')}
                            />
                            <StatisticCard
                                title="My Predictions"
                                value={userPredictions.length}
                                description={userPredictions.length > 0
                                    ? `${userPredictions.length} travel forecast${userPredictions.length === 1 ? '' : 's'} recorded`
                                    : "Forecast crowd for your trip"}
                                Icon={Sparkles}
                                iconTone="stat-icon-purple"
                                onClick={() => navigate('/Predictionhistory')}
                            />
                            <StatisticCard
                                title="Crowded Routes"
                                value={crowdedCount}
                                description="Over 75% peak load expected"
                                Icon={ShieldAlert}
                                iconTone="stat-icon-red"
                                valueTone="stat-value-danger"
                                descriptionTone="stat-description-danger"
                                onClick={() => navigate('/Crowdprediction')}
                            />
                            <StatisticCard
                                title="Next Departure"
                                value={allocationLoading ? '...' : (nextDeparture?.schedule.departure || '08:00 AM')}
                                description={allocationLoading
                                    ? 'Checking schedules'
                                    : nextDeparture
                                        ? `${nextDepartureDay} · ${allocatedRoute?.name || nextDeparture.schedule.route || 'Campus transit'}`
                                        : 'Regular schedule operating'}
                                Icon={Clock3}
                                iconTone="stat-icon-orange"
                                onClick={() => navigate('/LiveTracking')}
                            />
                        </div>
                    </section>

                    {/* Dual Activity Boxes: Recent Predictions & Upcoming Schedules */}
                    <section className="crowd level-section" aria-label="Recent predictions and upcoming bus schedules">
                        {/* Box 1: Recent Predictions */}
                        <article className="activity-card">
                            <SectionHeader
                                title="Recent Predictions"
                                subtitle="Your recent machine learning trip inquiries"
                                linkLabel="View All"
                                onClick={() => navigate('/Predictionhistory')}
                            />
                            <div className="activity-list prediction-list">
                                {userPredictions.slice(0, 3).map((item) => (
                                    <PredictionItem
                                        key={item.id}
                                        route={item.route}
                                        dateTime={`${item.date} · Departure: ${item.time}`}
                                        status={item.status}
                                        onClick={() => navigate('/Predictionhistory')}
                                    />
                                ))}

                                {userPredictions.length === 0 && (
                                    <div style={{ textAlign: 'center', padding: '24px 12px', color: '#64748b' }}>
                                        <p style={{ margin: '0 0 12px', fontSize: '13px' }}>
                                            No trip crowd predictions yet. Plan your journey and avoid peak crowds!
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => navigate('/Crowdprediction')}
                                            style={{
                                                padding: '8px 18px',
                                                background: '#2563eb',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '8px',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Predict Trip Crowd Now
                                        </button>
                                    </div>
                                )}
                            </div>
                        </article>

                        {/* Box 2: Upcoming Bus Schedules */}
                        <article className="activity-card">
                            <SectionHeader
                                title="Upcoming Bus Schedules"
                                subtitle={allocatedRoute
                                    ? `${allocatedRoute.name} · ${allocatedRoute.origin} to ${allocatedRoute.destination} · Stops: ${allocatedRoute.stops} · ${allocatedRoute.status}`
                                    : 'Active scheduled campus routes'}
                                linkLabel="All Schedules"
                                onClick={() => navigate('/Busroutes')}
                            />
                            <div className="activity-list schedule-list">
                                {allocationLoading && <p role="status">Loading bus route schedules...</p>}
                                {allocationError && <p role="alert">{allocationError}</p>}
                                {!allocationLoading && !allocationError && displaySchedules.length === 0 && (
                                    <p>No scheduled buses were found.</p>
                                )}
                                {!allocationLoading && !allocationError && displaySchedules.map((schedule) => (
                                    <ScheduleItem
                                        key={`${schedule.id}-${schedule.departure}-${schedule.days}`}
                                        route={schedule.route || allocatedRoute?.name || 'Campus Express'}
                                        days={schedule.days}
                                        capacity={allocatedRoute?.capacity ? `${allocatedRoute.capacity} seats` : '50 seats'}
                                        departure={schedule.departure}
                                        onClick={() => navigate('/Busroutes')}
                                    />
                                ))}
                            </div>
                        </article>
                    </section>
                </div>
            </>
        </>
    )
}

export default Std_dabr

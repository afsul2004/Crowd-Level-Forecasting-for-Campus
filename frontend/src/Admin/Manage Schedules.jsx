import { useEffect, useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import { apiUrl } from '../api'
import './Manage Schedules.css'

function getApiErrorMessage(detail) {
    if (typeof detail === 'string') return detail
    if (!Array.isArray(detail)) return ''

    return detail.map((error) => {
        const location = Array.isArray(error.loc) ? error.loc.join('.') : ''
        return [location, error.msg].filter(Boolean).join(': ')
    }).join('\n')
}

async function postSchedule(schedule) {
    const response = await fetch(apiUrl('/api/addbusschedule'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule),
    })
    const body = await response.text()
    let data = {}

    try {
        data = body ? JSON.parse(body) : {}
    } catch {
        data = { detail: body }
    }

    if (!response.ok) {
        throw new Error(getApiErrorMessage(data.detail) || `Unable to add schedule (HTTP ${response.status}).`)
    }
}

async function deleteSchedule(id) {
    const response = await fetch(apiUrl('/api/deletebusschedule'), {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
    })
    const body = await response.text()
    let data = {}

    try {
        data = body ? JSON.parse(body) : {}
    } catch {
        data = { detail: body }
    }

    if (!response.ok) {
        throw new Error(getApiErrorMessage(data.detail) || `Unable to delete schedule (HTTP ${response.status}).`)
    }
}

function ManageSchedules() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [currentDate] = useState(() => new Date())
    const [schedules, setSchedules] = useState([])
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)
    const [busyScheduleId, setBusyScheduleId] = useState(null)
    const [scheduleActionError, setScheduleActionError] = useState('')
    const [scheduleActionSuccess, setScheduleActionSuccess] = useState('')
    const [isAddFormOpen, setIsAddFormOpen] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [addError, setAddError] = useState('')
    const [addSuccess, setAddSuccess] = useState('')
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
        const controller = new AbortController()

        async function loadSchedules() {
            setLoading(true)
            setError('')

            try {
                const response = await fetch(apiUrl('/api/busschedule'), { signal: controller.signal })
                const body = await response.text()
                let data

                try {
                    data = body ? JSON.parse(body) : []
                } catch {
                    throw new Error(body || `Unable to load schedules (HTTP ${response.status}).`)
                }

                if (!response.ok) {
                    throw new Error(getApiErrorMessage(data.detail) || `Unable to load schedules (HTTP ${response.status}).`)
                }

                if (!Array.isArray(data) || data.some((schedule) => !Array.isArray(schedule) || schedule.length < 4)) {
                    throw new Error('The schedule API returned data in an unexpected format.')
                }

                setSchedules(data.map(([id, route, departure, operatingDays]) => ({
                    id,
                    route,
                    departure,
                    operatingDays,
                })))
            } catch (loadError) {
                if (loadError.name !== 'AbortError') {
                    setError(loadError.message || 'Unable to load schedules.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false)
                }
            }
        }

        loadSchedules()
        return () => controller.abort()
    }, [refreshKey])

    const filteredSchedules = useMemo(() => {
        const query = search.trim().toLowerCase()
        if (!query) return schedules

        return schedules.filter((schedule) => (
            [schedule.id, schedule.route, schedule.departure, schedule.operatingDays]
                .some((value) => String(value).toLowerCase().includes(query))
        ))
    }, [schedules, search])

    async function handleAddSchedule(event) {
        event.preventDefault()
        setIsSubmitting(true)
        setAddError('')
        setAddSuccess('')

        const form = event.currentTarget
        const formData = new FormData(form)
        const schedule = {
            Bus_Route: String(formData.get('busRoute')).trim(),
            Depature_Time: String(formData.get('departureTime')).trim(),
            Operating_Days: String(formData.get('operatingDays')).trim(),
        }

        try {
            await postSchedule(schedule)
            form.reset()
            setIsAddFormOpen(false)
            setAddSuccess('Bus schedule added successfully.')
            setRefreshKey((key) => key + 1)
        } catch (submitError) {
            setAddError(submitError.message || 'Unable to add schedule.')
        } finally {
            setIsSubmitting(false)
        }
    }

    async function handleDeleteSchedule(schedule) {
        if (!window.confirm(`Delete the schedule for "${schedule.route}" at ${schedule.departure}?`)) {
            return
        }

        setBusyScheduleId(schedule.id)
        setScheduleActionError('')
        setScheduleActionSuccess('')

        try {
            await deleteSchedule(schedule.id)
            setScheduleActionSuccess('Bus schedule deleted successfully.')
            setRefreshKey((key) => key + 1)
        } catch (deleteError) {
            setScheduleActionError(deleteError.message || 'Unable to delete schedule.')
        } finally {
            setBusyScheduleId(null)
        }
    }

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

            <main className="admin-schedules-page">
                <div className="admin-schedules-heading">
                    <div>
                        <h1>Manage Schedules</h1>
                        <p>Bus departure times and operating days from the schedule service.</p>
                    </div>
                    <div className="admin-schedules-controls">
                        <label className="admin-schedules-search">
                            <span>Search schedules</span>
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Route, time, or day..."
                            />
                        </label>
                        <button
                            className="admin-schedules-add-button"
                            type="button"
                            aria-expanded={isAddFormOpen}
                            aria-controls="add-schedule-form"
                            onClick={() => {
                                setIsAddFormOpen((isOpen) => !isOpen)
                                setAddError('')
                                setAddSuccess('')
                            }}
                        >
                            {isAddFormOpen ? 'Cancel' : 'Add Bus Schedule'}
                        </button>
                    </div>
                </div>

                {addSuccess && <p className="admin-schedules-success" role="status">{addSuccess}</p>}
                {scheduleActionSuccess && <p className="admin-schedules-success" role="status">{scheduleActionSuccess}</p>}
                {scheduleActionError && <p className="admin-schedules-form-error" role="alert">{scheduleActionError}</p>}

                {isAddFormOpen && (
                    <section className="admin-schedules-add-card" aria-labelledby="add-schedule-title">
                        <h2 id="add-schedule-title">Add a bus schedule</h2>
                        <form id="add-schedule-form" onSubmit={handleAddSchedule}>
                            <label>
                                Bus route
                                <input name="busRoute" required maxLength="120" placeholder="Route A1 Kumbakonam" />
                            </label>
                            <label>
                                Departure time
                                <input name="departureTime" required maxLength="40" placeholder="7:00 AM" />
                            </label>
                            <label>
                                Operating days
                                <input name="operatingDays" required maxLength="80" placeholder="Mon-Fri" />
                            </label>
                            {addError && <p className="admin-schedules-form-error" role="alert">{addError}</p>}
                            <div className="admin-schedules-form-actions">
                                <button className="admin-schedules-add-button" type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? 'Adding...' : 'Add Schedule'}
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                <section className="admin-schedules-table-card" aria-label="Bus schedules">
                    <div className="admin-schedules-summary" aria-live="polite">
                        {loading ? 'Loading schedules...' : `${filteredSchedules.length} of ${schedules.length} schedules`}
                    </div>
                    <div className="admin-schedules-table-scroll">
                        <table className="admin-schedules-table">
                            <thead>
                                <tr>
                                    <th scope="col">Schedule ID</th>
                                    <th scope="col">Bus Route</th>
                                    <th scope="col">Departure Time</th>
                                    <th scope="col">Operating Days</th>
                                    <th scope="col">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading && (
                                    <tr><td className="admin-schedules-message" colSpan="5">Fetching schedules from the server...</td></tr>
                                )}
                                {!loading && error && (
                                    <tr><td className="admin-schedules-message admin-schedules-error" colSpan="5" role="alert">{error}</td></tr>
                                )}
                                {!loading && !error && filteredSchedules.map((schedule) => (
                                    <tr key={schedule.id}>
                                        <td>{schedule.id}</td>
                                        <td className="admin-schedule-route">{schedule.route}</td>
                                        <td>{schedule.departure}</td>
                                        <td>{schedule.operatingDays}</td>
                                        <td>
                                            <button
                                                className="admin-schedule-delete-button"
                                                type="button"
                                                aria-label={`Delete ${schedule.route} at ${schedule.departure}`}
                                                title="Delete schedule"
                                                disabled={busyScheduleId !== null}
                                                onClick={() => handleDeleteSchedule(schedule)}
                                            >
                                                <Trash2 size={16} aria-hidden="true" />
                                            </button>
                                            {busyScheduleId === schedule.id && <span className="admin-schedule-deleting">Deleting...</span>}
                                        </td>
                                    </tr>
                                ))}
                                {!loading && !error && filteredSchedules.length === 0 && (
                                    <tr>
                                        <td className="admin-schedules-message" colSpan="5">
                                            {schedules.length ? 'No schedules match your search.' : 'No schedules were returned by the server.'}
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

export default ManageSchedules

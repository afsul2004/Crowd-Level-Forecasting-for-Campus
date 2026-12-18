import { useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from '../components/Sidebar'
import { apiUrl } from '../api'
import './Manage Bus Routes.css'

function getApiErrorMessage(detail) {
    if (typeof detail === 'string') return detail
    if (!Array.isArray(detail)) return ''

    return detail.map((error) => {
        const location = Array.isArray(error.loc) ? error.loc.join('.') : ''
        return [location, error.msg].filter(Boolean).join(': ')
    }).join('\n')
}

async function sendBusData(path, method, bus, failureMessage) {
    const response = await fetch(apiUrl(path), {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bus),
    })
    const body = await response.text()
    let data = {}

    try {
        data = body ? JSON.parse(body) : {}
    } catch {
        data = { detail: body }
    }

    if (!response.ok) {
        throw new Error(getApiErrorMessage(data.detail) || `${failureMessage} (HTTP ${response.status}).`)
    }

    return data
}

function ManageBusRoutes() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [currentDate] = useState(() => new Date())
    const [routes, setRoutes] = useState([])
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)
    const [isAddFormOpen, setIsAddFormOpen] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [addError, setAddError] = useState('')
    const [addSuccess, setAddSuccess] = useState('')
    const addFormRef = useRef(null)
    const [editingRoute, setEditingRoute] = useState(null)
    const [isUpdatingRoute, setIsUpdatingRoute] = useState(false)
    const [routeActionError, setRouteActionError] = useState('')
    const [routeActionSuccess, setRouteActionSuccess] = useState('')
    const [busyRouteName, setBusyRouteName] = useState('')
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

        async function loadRoutes() {
            setLoading(true)
            setError('')

            try {
                const response = await fetch(apiUrl('/api/Busroot'), { signal: controller.signal })
                const body = await response.text()
                let data

                try {
                    data = body ? JSON.parse(body) : []
                } catch {
                    throw new Error(body || `Unable to load routes (HTTP ${response.status}).`)
                }

                if (!response.ok) {
                    throw new Error(getApiErrorMessage(data.detail) || `Unable to load routes (HTTP ${response.status}).`)
                }

                if (!Array.isArray(data) || data.some((route) => !Array.isArray(route) || route.length < 7)) {
                    throw new Error('The routes API returned data in an unexpected format.')
                }

                setRoutes(data.map(([id, name, origin, destination, stops, capacity, status]) => ({
                    id,
                    name,
                    origin,
                    destination,
                    stops,
                    capacity,
                    status,
                })))
            } catch (loadError) {
                if (loadError.name !== 'AbortError') {
                    setError(loadError.message || 'Unable to load bus routes.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false)
                }
            }
        }

        loadRoutes()
        return () => controller.abort()
    }, [refreshKey])

    const filteredRoutes = useMemo(() => {
        const query = search.trim().toLowerCase()
        if (!query) return routes

        return routes.filter((route) => (
            [route.id, route.name, route.origin, route.destination, route.stops, route.status]
                .some((value) => String(value).toLowerCase().includes(query))
        ))
    }, [routes, search])

    async function handleAddBus(event) {
        event.preventDefault()
        setIsSubmitting(true)
        setAddError('')
        setAddSuccess('')

        const formData = new FormData(event.currentTarget)
        const bus = {
            Route_name: String(formData.get('routeName')).trim(),
            Orgin: String(formData.get('origin')).trim(),
            Destination: String(formData.get('destination')).trim(),
            StoppingPoint: String(formData.get('stoppingPoint')).trim(),
            Capacity: Number(formData.get('capacity')),
            Status: String(formData.get('status')),
        }

        try {
            const response = await fetch(apiUrl('/api/addbus'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bus),
            })
            const body = await response.text()
            let data = {}

            try {
                data = body ? JSON.parse(body) : {}
            } catch {
                data = { detail: body }
            }

            if (!response.ok) {
                throw new Error(getApiErrorMessage(data.detail) || `Unable to add bus route (HTTP ${response.status}).`)
            }

            addFormRef.current?.reset()
            setIsAddFormOpen(false)
            setAddSuccess('Bus route added successfully.')
            setRefreshKey((key) => key + 1)
        } catch (submitError) {
            setAddError(submitError.message || 'Unable to add bus route.')
        } finally {
            setIsSubmitting(false)
        }
    }

    async function handleUpdateBus(event) {
        event.preventDefault()
        if (!editingRoute) return

        setIsUpdatingRoute(true)
        setRouteActionError('')
        setRouteActionSuccess('')
        const formData = new FormData(event.currentTarget)
        const bus = {
            id: editingRoute.id,
            Route_name: String(formData.get('routeName')).trim(),
            Orgin: String(formData.get('origin')).trim(),
            Destination: String(formData.get('destination')).trim(),
            StoppingPoint: String(formData.get('stoppingPoint')).trim(),
            Capacity: Number(formData.get('capacity')),
            Status: String(formData.get('status')),
        }

        try {
            await sendBusData('/api/updatebusroot', 'PUT', bus, 'Unable to update bus route')
            setEditingRoute(null)
            setRouteActionSuccess('Bus route updated successfully.')
            setRefreshKey((key) => key + 1)
        } catch (updateError) {
            setRouteActionError(updateError.message || 'Unable to update bus route.')
        } finally {
            setIsUpdatingRoute(false)
        }
    }

    async function handleDeleteBus(route) {
        const confirmed = window.confirm(`Delete "${route.name}"? This action cannot be undone.`)
        if (!confirmed) return

        setBusyRouteName(route.name)
        setRouteActionError('')
        setRouteActionSuccess('')
        const bus = { id: route.id }

        try {
            await sendBusData('/api/deletebus', 'DELETE', bus, 'Unable to delete bus route')
            setRouteActionSuccess(`"${route.name}" was deleted.`)
            setRefreshKey((key) => key + 1)
        } catch (deleteError) {
            setRouteActionError(deleteError.message || 'Unable to delete bus route.')
        } finally {
            setBusyRouteName('')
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

            <main className="admin-routes-page">
                <div className="admin-routes-heading">
                    <div>
                        <h1>Manage Bus Routes</h1>
                        <p>Bus routes and schedules currently registered in the system.</p>
                    </div>
                    <div className="admin-routes-controls">
                        <label className="admin-routes-search">
                            <span>Search routes</span>
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Route, destination, stop..."
                            />
                        </label>
                        <button
                            className="admin-add-bus-button"
                            type="button"
                            aria-expanded={isAddFormOpen}
                            aria-controls="add-bus-form"
                            onClick={() => {
                                setIsAddFormOpen((isOpen) => !isOpen)
                                setAddError('')
                                setAddSuccess('')
                            }}
                        >
                            {isAddFormOpen ? 'Cancel' : 'Add New Bus'}
                        </button>
                    </div>
                </div>

                {addSuccess && <p className="admin-add-bus-success" role="status">{addSuccess}</p>}
                {routeActionSuccess && <p className="admin-add-bus-success" role="status">{routeActionSuccess}</p>}
                {routeActionError && <p className="admin-add-bus-error" role="alert">{routeActionError}</p>}

                {isAddFormOpen && (
                    <section className="admin-add-bus-card" aria-labelledby="add-bus-title">
                        <h2 id="add-bus-title">Add a bus route</h2>
                        <form id="add-bus-form" ref={addFormRef} onSubmit={handleAddBus}>
                            <label>
                                Bus route
                                <input name="routeName" required maxLength="120" />
                            </label>
                            <label>
                                Origin
                                <input name="origin" required maxLength="120" />
                            </label>
                            <label>
                                Destination
                                <input name="destination" required maxLength="120" />
                            </label>
                            <label className="admin-add-bus-stops">
                                Stopping point(s)
                                <textarea name="stoppingPoint" required rows="2" maxLength="500" />
                            </label>
                            <label>
                                Capacity
                                <input name="capacity" type="number" min="1" step="1" required />
                            </label>
                            <label>
                                Status
                                <select name="status" defaultValue="Active" required>
                                    <option value="Active">Active</option>
                                    <option value="Maintenance">Maintenance</option>
                                </select>
                            </label>
                            {addError && <p className="admin-add-bus-error" role="alert">{addError}</p>}
                            <div className="admin-add-bus-actions">
                                <button className="admin-add-bus-button" type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? 'Adding...' : 'Add Bus'}
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                {editingRoute && (
                    <section className="admin-add-bus-card" aria-labelledby="edit-bus-title">
                        <h2 id="edit-bus-title">Update {editingRoute.name}</h2>
                        <p className="admin-edit-bus-note">
                            The route ID keeps this record selected while you update its details.
                        </p>
                        <form onSubmit={handleUpdateBus}>
                            <label>
                                Bus route
                                <input name="routeName" defaultValue={editingRoute.name} required maxLength="120" />
                            </label>
                            <label>
                                Origin
                                <input name="origin" defaultValue={editingRoute.origin} required maxLength="120" />
                            </label>
                            <label>
                                Destination
                                <input name="destination" defaultValue={editingRoute.destination} required maxLength="120" />
                            </label>
                            <label className="admin-add-bus-stops">
                                Stopping point(s)
                                <textarea name="stoppingPoint" defaultValue={editingRoute.stops} required rows="2" maxLength="500" />
                            </label>
                            <label>
                                Capacity
                                <input name="capacity" type="number" min="1" step="1" defaultValue={editingRoute.capacity} required />
                            </label>
                            <label>
                                Status
                                <select name="status" defaultValue={editingRoute.status} required>
                                    <option value="Active">Active</option>
                                    <option value="Maintenance">Maintenance</option>
                                </select>
                            </label>
                            <div className="admin-add-bus-actions">
                                <button
                                    className="admin-route-action-button"
                                    type="button"
                                    onClick={() => { setEditingRoute(null); setRouteActionError('') }}
                                >
                                    Cancel
                                </button>
                                <button className="admin-add-bus-button" type="submit" disabled={isUpdatingRoute}>
                                    {isUpdatingRoute ? 'Updating...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                <section className="admin-routes-table-card" aria-label="Bus routes">
                    <div className="admin-routes-table-summary">
                        {loading ? 'Loading routes...' : `${filteredRoutes.length} of ${routes.length} routes`}
                    </div>
                    <div className="admin-routes-table-scroll">
                        <table className="admin-routes-table">
                            <thead>
                                <tr>
                                    <th scope="col">Route ID</th>
                                    <th scope="col">Route</th>
                                    <th scope="col">Origin</th>
                                    <th scope="col">Destination</th>
                                    <th scope="col">Stops</th>
                                    <th scope="col">Capacity</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading && (
                                    <tr><td className="admin-routes-message" colSpan="8">Fetching routes from the server...</td></tr>
                                )}
                                {!loading && error && (
                                    <tr><td className="admin-routes-message admin-routes-error" colSpan="8" role="alert">{error}</td></tr>
                                )}
                                {!loading && !error && filteredRoutes.map((route) => (
                                    <tr key={route.id}>
                                        <td>{route.id}</td>
                                        <td className="admin-route-name">{route.name}</td>
                                        <td>{route.origin}</td>
                                        <td>{route.destination}</td>
                                        <td>{route.stops}</td>
                                        <td>{route.capacity} seats</td>
                                        <td>
                                            <span
                                                className={`admin-route-status ${String(route.status).trim().toLowerCase() === 'active'
                                                    ? 'is-active'
                                                    : String(route.status).trim().toLowerCase() === 'maintenance'
                                                        ? 'is-maintenance'
                                                        : ''}`}
                                            >
                                                {route.status}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="admin-route-actions">
                                                <button
                                                    className="admin-route-action-button"
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingRoute(route)
                                                        setRouteActionError('')
                                                        setRouteActionSuccess('')
                                                    }}
                                                    disabled={Boolean(busyRouteName) || isUpdatingRoute}
                                                    aria-label={`Update ${route.name}`}
                                                >
                                                    Update
                                                </button>
                                                <button
                                                    className="admin-route-action-button admin-route-delete-button"
                                                    type="button"
                                                    onClick={() => handleDeleteBus(route)}
                                                    disabled={Boolean(busyRouteName) || isUpdatingRoute}
                                                    aria-label={`Delete ${route.name}`}
                                                >
                                                    {busyRouteName === route.name ? 'Deleting...' : 'Delete'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {!loading && !error && filteredRoutes.length === 0 && (
                                    <tr>
                                        <td className="admin-routes-message" colSpan="8">
                                            {routes.length ? 'No routes match your search.' : 'No routes were returned by the server.'}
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

export default ManageBusRoutes

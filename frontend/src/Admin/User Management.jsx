import { useEffect, useMemo, useState } from 'react'
import { Search, Users } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import { apiUrl } from '../api'
import './User Management.css'

function getApiErrorMessage(detail) {
    if (typeof detail === 'string') return detail
    if (!Array.isArray(detail)) return ''

    return detail.map((error) => {
        const location = Array.isArray(error.loc) ? error.loc.join('.') : ''
        return [location, error.msg].filter(Boolean).join(': ')
    }).join('\n')
}

async function readApiResponse(response, failureMessage) {
    const body = await response.text()
    let data = {}

    try {
        data = body ? JSON.parse(body) : {}
    } catch {
        throw new Error(body || `${failureMessage} (HTTP ${response.status}).`)
    }

    if (!response.ok) {
        throw new Error(getApiErrorMessage(data && data.detail) || `${failureMessage} (HTTP ${response.status}).`)
    }

    return data
}

function getUsersFromRows(data) {
    if (!Array.isArray(data) || data.some((row) => !Array.isArray(row) || row.length < 3)) {
        throw new Error('The user API returned data in an unexpected format.')
    }

    const usersByEmail = new Map()
    data.forEach((row) => {
        const [, name, email, role, routeName, origin, destination, stops, capacity, status] = row
        const normalizedEmail = String(email || '').trim().toLowerCase()
        const normalizedRole = String(role || '').trim().toLowerCase()

        // Filter: ONLY show student accounts (role: student); strictly exclude admin
        if (normalizedRole === 'admin' || normalizedRole.includes('admin') || normalizedEmail.includes('admin')) {
            return
        }

        if (!normalizedEmail) {
            return
        }

        let user = usersByEmail.get(normalizedEmail)
        if (!user) {
            user = {
                name: String(name || 'Student User').trim(),
                email: String(email).trim(),
                role: 'Student',
                routes: [],
            }
            usersByEmail.set(normalizedEmail, user)
        }

        const normalizedRoute = String(routeName || '').trim()
        if (!normalizedRoute) return

        let route = user.routes.find((item) => item.name === normalizedRoute)
        if (!route) {
            route = {
                name: normalizedRoute,
                origin,
                destination,
                stops,
                capacity,
                status,
                busCount: 0,
            }
            user.routes.push(route)
        }

        route.busCount += 1
    })

    return Array.from(usersByEmail.values()).map((user) => ({
        ...user,
        totalBuses: user.routes.reduce((total, route) => total + route.busCount, 0),
    }))
}

function UserManagement() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [currentDate, setCurrentDate] = useState(() => new Date())
    const [users, setUsers] = useState([])
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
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

        async function loadUsers() {
            setLoading(true)
            setError('')

            try {
                const response = await fetch(apiUrl('/api/checkuser'), { signal: controller.signal })
                const data = await readApiResponse(response, 'Unable to load users')
                setUsers(getUsersFromRows(data))
            } catch (loadError) {
                if (loadError.name !== 'AbortError') {
                    setError(loadError.message || 'Unable to load student users.')
                }
            } finally {
                if (!controller.signal.aborted) setLoading(false)
            }
        }

        loadUsers()
        return () => controller.abort()
    }, [])

    const filteredUsers = useMemo(() => {
        const query = search.trim().toLowerCase()
        return users.filter((user) => {
            // Strictly exclude admin
            if (String(user.role).trim().toLowerCase() === 'admin') return false

            const matchesSearch = [
                user.name,
                user.email,
                user.role,
                ...user.routes.map((route) => route.name),
            ].some((value) => String(value).toLowerCase().includes(query))

            return matchesSearch
        })
    }, [users, search])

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

            <main className="admin-users-page">
                <div className="admin-users-heading">
                    <div>
                        <h1>User Management</h1>
                        <p>Student accounts and assigned campus routes currently returned by the system.</p>
                    </div>
                    <div className="admin-users-heading-actions">
                        <div className="admin-users-total" aria-label={`${users.length} students`}>
                            <Users size={20} aria-hidden="true" />
                            <span>{users.length} Students</span>
                        </div>
                    </div>
                </div>

                <section className="admin-users-card" aria-label="Student Users">
                    <div className="admin-users-controls">
                        <label className="admin-users-search">
                            <Search size={18} aria-hidden="true" />
                            <span className="visually-hidden">Search students</span>
                            <input
                                type="search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search by student name, email, or route..."
                            />
                        </label>
                        <span className="admin-users-count">
                            {loading ? 'Loading students...' : `${filteredUsers.length} of ${users.length} students`}
                        </span>
                    </div>

                    {error && <p className="admin-users-error" role="alert">{error}</p>}

                    <div className="admin-users-table-scroll">
                        <table className="admin-users-table">
                            <thead>
                                <tr>
                                    <th scope="col">Student Name</th>
                                    <th scope="col">Email</th>
                                    <th scope="col">Role</th>
                                    <th scope="col">Allocated Route</th>
                                    <th scope="col">Total Buses</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td className="admin-users-message" colSpan="5">Loading student records...</td></tr>
                                ) : error ? (
                                    <tr><td className="admin-users-message" colSpan="5">Student records could not be loaded.</td></tr>
                                ) : filteredUsers.length ? filteredUsers.map((user) => (
                                    <tr key={user.email}>
                                        <td className="admin-users-name">{user.name}</td>
                                        <td>{user.email}</td>
                                        <td><span className="admin-users-role student">{user.role}</span></td>
                                        <td>
                                            <div className="admin-users-routes">
                                                {user.routes.length ? user.routes.map((route) => (
                                                    <span key={route.name}>{route.name}</span>
                                                )) : <span>No route assigned</span>}
                                            </div>
                                        </td>
                                        <td className="admin-users-bus-count">{user.totalBuses}</td>
                                    </tr>
                                )) : (
                                    <tr><td className="admin-users-message" colSpan="5">
                                        {users.length ? 'No students match your search.' : 'No student records were returned by the server.'}
                                    </td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    )
}

export default UserManagement

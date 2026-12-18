import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, ShieldCheck, User, Check, CheckCircle2, AlertCircle } from 'lucide-react'
import Sidebar from './components/Sidebar'
import { apiUrl } from './api'
import './Myprofile.css'

function Myporfile() {
    const [isNavOpen, setIsNavOpen] = useState(false)
    const [currentDate, setCurrentDate] = useState(() => new Date())
    const navigate = useNavigate()

    const [userEmail] = useState(() => sessionStorage.getItem('campusUserEmail') || '')
    const [userName, setUserName] = useState(() => sessionStorage.getItem('campusUserName') || '')
    const [fullName, setFullName] = useState(() => sessionStorage.getItem('campusUserName') || '')
    const [userRole, setUserRole] = useState(() => sessionStorage.getItem('campusUserRole') || '')
    const [userId, setUserId] = useState('1')
    const [isLoading, setIsLoading] = useState(true)
    const [roleError, setRoleError] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [saveSuccess, setSaveSuccess] = useState('')
    const [saveError, setSaveError] = useState('')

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
        const timeout = window.setTimeout(
            () => setCurrentDate(new Date()),
            nextDay.getTime() - now.getTime(),
        )

        return () => window.clearTimeout(timeout)
    }, [currentDate])

    useEffect(() => {
        const controller = new AbortController()

        async function loadProfile() {
            setIsLoading(true)
            setRoleError('')

            try {
                if (!userEmail) {
                    setIsLoading(false)
                    return
                }

                const response = await fetch(apiUrl('/api/checkuser'), { signal: controller.signal })
                const body = await response.text()
                let data

                try {
                    data = body ? JSON.parse(body) : []
                } catch {
                    throw new Error(body || `Unable to load profile (HTTP ${response.status}).`)
                }

                if (!response.ok) {
                    throw new Error(
                        (data && typeof data.detail === 'string' && data.detail)
                        || `Unable to load profile (HTTP ${response.status}).`,
                    )
                }

                if (Array.isArray(data)) {
                    const account = data.find((row) => (
                        Array.isArray(row) && String(row[2]).trim().toLowerCase() === userEmail.trim().toLowerCase()
                    ))

                    if (account) {
                        const fetchedId = account[0] ? String(account[0]) : '1'
                        const fetchedName = account[1] ? String(account[1]).trim() : ''
                        const fetchedRole = account[3] ? String(account[3]).trim() : ''

                        setUserId(fetchedId)
                        if (fetchedName) {
                            setUserName(fetchedName)
                            setFullName(fetchedName)
                            sessionStorage.setItem('campusUserName', fetchedName)
                        }
                        if (fetchedRole) {
                            setUserRole(fetchedRole)
                            sessionStorage.setItem('campusUserRole', fetchedRole)
                        }
                    }
                }
            } catch (loadError) {
                if (loadError.name !== 'AbortError') {
                    setRoleError(loadError.message || 'Unable to load profile details.')
                }
            } finally {
                if (!controller.signal.aborted) setIsLoading(false)
            }
        }

        loadProfile()
        return () => controller.abort()
    }, [userEmail])

    async function handleSaveProfile(e) {
        if (e) e.preventDefault()
        const trimmedName = fullName.trim()

        if (!trimmedName) {
            setSaveError('Full Name cannot be empty.')
            return
        }

        if (!userEmail) {
            setSaveError('User session expired. Please sign in again.')
            return
        }

        setIsSaving(true)
        setSaveError('')
        setSaveSuccess('')

        try {
            const response = await fetch(apiUrl('/api/update-profile'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: userEmail,
                    name: trimmedName,
                }),
            })

            const data = await response.json()
            if (!response.ok) {
                throw new Error(data.detail || 'Failed to update profile name.')
            }

            setUserName(trimmedName)
            setFullName(trimmedName)
            sessionStorage.setItem('campusUserName', trimmedName)
            setSaveSuccess('Full Name updated successfully in database!')
        } catch (err) {
            setSaveError(err.message || 'Unable to update profile. Please try again.')
        } finally {
            setIsSaving(false)
        }
    }

    const displayName = userName || (userRole.toLowerCase() === 'admin' ? 'System Administrator' : 'Student')
    const displayEmail = userEmail || (userRole.toLowerCase() === 'admin' ? 'admin@campus.edu' : 'student@campus.edu')
    const displayRole = userRole || (userEmail.includes('admin') ? 'ADMIN' : 'STUDENT')
    const initial = (displayName || 'S').charAt(0).toUpperCase()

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
                    <p className="header-brand">Campus Transit System</p>
                    <time className="current-date" dateTime={dateTime}>{dateLabel}</time>
                </div>
                <button
                    className="account-button"
                    type="button"
                    aria-label={userEmail ? `Signed in as ${displayName}` : 'Sign in'}
                    onClick={() => !userEmail && navigate('/')}
                >
                    <span>{userEmail ? displayName : 'Sign in'}</span>
                    <User size={18} aria-hidden="true" />
                </button>
            </header>

            <Sidebar role="student" isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

            <div className="profile-page-wrapper">
                <main className="my-profile-container">
                    <div className="my-profile-heading">
                        <h1>My Account Profile</h1>
                        <p>Manage your personal details and campus transportation account information.</p>
                    </div>

                    <section className="profile-card" aria-label="Account Profile Card">
                        {/* Top Identity Block */}
                        <div className="profile-card-header">
                            <div className="profile-avatar">
                                <span>{initial}</span>
                            </div>
                            <div className="profile-identity">
                                <h2 className="profile-identity-name">{displayName}</h2>
                                <div className="profile-identity-meta">
                                    <span className="profile-role-badge">
                                        {isLoading ? 'LOADING...' : displayRole.toUpperCase()}
                                    </span>
                                    <span className="profile-id-tag">ID: #{userId}</span>
                                </div>
                            </div>
                        </div>

                        <div className="profile-divider" />

                        {roleError && <p className="profile-error-banner" role="alert">{roleError}</p>}

                        {/* Profile Form */}
                        <form onSubmit={handleSaveProfile}>
                            <div className="profile-fields-list">
                                <div className="profile-field-group">
                                    <div className="profile-field-header-row">
                                        <label htmlFor="profile-fullname" className="profile-field-label">
                                            <User size={16} strokeWidth={2.2} className="profile-field-icon" aria-hidden="true" />
                                            <span>Full Name</span>
                                        </label>
                                        <span className="profile-editable-tag">Editable</span>
                                    </div>
                                    <input
                                        id="profile-fullname"
                                        type="text"
                                        className="profile-field-input is-editable"
                                        value={fullName}
                                        onChange={(e) => {
                                            setFullName(e.target.value)
                                            setSaveSuccess('')
                                            setSaveError('')
                                        }}
                                        placeholder="Enter your full name"
                                        maxLength={50}
                                        required
                                    />
                                    <p className="profile-field-hint">
                                        You can edit your full name above and click "Save Profile Changes" below to update your university transit records.
                                    </p>
                                </div>

                                <div className="profile-field-group">
                                    <label htmlFor="profile-email-input" className="profile-field-label">
                                        <Mail size={16} strokeWidth={2.2} className="profile-field-icon" aria-hidden="true" />
                                        <span>Campus Email Address (Read-only)</span>
                                    </label>
                                    <input
                                        id="profile-email-input"
                                        type="email"
                                        className="profile-field-input is-readonly"
                                        value={displayEmail}
                                        readOnly
                                    />
                                    <p className="profile-field-hint">
                                        Email address cannot be changed without university registrar authorization.
                                    </p>
                                </div>

                                <div className="profile-field-group">
                                    <label htmlFor="profile-role-input" className="profile-field-label">
                                        <ShieldCheck size={16} strokeWidth={2.2} className="profile-field-icon" aria-hidden="true" />
                                        <span>Assigned Security Role</span>
                                    </label>
                                    <input
                                        id="profile-role-input"
                                        type="text"
                                        className="profile-field-input is-readonly is-role"
                                        value={isLoading ? 'LOADING...' : displayRole.toUpperCase()}
                                        readOnly
                                    />
                                </div>

                                {saveSuccess && (
                                    <div className="profile-feedback-banner success" role="status">
                                        <CheckCircle2 size={16} />
                                        <span>{saveSuccess}</span>
                                    </div>
                                )}

                                {saveError && (
                                    <div className="profile-feedback-banner error" role="alert">
                                        <AlertCircle size={16} />
                                        <span>{saveError}</span>
                                    </div>
                                )}

                                <div className="profile-actions-row">
                                    <button
                                        type="submit"
                                        className="btn-save-profile"
                                        disabled={isSaving || !fullName.trim()}
                                    >
                                        <Check size={16} strokeWidth={2.4} />
                                        <span>{isSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                                    </button>
                                    {fullName.trim() !== userName && (
                                        <span className="unsaved-indicator">• Unsaved changes</span>
                                    )}
                                </div>
                            </div>
                        </form>
                    </section>
                </main>
            </div>
        </>
    )
}

export default Myporfile

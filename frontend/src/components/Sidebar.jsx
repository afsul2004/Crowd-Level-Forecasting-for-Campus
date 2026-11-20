import { useLocation, useNavigate } from 'react-router-dom'
import {
  ShieldAlert,
  BusFront,
  LayoutGrid,
  Bus,
  Calendar,
  Users,
  TrendingUp,
  FileText,
  UserCog,
  LayoutDashboard,
  Sparkles,
  Clock,
  User,
  ChevronRight,
  ArrowLeft,
  LogOut,
  Radio,
} from 'lucide-react'
import './Sidebar.css'

const ADMIN_NAV_ITEMS = [
  { path: '/Overview', label: 'Overview', icon: LayoutGrid },
  { path: '/AdminLiveTracking', label: 'Live GPS & AI Fleet', icon: Radio },
  { path: '/ManageBusRoutes', label: 'Manage Bus Routes', icon: Bus },
  { path: '/ManageSchedules', label: 'Manage Schedules', icon: Calendar },
  { path: '/PassengerRecords', label: 'Passenger Records', icon: Users },
  { path: '/CrowdAnalytics', label: 'Crowd Analytics', icon: TrendingUp },
  { path: '/PredictionReports', label: 'Prediction Reports', icon: FileText },
  { path: '/UserManagement', label: 'User Management', icon: UserCog },
]

const STUDENT_NAV_ITEMS = [
  { path: '/Std_dabr', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/LiveTracking', label: 'Live Bus & AI Tracking', icon: Radio },
  { path: '/Busroutes', label: 'Bus Routes', icon: Bus },
  { path: '/Crowdprediction', label: 'Crowd Prediction', icon: Sparkles },
  { path: '/Predictionhistory', label: 'Prediction History', icon: Clock },
  { path: '/MyProfile', label: 'My Profile', icon: User },
]

export default function Sidebar({ role = 'student', isOpen = false, onClose }) {
  const navigate = useNavigate()
  const location = useLocation()

  const userName = sessionStorage.getItem('campusUserName') || (role === 'admin' ? 'System Administrator' : 'Student')
  const userEmail = sessionStorage.getItem('campusUserEmail') || (role === 'admin' ? 'admin@campus.edu' : '')
  const userRole = sessionStorage.getItem('campusUserRole') || role

  const navItems = role === 'admin' ? ADMIN_NAV_ITEMS : STUDENT_NAV_ITEMS

  function handleNavigate(path) {
    if (onClose) onClose()
    navigate(path)
  }

  function handleSignOut() {
    sessionStorage.removeItem('campusUserEmail')
    sessionStorage.removeItem('campusUserName')
    sessionStorage.removeItem('campusUserRole')
    if (onClose) onClose()
    navigate('/')
  }

  const isCurrentActive = (path) => {
    if (path === '/Overview' && location.pathname === '/admin-dashboard') return true
    if (path === '/Std_dabr' && location.pathname === '/user-dashboard') return true
    if (path === '/AdminLiveTracking' && location.pathname.toLowerCase().includes('admin-live-tracking')) return true
    if (path === '/LiveTracking' && location.pathname.toLowerCase() === '/live-tracking') return true
    return location.pathname.toLowerCase() === path.toLowerCase()
  }

  return (
    <>
      <button
        className={`sidebar-backdrop ${isOpen ? 'is-open' : ''}`}
        type="button"
        aria-label="Close navigation menu"
        onClick={onClose}
      />
      <aside
        id="dashboard-navigation"
        className={`sidebar-container ${isOpen ? 'is-open' : ''}`}
        aria-label="Campus Transit Navigation"
      >
        {/* Brand Header */}
        <div className="sidebar-brand-wrapper">
          <div className={`sidebar-brand-badge ${role === 'admin' ? 'is-admin' : 'is-student'}`}>
            {role === 'admin' ? (
              <ShieldAlert size={22} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <BusFront size={22} strokeWidth={2.4} aria-hidden="true" />
            )}
          </div>
          <div className="sidebar-brand-copy">
            <h1 className="sidebar-brand-title">Campus Transit</h1>
            <p className={`sidebar-brand-subtitle ${role === 'admin' ? 'is-admin' : 'is-student'}`}>
              {role === 'admin' ? 'ADMIN OPERATIONS' : 'STUDENT PORTAL'}
            </p>
          </div>
        </div>

        {/* User Profile Card */}
        <div className="sidebar-user-block">
          <p className="sidebar-user-name" title={userName}>
            {userName}
          </p>
          <p className="sidebar-user-email" title={userEmail || 'Signed In'}>
            {userEmail || (role === 'admin' ? 'admin@campus.edu' : 'student@campus.edu')}
          </p>
        </div>

        <div className="sidebar-divider" />

        {/* Navigation List */}
        <nav className="sidebar-nav-list" aria-label="Main Navigation">
          {navItems.map((item) => {
            const active = isCurrentActive(item.path)
            const Icon = item.icon
            return (
              <button
                key={item.path}
                type="button"
                className={`sidebar-nav-item ${active ? 'is-active' : ''}`}
                onClick={() => handleNavigate(item.path)}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={20} strokeWidth={active ? 2.2 : 2} className="sidebar-nav-icon" aria-hidden="true" />
                <span className="sidebar-nav-label">{item.label}</span>
                {active && <ChevronRight size={16} strokeWidth={2.4} className="sidebar-nav-chevron" aria-hidden="true" />}
              </button>
            )
          })}
        </nav>

        {/* Bottom Docked Actions */}
        <div className="sidebar-bottom-actions">
          {role === 'admin' ? (
            <button
              type="button"
              className="sidebar-action-btn switch-view-btn"
              onClick={() => handleNavigate('/Std_dabr')}
            >
              <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
              <span>Switch to Student View</span>
            </button>
          ) : (
            userRole === 'admin' && (
              <button
                type="button"
                className="sidebar-action-btn switch-view-btn"
                onClick={() => handleNavigate('/Overview')}
              >
                <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>Switch to Admin Panel</span>
              </button>
            )
          )}

          <button
            type="button"
            className="sidebar-action-btn sign-out-btn"
            onClick={handleSignOut}
          >
            <LogOut size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  )
}

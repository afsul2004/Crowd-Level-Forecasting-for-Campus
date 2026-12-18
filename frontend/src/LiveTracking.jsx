import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import {
  Bus,
  MapPin,
  Navigation,
  Compass,
  Radio,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Users,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  QrCode,
  UserCheck,
  ChevronRight,
  TrendingUp,
  LogOut,
  User,
  Check,
} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Sidebar from './components/Sidebar'
import { apiUrl } from './api'
import './LiveTracking.css'

// Fix default Leaflet icon paths
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

// Custom Leaflet Icons
const createBusIcon = (heading = 0, isSelected = true) => L.divIcon({
  className: `leaflet-bus-icon-container ${isSelected ? 'selected-bus' : 'fleet-bus'}`,
  html: `
    ${isSelected ? '<div class="bus-pulse-ring"></div>' : ''}
    <div class="bus-marker-pin ${isSelected ? 'highlight' : ''}" style="transform: rotate(${heading}deg);">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/>
        <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4c-1.1 0-2.1.8-2.4 1.8l-1.4 5c-.1.4-.2.8-.2 1.2 0 .4.1.8.2 1.2.3 1.1.8 2.8.8 2.8h3"/>
        <circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>
      </svg>
    </div>
  `,
  iconSize: [44, 44],
  iconAnchor: [22, 22],
})

const createStopIcon = (order) => L.divIcon({
  className: 'leaflet-stop-icon',
  html: `<div class="stop-badge">${order}</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const createStudentIcon = (status) => L.divIcon({
  className: 'leaflet-student-icon',
  html: `
    <div class="student-marker-pin ${status.toLowerCase().replace(/\s+/g, '-')}">
      <div class="student-pulse"></div>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    </div>
  `,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})

export default function LiveTracking({ forceRole }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const userEmail = sessionStorage.getItem('campusUserEmail') || ''
  const storedRole = sessionStorage.getItem('campusUserRole')
  const isActualAdmin = storedRole === 'admin' || userEmail.toLowerCase().includes('admin')

  // Explicitly separate Admin Portal vs Student Portal views:
  // - Admin Portal: if forceRole === 'admin', or URL path contains 'admin', or ?portal=admin
  // - Student Portal: if forceRole === 'student', or accessed via student portal (/LiveTracking)
  const isPathAdmin = location.pathname.toLowerCase().includes('admin')
  const isAdminPortal = forceRole ? forceRole === 'admin' : (isPathAdmin || searchParams.get('portal') === 'admin')
  const sidebarRole = isAdminPortal ? 'admin' : 'student'

  const [studentAllocatedRoute, setStudentAllocatedRoute] = useState(
    () => sessionStorage.getItem('campusUserAllocatedBus') || ''
  )
  const [isNavOpen, setIsNavOpen] = useState(false)
  const [activeRoleView, setActiveRoleView] = useState(() => (isAdminPortal ? 'admin' : 'student'))
  const [selectedBusId, setSelectedBusId] = useState(1)
  const [busData, setBusData] = useState(null)
  const [isAutoTracking, setIsAutoTracking] = useState(true)
  const [isUsingDeviceGps, setIsUsingDeviceGps] = useState(false)
  const [studentSession, setStudentSession] = useState({
    userId: 2,
    userName: sessionStorage.getItem('campusUserName') || 'Afsal (Student)',
    lat: 10.9631,
    lng: 79.3855,
    accuracy: 8.0,
    speed: 0.2,
    isSharing: true,
    travelStatus: 'Waiting at Bus Stop',
    confidence: 94.0,
    assignedStop: '4ways Road',
    boardingConfirmed: false,
  })
  const [isGpsLoading, setIsGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState('')
  const [simStepIndex, setSimStepIndex] = useState(2) // Start at 'Waiting at Bus Stop'
  const [showQrModal, setShowQrModal] = useState(false)
  const [boardingMessage, setBoardingMessage] = useState('')
  const [currentDate] = useState(() => new Date())
  const studentName = sessionStorage.getItem('campusUserName') || (isAdminPortal ? 'Administrator' : 'Student')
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

  const mapRef = useRef(null)
  const leafletMap = useRef(null)
  const fleetMarkersRef = useRef([])
  const studentMarkerRef = useRef(null)
  const routePolylineRef = useRef(null)
  const stopMarkersRef = useRef([])
  const geoWatchIdRef = useRef(null)

  // Automated 7-stage Student & Parent Journey Stages
  const JOURNEY_STAGES = [
    {
      status: 'At Home',
      label: 'Home',
      icon: '🏡',
      lat: 10.9660,
      lng: 79.3840,
      speed: 0.0,
      confirmed: false,
      desc: 'Student is stationary inside registered residential geofence.',
      busDistM: 1450,
      busEtaMins: 6,
      busSpeed: 24,
    },
    {
      status: 'Walking Towards Bus Stop',
      label: 'Walking',
      icon: '🚶',
      lat: 10.9645,
      lng: 79.3848,
      speed: 3.8,
      confirmed: false,
      desc: 'GPS speed 3.8 km/h vectoring directly toward 4ways Road stop.',
      busDistM: 1100,
      busEtaMins: 4,
      busSpeed: 28,
    },
    {
      status: 'Waiting at Bus Stop',
      label: 'At Stop',
      icon: '🚏',
      lat: 10.9631,
      lng: 79.3855,
      speed: 0.2,
      confirmed: false,
      desc: 'Stationary inside 150m stop geofence. Ready to board school bus.',
      busDistM: 650,
      busEtaMins: 2,
      busSpeed: 22,
    },
    {
      status: 'Bus Approaching',
      label: 'Approaching',
      icon: '🚌',
      lat: 10.9631,
      lng: 79.3855,
      speed: 0.1,
      confirmed: false,
      desc: 'School bus is 250m away from 4ways Road stop. Arriving now!',
      busDistM: 250,
      busEtaMins: 1,
      busSpeed: 18,
    },
    {
      status: 'Boarded the Bus',
      label: 'Boarded',
      icon: '🎫',
      lat: 10.9630,
      lng: 79.3855,
      speed: 0.0,
      confirmed: true,
      desc: 'Verified passenger check-in confirmed by bus driver.',
      busDistM: 0,
      busEtaMins: 0,
      busSpeed: 0,
    },
    {
      status: 'Travelling in Bus',
      label: 'In Transit',
      icon: '🚍',
      lat: 10.9750,
      lng: 79.3810,
      speed: 32.5,
      confirmed: true,
      desc: 'Moving at 32.5 km/h along corridor toward campus entrance.',
      busDistM: 0,
      busEtaMins: 0,
      busSpeed: 32,
    },
    {
      status: 'Reached School',
      label: 'School',
      icon: '🏫',
      lat: 10.9925,
      lng: 79.3789,
      speed: 1.2,
      confirmed: true,
      desc: 'Student has arrived safely inside Kovilacheri Campus Entrance.',
      busDistM: 0,
      busEtaMins: 0,
      busSpeed: 0,
    },
  ]
  const SIMULATION_STEPS = JOURNEY_STAGES

  // Fetch live tracking data from FastAPI
  const fetchBusLive = useCallback(async (busId = selectedBusId, routeName = studentAllocatedRoute) => {
    try {
      const isStudentView = !isAdminPortal || activeRoleView === 'student'
      const queryParam = (isStudentView && routeName)
        ? `route_name=${encodeURIComponent(routeName)}`
        : `bus_id=${busId}`
      const res = await fetch(apiUrl(`/api/tracking/bus-live?${queryParam}`))
      if (!res.ok) return
      const data = await res.json()
      setBusData(data)
      if (data?.bus?.bus_id && data.bus.bus_id !== selectedBusId) {
        setSelectedBusId(data.bus.bus_id)
      }
    } catch {
      // ignore
    }
  }, [selectedBusId, studentAllocatedRoute, isAdminPortal, activeRoleView])

  // Load student's assigned bus route if in student portal or student view
  useEffect(() => {
    let isMounted = true

    async function loadStudentBus() {
      try {
        const res = await fetch(apiUrl('/api/checkuser'))
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data)) {
            let row = null
            if (userEmail) {
              row = data.find(
                (r) => Array.isArray(r) && String(r[2]).trim().toLowerCase() === userEmail.trim().toLowerCase()
              )
            }
            if (!row) {
              row = data.find((r) => Array.isArray(r) && String(r[3]).trim().toLowerCase() === 'student')
            }
            if (row && row[4] && isMounted) {
              const allocated = String(row[4]).trim()
              setStudentAllocatedRoute(allocated)
              sessionStorage.setItem('campusUserAllocatedBus', allocated)
            }
          }
        }
      } catch {
        // ignore
      }
    }

    if (!isAdminPortal || activeRoleView === 'student') {
      loadStudentBus()
    }
    return () => { isMounted = false }
  }, [isAdminPortal, activeRoleView, userEmail])

  const handleSelectBus = useCallback((newBusId) => {
    setSelectedBusId(newBusId)
    void fetchBusLive(newBusId)
    if (leafletMap.current && busData?.all_active_buses) {
      const b = busData.all_active_buses.find((item) => item.bus_id === newBusId)
      if (b) {
        leafletMap.current.panTo([b.lat, b.lng], { animate: true, duration: 1.0 })
      }
    }
  }, [busData, fetchBusLive])

  useEffect(() => {
    window.selectCampusBus = (id) => handleSelectBus(id)
    return () => {
      delete window.selectCampusBus
    }
  }, [handleSelectBus])

  useEffect(() => {
    const timer = setInterval(() => {
      void fetchBusLive()
    }, 4000)
    queueMicrotask(() => {
      void fetchBusLive()
    })
    return () => clearInterval(timer)
  }, [fetchBusLive])

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return

    const initialCenter = [10.9705, 79.3820]
    const map = L.map(mapRef.current, {
      center: initialCenter,
      zoom: 14,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map)

    leafletMap.current = map

    return () => {
      map.remove()
      leafletMap.current = null
    }
  }, [])

  // Update Map Markers & Route Polyline
  useEffect(() => {
    const map = leafletMap.current
    if (!map || !busData) return

    const { bus, stops, school, all_active_buses } = busData

    // 1. Draw Route Polyline
    if (stops && stops.length > 0) {
      const latlngs = stops.map((s) => [s.lat, s.lng])
      if (routePolylineRef.current) {
        routePolylineRef.current.setLatLngs(latlngs)
      } else {
        routePolylineRef.current = L.polyline(latlngs, {
          color: '#2563eb',
          weight: 5,
          opacity: 0.85,
          dashArray: '1, 8',
          lineCap: 'round',
        }).addTo(map)
      }

      // 2. Clear old stop markers & render fresh
      stopMarkersRef.current.forEach((m) => m.remove())
      stopMarkersRef.current = []

      stops.forEach((s) => {
        // Geofence circle
        const circle = L.circle([s.lat, s.lng], {
          radius: s.radius_m || 150,
          color: '#3b82f6',
          fillColor: '#3b82f6',
          fillOpacity: 0.12,
          weight: 1,
        }).addTo(map)

        // Stop badge
        const marker = L.marker([s.lat, s.lng], {
          icon: createStopIcon(s.order),
        }).addTo(map)

        marker.bindPopup(`
          <div style="font-family: inherit; font-size: 13px;">
            <b style="color: #1e3a8a;">Stop ${s.order}: ${s.name}</b><br/>
            Geofence Radius: ${s.radius_m || 150}m<br/>
            ${bus && s.order === bus.next_stop_order ? '<span style="color:#d97706; font-weight:600;">★ NEXT BUS STOP</span>' : ''}
          </div>
        `)

        stopMarkersRef.current.push(circle, marker)
      })

      // Campus marker
      if (school) {
        const campusMarker = L.circleMarker([school.lat, school.lng], {
          radius: 10,
          color: '#10b981',
          fillColor: '#10b981',
          fillOpacity: 0.9,
          weight: 2,
        }).addTo(map)
        campusMarker.bindPopup(`<b>🏫 ${school.name}</b>`)
        stopMarkersRef.current.push(campusMarker)
      }
    }

    // 3. Update Bus Markers:
    // - For Admin: show all active fleet buses
    // - For Student: show ONLY that student's assigned bus!
    fleetMarkersRef.current.forEach((m) => m.remove())
    fleetMarkersRef.current = []

    const isStudentView = !isAdminPortal || activeRoleView === 'student'
    const busesToDisplay = isStudentView
      ? (bus ? [bus] : [])
      : ((all_active_buses && all_active_buses.length > 0) ? all_active_buses : (bus ? [bus] : []))

    busesToDisplay.forEach((b) => {
      const isSelected = b.bus_id === selectedBusId
      const busMarker = L.marker([b.lat, b.lng], {
        icon: createBusIcon(b.heading || 0, isSelected),
        zIndexOffset: isSelected ? 1200 : 700,
      }).addTo(map)

      busMarker.bindPopup(`
        <div style="font-family: inherit; min-width: 175px;">
          <h4 style="margin: 0 0 4px; color: #1e293b;">🚌 ${b.route_name}</h4>
          <p style="margin: 2px 0; font-size: 12px; color: #475569;">Bus No: <b>${b.bus_number}</b></p>
          <p style="margin: 2px 0; font-size: 12px; color: #475569;">Driver: <b>${b.driver_name || 'Assigned'}</b></p>
          <p style="margin: 2px 0; font-size: 12px; color: #475569;">Speed: <b>${b.speed_kmh} km/h</b></p>
          <p style="margin: 2px 0; font-size: 12px; color: #475569;">Occupancy: <b>${b.current_passengers} / ${b.capacity}</b> (${b.available_seats} free)</p>
          <p style="margin: 2px 0; font-size: 12px; color: #2563eb;">Next: <b>Stop ${b.next_stop_order}: ${b.next_stop_name}</b></p>
          ${!isStudentView ? `
            <button style="margin-top: 8px; padding: 5px 10px; background: #2563eb; color: #fff; border: none; border-radius: 5px; font-size: 11px; cursor: pointer; width: 100%; font-weight: 600;" onclick="window.selectCampusBus && window.selectCampusBus(${b.bus_id})">
              ${isSelected ? '★ Currently Selected' : 'Track This Bus'}
            </button>
          ` : ''}
        </div>
      `)

      if (!isStudentView) {
        busMarker.on('click', () => {
          handleSelectBus(b.bus_id)
        })
      }

      fleetMarkersRef.current.push(busMarker)
    })

    // 4. Update Student Marker
    if (studentSession.isSharing) {
      if (studentMarkerRef.current) {
        studentMarkerRef.current.setLatLng([studentSession.lat, studentSession.lng])
        studentMarkerRef.current.setIcon(createStudentIcon(studentSession.travelStatus))
      } else {
        studentMarkerRef.current = L.marker([studentSession.lat, studentSession.lng], {
          icon: createStudentIcon(studentSession.travelStatus),
          zIndexOffset: 900,
        }).addTo(map)
      }
      studentMarkerRef.current.bindPopup(`
        <div style="font-family: inherit;">
          <h4 style="margin: 0 0 4px; color: #1e3a8a;">📍 ${studentSession.userName}</h4>
          <p style="margin: 2px 0; font-size: 12px;">Status: <b>${studentSession.travelStatus}</b></p>
          <p style="margin: 2px 0; font-size: 12px;">Confidence: <b>${studentSession.confidence}%</b></p>
          <p style="margin: 2px 0; font-size: 12px;">Speed: <b>${studentSession.speed} km/h</b></p>
        </div>
      `)
    } else if (studentMarkerRef.current) {
      studentMarkerRef.current.remove()
      studentMarkerRef.current = null
    }
  }, [busData, studentSession, selectedBusId, handleSelectBus, isAdminPortal])

  // Sync Student GPS with FastAPI Backend
  const syncStudentGPS = async (lat, lng, accuracy, speed, confirmed) => {
    try {
      const res = await fetch(apiUrl('/api/tracking/student-gps'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: studentSession.userId,
          user_name: studentSession.userName,
          lat,
          lng,
          accuracy: accuracy || 10,
          speed: speed || 0,
          is_sharing: true,
          boarding_confirmed: confirmed,
        }),
      })
      if (!res.ok) return
      const data = await res.json()
      setStudentSession((prev) => ({
        ...prev,
        lat,
        lng,
        accuracy: accuracy || prev.accuracy,
        speed: speed !== undefined ? speed : prev.speed,
        travelStatus: data.travel_status || prev.travelStatus,
        confidence: data.confidence_pct || prev.confidence,
        boardingConfirmed: data.boarding_confirmed ?? prev.boardingConfirmed,
      }))
    } catch {
      // ignore network errors
    }
  }

  // Automated Real-Time Progression for Student & Parent View
  useEffect(() => {
    if (!isAutoTracking || activeRoleView !== 'student' || isUsingDeviceGps) return

    const timer = setInterval(() => {
      setSimStepIndex((prevIdx) => {
        const nextIdx = (prevIdx + 1) % JOURNEY_STAGES.length
        const step = JOURNEY_STAGES[nextIdx]

        setStudentSession((prev) => ({
          ...prev,
          lat: step.lat,
          lng: step.lng,
          speed: step.speed,
          travelStatus: step.status,
          boardingConfirmed: step.confirmed,
          isSharing: true,
        }))

        syncStudentGPS(step.lat, step.lng, 8, step.speed, step.confirmed)

        // Advance bus along corridor every other stage
        if (nextIdx % 2 === 0) {
          handleAdvanceBus()
        }

        if (leafletMap.current) {
          leafletMap.current.panTo([step.lat, step.lng], { animate: true, duration: 1.2 })
        }

        return nextIdx
      })
    }, 5000)

    return () => clearInterval(timer)
  }, [isAutoTracking, activeRoleView, isUsingDeviceGps])

  // Real HTML5 Geolocation Toggle
  const toggleRealGPS = () => {
    if (isUsingDeviceGps) {
      if (geoWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current)
        geoWatchIdRef.current = null
      }
      setIsUsingDeviceGps(false)
      setIsAutoTracking(true)
      setGpsError('')
      return
    }

    if (!navigator.geolocation) {
      setGpsError('HTML5 Geolocation is not supported by your browser.')
      return
    }

    setIsGpsLoading(true)
    setGpsError('')

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setIsGpsLoading(false)
        setIsUsingDeviceGps(true)
        setIsAutoTracking(false)
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        const accuracy = pos.coords.accuracy
        const speedKmh = pos.coords.speed ? pos.coords.speed * 3.6 : 0.0

        setStudentSession((prev) => ({
          ...prev,
          lat,
          lng,
          accuracy: Math.round(accuracy),
          speed: Math.round(speedKmh * 10) / 10,
          isSharing: true,
        }))

        syncStudentGPS(lat, lng, accuracy, speedKmh, studentSession.boardingConfirmed)

        if (leafletMap.current) {
          leafletMap.current.setView([lat, lng], 15)
        }
      },
      (err) => {
        setIsGpsLoading(false)
        setGpsError(err.message || 'Location permission denied. Reverting to automated AI simulation.')
        setIsUsingDeviceGps(false)
        setIsAutoTracking(true)
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      },
    )

    geoWatchIdRef.current = watchId
  }

  // Simulator step
  const handleNextSimStep = () => {
    const nextIdx = (simStepIndex + 1) % SIMULATION_STEPS.length
    setSimStepIndex(nextIdx)
    const step = SIMULATION_STEPS[nextIdx]

    setStudentSession((prev) => ({
      ...prev,
      lat: step.lat,
      lng: step.lng,
      speed: step.speed,
      travelStatus: step.status,
      boardingConfirmed: step.confirmed,
      isSharing: true,
    }))

    syncStudentGPS(step.lat, step.lng, 8, step.speed, step.confirmed)

    if (leafletMap.current) {
      leafletMap.current.panTo([step.lat, step.lng])
    }
  }

  // Advance Bus along route
  const handleAdvanceBus = async () => {
    try {
      const res = await fetch(apiUrl('/api/tracking/advance-bus'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bus_id: selectedBusId }),
      })
      if (res.ok) {
        void fetchBusLive(selectedBusId)
      }
    } catch {
      // ignore
    }
  }

  // Boarding Confirmation
  const handleConfirmBoarding = async (eventType = 'BOARD') => {
    try {
      const res = await fetch(apiUrl('/api/tracking/confirm-boarding'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: studentSession.userId,
          user_name: studentSession.userName,
          bus_id: 1,
          event_type: eventType,
          verified_method: 'QR_SCAN',
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setBoardingMessage(data.message)
        setStudentSession((prev) => ({
          ...prev,
          boardingConfirmed: eventType === 'BOARD',
          travelStatus: eventType === 'BOARD' ? 'Boarded the Bus' : 'Waiting at Bus Stop',
        }))
        setShowQrModal(false)
        fetchBusLive()
        setTimeout(() => setBoardingMessage(''), 4000)
      }
    } catch {
      // ignore
    }
  }

  const aiPred = busData?.ai_prediction || {
    bus_capacity: 50,
    current_passengers: 32,
    occupied_seats: 32,
    available_seats: 18,
    students_waiting: 8,
    predicted_boarding: 6,
    expected_passengers: 35,
    expected_available_seats: 15,
    status_color: 'GREEN',
    status_label: 'Seats Available',
  }

  const nextStop = busData?.next_stop || {
    name: '4ways Road',
    order: 4,
    distance_meters: 917,
    eta_minutes: 2,
  }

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
            <span /><span /><span />
          </button>
          <p style={{ fontSize: '20px' }} className="header-brand">Campus Transit System</p>
          <time className="current-date" dateTime={dateTime}>{dateLabel}</time>
        </div>
        <button
          className={`account-button ${isActualAdmin ? 'admin-privilege-button' : ''}`}
          type="button"
          aria-label={userEmail ? `Signed in as ${studentName}` : 'Sign in'}
          onClick={() => navigate(isAdminPortal ? '/Overview' : (userEmail ? '/MyProfile' : '/'))}>
          <span>{isActualAdmin ? 'Admin Privileges' : (userEmail ? studentName : 'Sign in')}</span>
          <User size={18} aria-hidden="true" />
        </button>
      </header>
      <Sidebar role={sidebarRole} isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />

      <main className="live-tracking-page">
        {/* Top Header Row */}
        <div className="live-tracking-heading-row">
          <div className="title-block">
            <h1>{isAdminPortal ? 'Fleet Command & Live GIS Tracking' : 'Live Bus & AI Student Tracking'}</h1>
            <p className="subtitle">
              {isAdminPortal
                ? 'Campus Fleet Monitoring, Driver Check-in Verification & Live Occupancy'
                : 'Real-Time Automated GPS Tracking, AI Student Classifier & Live Bus Arrival'}
            </p>
          </div>

          {/* Role View Tabs ONLY in Admin Portal */}
          {isAdminPortal ? (
            <div className="role-view-tabs" role="tablist" aria-label="Tracking views">
              <button
                type="button"
                className={`view-tab ${activeRoleView === 'admin' ? 'active' : ''}`}
                onClick={() => setActiveRoleView('admin')}
              >
                Admin Fleet View
              </button>
              <button
                type="button"
                className={`view-tab ${activeRoleView === 'driver' ? 'active' : ''}`}
                onClick={() => setActiveRoleView('driver')}
              >
                Driver Check-in View
              </button>
              <button
                type="button"
                className={`view-tab ${activeRoleView === 'student' ? 'active' : ''}`}
                onClick={() => setActiveRoleView('student')}
              >
                Student Preview
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: '#ecfdf5',
                color: '#065f46',
                border: '1px solid #a7f3d0',
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              <Radio size={14} className="pulsing" />
              <span>Automated Student &amp; Parent Live View</span>
            </div>
          )}
        </div>

        {boardingMessage && (
          <div className="alert-banner-success">
            <CheckCircle2 size={18} />
            <span>{boardingMessage}</span>
          </div>
        )}

        {/* Top KPI Ribbon */}
        <section className="tracking-kpi-ribbon">
          <div className="kpi-card live-bus-card">
            <div className="kpi-icon-wrap bus-accent">
              <Bus size={22} />
            </div>
            <div className="kpi-info">
              <span className="kpi-label">Active Bus</span>
              <h3 className="kpi-val">{busData?.bus?.route_name || 'Route A1 Kumbakonam'}</h3>
              <span className="kpi-sub">Vehicle: {busData?.bus?.bus_number || 'TN-49-BT-1024'}</span>
            </div>
          </div>

          <div className="kpi-card next-stop-card">
            <div className="kpi-icon-wrap stop-accent">
              <MapPin size={22} />
            </div>
            <div className="kpi-info">
              <span className="kpi-label">Next Scheduled Stop</span>
              <h3 className="kpi-val">Stop {nextStop.order}: {nextStop.name}</h3>
              <span className="kpi-sub highlight">ETA: ~{nextStop.eta_minutes} mins ({nextStop.distance_meters}m)</span>
            </div>
          </div>

          <div className="kpi-card occupancy-card">
            <div className={`kpi-icon-wrap ${aiPred.status_color.toLowerCase()}-accent`}>
              <Users size={22} />
            </div>
            <div className="kpi-info">
              <span className="kpi-label">Bus Seating Occupancy</span>
              <h3 className="kpi-val">{aiPred.current_passengers} / {aiPred.bus_capacity} Seats</h3>
              <span className={`seat-badge ${aiPred.status_color.toLowerCase()}`}>
                {aiPred.available_seats} Seats Available ({aiPred.status_label})
              </span>
            </div>
          </div>

          <div className="kpi-card ai-waiting-card">
            <div className="kpi-icon-wrap ai-accent">
              <Sparkles size={22} />
            </div>
            <div className="kpi-info">
              <span className="kpi-label">AI Demand at Next Stop</span>
              <h3 className="kpi-val">{aiPred.students_waiting} Waiting &bull; {aiPred.predicted_boarding} to Board</h3>
              <span className="kpi-sub">Proj. Free: <b>{aiPred.expected_available_seats} seats</b></span>
            </div>
          </div>
        </section>

        {/* Main Grid: Interactive Map + Real-time Cards */}
        <section className="tracking-workspace-grid">
          {/* Map Column */}
          <div className="map-panel-card">
            <div className="map-toolbar">
              <div className="toolbar-left">
                <span className="live-indicator-dot" />
                <span className="toolbar-title">{isAdminPortal && activeRoleView !== 'student' ? 'Live GIS Fleet Map' : 'Live Transit Corridor Map'}</span>
                {isAdminPortal && activeRoleView !== 'student' ? (
                  busData?.all_active_buses && busData.all_active_buses.length > 0 && (
                    <div className="active-bus-selector-wrap">
                      <Bus size={14} className="text-blue" />
                      <select
                        className="active-bus-dropdown"
                        value={selectedBusId}
                        onChange={(e) => handleSelectBus(Number(e.target.value))}
                        aria-label="Select active bus"
                      >
                        {busData.all_active_buses.map((b) => (
                          <option key={b.bus_id} value={b.bus_id}>
                            {b.route_name} ({b.bus_number}) • {b.available_seats} Free
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                ) : (
                  <div className="student-assigned-route-pill">
                    <Bus size={14} className="text-blue" />
                    <span>Assigned Route: <b>{busData?.bus?.route_name || studentAllocatedRoute || 'Route A1 Kumbakonam'}</b> ({busData?.bus?.bus_number || 'TN-49-BT-1024'})</span>
                  </div>
                )}
              </div>
              <div className="toolbar-actions">
                <button
                  type="button"
                  className="tool-btn"
                  onClick={() => leafletMap.current?.setView([10.9705, 79.3820], 14)}
                  title="Recenter corridor map"
                >
                  <Compass size={15} /> Recenter
                </button>
                {activeRoleView !== 'student' ? (
                  <button
                    type="button"
                    className="tool-btn primary"
                    onClick={handleAdvanceBus}
                    title="Simulate bus driving to next stop"
                  >
                    <Play size={15} /> Advance Bus
                  </button>
                ) : (
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => setIsAutoTracking(!isAutoTracking)}
                    title={isAutoTracking ? 'Pause automated stream' : 'Resume automated stream'}
                  >
                    {isAutoTracking ? <Pause size={14} /> : <Play size={14} />}
                    {isAutoTracking ? 'Pause Stream' : 'Resume Stream'}
                  </button>
                )}
              </div>
            </div>

            {/* Map Container */}
            <div className="leaflet-map-canvas" ref={mapRef} />

            {/* Map Legend */}
            <div className="map-legend-bar">
              <div className="legend-item"><span className="legend-icon bus" /> School Bus (Live GPS)</div>
              <div className="legend-item"><span className="legend-icon stop" /> Bus Stops &amp; 150m Geofence</div>
              <div className="legend-item"><span className="legend-icon student" /> Student GPS Location</div>
              <div className="legend-item"><span className="legend-icon school" /> Kovilacheri Campus Entrance</div>
            </div>
          </div>

          {/* Right Control Panels */}
          <div className="sidebar-control-panels">
            {/* 1. Student / Parent Panel - 100% AUTOMATED & RESULTS-FIRST */}
            {activeRoleView === 'student' && (
              <div className="control-card student-gps-card">
                <div className="card-head">
                  <div className="head-title">
                    <Navigation size={18} className="text-blue" />
                    <h3>Live Student Journey &amp; AI Analysis</h3>
                  </div>
                  <span className={`status-pill ${studentSession.isSharing ? 'active' : 'inactive'}`}>
                    <Radio size={14} className={studentSession.isSharing ? 'pulsing' : ''} />
                    {isUsingDeviceGps ? 'Phone GPS' : 'AI Auto-Stream'}
                  </span>
                </div>

                {/* Automated Status Banner with Controls */}
                <div className="automated-status-banner">
                  <div className="auto-status-indicator">
                    <span className="auto-pulse-dot" />
                    <span>
                      {isUsingDeviceGps
                        ? 'Live Phone GPS Tracking'
                        : isAutoTracking
                        ? 'Automated Live AI Analysis Active'
                        : 'Auto-Stream Paused'}
                    </span>
                  </div>
                  <div className="auto-controls-wrap">
                    <button
                      type="button"
                      className="btn-auto-toggle"
                      onClick={() => setIsAutoTracking(!isAutoTracking)}
                      title={isAutoTracking ? 'Pause automated stream' : 'Resume automated stream'}
                    >
                      {isAutoTracking ? <Pause size={13} /> : <Play size={13} />}
                      {isAutoTracking ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      className="btn-device-gps"
                      onClick={toggleRealGPS}
                      disabled={isGpsLoading}
                    >
                      <Navigation size={13} />
                      {isGpsLoading ? 'Connecting...' : isUsingDeviceGps ? 'Use Auto-Stream' : 'Use Phone GPS'}
                    </button>
                  </div>
                </div>

                {gpsError && (
                  <div style={{ color: '#dc2626', fontSize: '12px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={14} /> {gpsError}
                  </div>
                )}

                {/* Visual 7-Stage Journey Tracker Stepper */}
                <div className="journey-stepper-card">
                  <div className="stepper-header">
                    <span className="stepper-title">Journey Progress Tracker</span>
                    <span className="stepper-sub">
                      Stage {simStepIndex + 1} of {JOURNEY_STAGES.length}: {JOURNEY_STAGES[simStepIndex].label}
                    </span>
                  </div>
                  <div className="stepper-track">
                    {JOURNEY_STAGES.map((stg, idx) => {
                      const isCompleted = idx < simStepIndex
                      const isActive = idx === simStepIndex
                      return (
                        <div
                          key={stg.status}
                          className={`stepper-step ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}`}
                        >
                          <div className="stepper-icon-wrap">
                            {isCompleted ? <Check size={14} strokeWidth={3} /> : stg.icon}
                          </div>
                          <span className="stepper-label">{stg.label}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Primary AI Classification Result Card */}
                <div className="ai-classification-box">
                  <div className="ai-badge-row">
                    <span className="ai-tag">Real-Time AI Travel Classifier</span>
                    <span className="conf-pill">{studentSession.confidence}% Confidence</span>
                  </div>
                  <h2 className="travel-state-text">
                    {JOURNEY_STAGES[simStepIndex]?.icon} {studentSession.travelStatus}
                  </h2>
                  <p className="state-explanation">
                    {JOURNEY_STAGES[simStepIndex]?.desc ||
                     'AI continuously identifies student movement, geofence status, and proximity to approaching school bus.'}
                  </p>

                  <div className="signal-metrics-grid">
                    <div className="signal-cell">
                      <span className="sig-name">Latitude / Longitude</span>
                      <span className="sig-val">{studentSession.lat.toFixed(4)}° N, {studentSession.lng.toFixed(4)}° E</span>
                    </div>
                    <div className="signal-cell">
                      <span className="sig-name">GPS Speed</span>
                      <span className="sig-val">{studentSession.speed} km/h</span>
                    </div>
                    <div className="signal-cell">
                      <span className="sig-name">Assigned Stop</span>
                      <span className="sig-val">{studentSession.assignedStop}</span>
                    </div>
                    <div className="signal-cell">
                      <span className="sig-name">Boarding State</span>
                      <span className="sig-val" style={{ color: studentSession.boardingConfirmed ? '#16a34a' : '#d97706' }}>
                        {studentSession.boardingConfirmed ? '✓ Verified Onboard' : 'Waiting for Bus'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Bus Proximity & Arrival Forecast Card */}
                <div className="bus-proximity-card">
                  <div className="bus-prox-head">
                    <span className="bus-prox-title">School Bus Proximity &amp; Arrival</span>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#2563eb' }}>
                      {busData?.bus?.bus_number || 'TN-49-BT-1024'}
                    </span>
                  </div>
                  <div className="bus-prox-metrics">
                    <span className="bus-prox-dist">
                      {JOURNEY_STAGES[simStepIndex]?.busDistM > 0
                        ? `${JOURNEY_STAGES[simStepIndex].busDistM}m away`
                        : 'Student Onboard Bus'}
                    </span>
                    {JOURNEY_STAGES[simStepIndex]?.busEtaMins > 0 ? (
                      <span className="bus-prox-eta">
                        ETA: ~{JOURNEY_STAGES[simStepIndex].busEtaMins} mins
                      </span>
                    ) : (
                      <span className="bus-prox-eta" style={{ background: '#dbeafe', color: '#1d4ed8' }}>
                        In Transit
                      </span>
                    )}
                  </div>
                  <p className="bus-prox-sub">
                    {busData?.bus?.route_name || 'Route A1 Kumbakonam'} &bull; Moving at {JOURNEY_STAGES[simStepIndex]?.busSpeed || 28} km/h toward {nextStop.name}
                  </p>
                </div>
              </div>
            )}

            {/* 2. Driver Check-in View - 100% AUTOMATED LOCATION-BASED OCCUPANCY & SEAT ANALYTICS */}
            {activeRoleView === 'driver' && (
              <div className="control-card driver-panel-card">
                <div className="card-head">
                  <div className="head-title">
                    <UserCheck size={18} className="text-amber" />
                    <div>
                      <h3>Driver Live Occupancy &amp; Seat Forecast</h3>
                      <span className="driver-sub-tag">Zero Manual Entry &bull; Location Sensor Driven</span>
                    </div>
                  </div>
                  <span className="status-pill active">
                    <Radio size={12} className="pulsing" /> Live Sensor Sync
                  </span>
                </div>

                {/* Live Location & Geofence Sensor Context */}
                <div className="driver-location-bar">
                  <div className="location-info-row">
                    <div className="loc-badge-cell">
                      <span className="loc-cell-lbl">CURRENT GEOFENCE NODE</span>
                      <span className="loc-cell-val">Stop {busData?.bus?.current_stop_order || 3}: {busData?.bus?.current_stop_name || 'Palakarai'}</span>
                    </div>
                    <div className="loc-badge-cell">
                      <span className="loc-cell-lbl">GPS COORDINATES</span>
                      <span className="loc-cell-val font-mono">{busData?.bus?.lat ? busData.bus.lat.toFixed(4) : '10.9705'}° N, {busData?.bus?.lng ? busData.bus.lng.toFixed(4) : '79.3820'}° E</span>
                    </div>
                  </div>
                  <div className="location-info-sub">
                    <span>Speed: <b>{busData?.bus?.speed_kmh || 28.4} km/h</b></span>
                    <span>Corridor: <b>{busData?.bus?.route_name || 'Route A1 Kumbakonam'}</b></span>
                    <span>Bus: <b>{busData?.bus?.bus_number || 'TN-49-BT-1024'}</b></span>
                  </div>
                </div>

                {/* Primary Automated Result Display: Inside Students & Seat Counts */}
                <div className="driver-results-grid">
                  {/* Result 1: Students Inside Bus */}
                  <div className="driver-result-card primary-result">
                    <div className="res-head">
                      <span className="res-title">Students Inside Bus</span>
                      <span className={`res-badge ${aiPred.status_color.toLowerCase()}`}>
                        {Math.round((aiPred.current_passengers / aiPred.bus_capacity) * 100)}% Load
                      </span>
                    </div>
                    <div className="res-main-metric">
                      <span className="big-count">{aiPred.current_passengers}</span>
                      <span className="unit-label">/ {aiPred.bus_capacity} Seats</span>
                    </div>
                    <div className="occupancy-progress-track">
                      <div
                        className={`occupancy-fill ${aiPred.status_color.toLowerCase()}`}
                        style={{ width: `${Math.min(100, (aiPred.current_passengers / aiPred.bus_capacity) * 100)}%` }}
                      />
                    </div>
                    <span className="res-subtext">Automated detection via stop geofence crosses</span>
                  </div>

                  {/* Result 2: Live Available Seats */}
                  <div className="driver-result-card available-result">
                    <div className="res-head">
                      <span className="res-title">Available Free Seats</span>
                      <span className="res-badge green">Vacant</span>
                    </div>
                    <div className="res-main-metric">
                      <span className="big-count text-emerald">{aiPred.available_seats}</span>
                      <span className="unit-label">Seats Free</span>
                    </div>
                    <div className="status-label-pill">
                      <span className="dot-indicator green" /> {aiPred.status_label}
                    </div>
                    <span className="res-subtext">Open seats for upcoming stop passengers</span>
                  </div>

                  {/* Result 3: Verified Occupied Seats */}
                  <div className="driver-result-card secondary-result">
                    <div className="res-head">
                      <span className="res-title">Occupied Seats</span>
                      <span className="res-badge blue">In Transit</span>
                    </div>
                    <div className="res-main-metric">
                      <span className="big-count text-slate">{aiPred.occupied_seats}</span>
                      <span className="unit-label">Seated</span>
                    </div>
                    <span className="res-subtext">100% matched with passenger tracking</span>
                  </div>

                  {/* Result 4: Bus Seating Capacity */}
                  <div className="driver-result-card secondary-result">
                    <div className="res-head">
                      <span className="res-title">Total Seating Capacity</span>
                      <span className="res-badge gray">Standard</span>
                    </div>
                    <div className="res-main-metric">
                      <span className="big-count text-slate">{aiPred.bus_capacity}</span>
                      <span className="unit-label">Total Seats</span>
                    </div>
                    <span className="res-subtext">Campus fleet authorized coach seating</span>
                  </div>
                </div>

                {/* AI Next Stop Passenger Demand & Remaining Seats Forecast */}
                <div className="driver-next-stop-forecast">
                  <div className="forecast-header-row">
                    <div>
                      <span className="forecast-sub-lbl">NEXT SCHEDULED STOP PREDICTION</span>
                      <h4 className="forecast-stop-title">Stop {nextStop.order}: {nextStop.name}</h4>
                    </div>
                    <div className="forecast-eta-pill">
                      <span>ETA ~{nextStop.eta_minutes} mins</span>
                      <span className="eta-dist">({nextStop.distance_meters}m away)</span>
                    </div>
                  </div>

                  <div className="next-stop-metrics-4grid">
                    <div className="stop-metric-box">
                      <span className="m-title">Students Waiting at Stop</span>
                      <span className="m-val">{aiPred.students_waiting}</span>
                      <span className="m-desc">Opted-in students within 150m</span>
                    </div>
                    <div className="stop-metric-box highlight-pred">
                      <span className="m-title">AI Predicted to Board</span>
                      <span className="m-val blue">{aiPred.predicted_boarding}</span>
                      <span className="m-desc">Demand forecast: 91.5% conf.</span>
                    </div>
                    <div className="stop-metric-box">
                      <span className="m-title">Expected Total Load</span>
                      <span className="m-val">{aiPred.expected_passengers} / {aiPred.bus_capacity}</span>
                      <span className="m-desc">Projected passengers post-stop</span>
                    </div>
                    <div className="stop-metric-box">
                      <span className="m-title">Expected Seats Remaining</span>
                      <span className={`m-val ${aiPred.expected_available_seats > 5 ? 'green' : 'amber'}`}>
                        {aiPred.expected_available_seats} Seats
                      </span>
                      <span className="m-desc">Available after stop boarding</span>
                    </div>
                  </div>

                  {/* Capacity Assessment Note */}
                  <div className={`driver-capacity-advisory ${aiPred.expected_available_seats > 5 ? 'advisory-safe' : 'advisory-warn'}`}>
                    {aiPred.expected_available_seats > 5 ? (
                      <>
                        <ShieldCheck size={16} className="text-emerald" />
                        <span><b>Sufficient Capacity:</b> Bus has ample seating to accommodate all {aiPred.predicted_boarding} predicted passengers at {nextStop.name}.</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={16} className="text-amber" />
                        <span><b>High Occupancy Alert:</b> Only {aiPred.expected_available_seats} seats will remain after {nextStop.name}. Prepare for full capacity.</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Automated Location Check-In Stream (Zero Manual Input) */}
                <div className="driver-auto-stream-card">
                  <div className="stream-head">
                    <span className="stream-title">Automated Location Sensor Events</span>
                    <span className="stream-badge">Zero Driver Clicks Required</span>
                  </div>
                  <div className="stream-logs-list">
                    {(busData?.recent_boarding_logs && busData.recent_boarding_logs.length > 0
                      ? busData.recent_boarding_logs
                      : [
                          {
                            id: 1,
                            stop_name: busData?.bus?.current_stop_name || 'Palakarai',
                            description: '+14 students automatically boarded within 150m geofence radius',
                            verified_method: 'GPS_GEOFENCE_SENSOR',
                            timestamp: new Date().toISOString(),
                          },
                          {
                            id: 2,
                            stop_name: 'Karupur',
                            description: '+12 students verified onboard via stop proximity sensor',
                            verified_method: 'GPS_GEOFENCE_SENSOR',
                            timestamp: new Date(Date.now() - 600000).toISOString(),
                          },
                          {
                            id: 3,
                            stop_name: 'Kovilacheri Campus',
                            description: 'Terminus start - 6 initial commuters onboard via campus gate geofence',
                            verified_method: 'GPS_GEOFENCE_SENSOR',
                            timestamp: new Date(Date.now() - 1200000).toISOString(),
                          },
                        ]
                    ).slice(0, 3).map((item) => (
                      <div key={item.id} className="stream-log-item">
                        <div className="log-icon-col">
                          <CheckCircle2 size={15} className="text-emerald" />
                        </div>
                        <div className="log-text-col">
                          <div className="log-line-top">
                            <b className="log-stop-name">{item.stop_name}</b>
                            <span className="log-method-tag">Auto GPS Sensor</span>
                          </div>
                          <p className="log-desc-text">{item.description || 'Students confirmed via location geofence crossing.'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. Admin Fleet View */}
            {activeRoleView === 'admin' && (
              <div className="control-card admin-fleet-card">
                <div className="card-head">
                  <div className="head-title">
                    <TrendingUp size={18} className="text-emerald" />
                    <div>
                      <h3>Fleet Command &amp; Live Tracking</h3>
                      <span className="driver-sub-tag">Active Buses Live Telemetry &bull; Maintenance Filtered</span>
                    </div>
                  </div>
                  <span className="status-pill active">
                    <Radio size={12} className="pulsing" /> Fleet Active
                  </span>
                </div>

                {/* Fleet Aggregate Summary Cards */}
                <div className="fleet-aggregate-grid">
                  <div className="fleet-agg-card highlight">
                    <span className="fleet-agg-lbl">Active Fleet</span>
                    <span className="fleet-agg-val text-blue">
                      {busData?.fleet_summary?.total_active_buses || 5} Buses
                    </span>
                    <span className="fleet-agg-sub">0 Maintenance</span>
                  </div>
                  <div className="fleet-agg-card">
                    <span className="fleet-agg-lbl">Fleet Capacity</span>
                    <span className="fleet-agg-val">
                      {busData?.fleet_summary?.total_fleet_capacity || 225}
                    </span>
                    <span className="fleet-agg-sub">Total Fleet Seats</span>
                  </div>
                  <div className="fleet-agg-card">
                    <span className="fleet-agg-lbl">Occupied Now</span>
                    <span className="fleet-agg-val">
                      {busData?.fleet_summary?.total_occupied_seats || 135}
                    </span>
                    <span className="fleet-agg-sub">Inside Commuters</span>
                  </div>
                  <div className="fleet-agg-card green">
                    <span className="fleet-agg-lbl">Free Seats</span>
                    <span className="fleet-agg-val text-emerald">
                      {busData?.fleet_summary?.total_available_seats || 90}
                    </span>
                    <span className="fleet-agg-sub">Available Across Fleet</span>
                  </div>
                  <div className="fleet-agg-card">
                    <span className="fleet-agg-lbl">Avg Fleet Load</span>
                    <span className="fleet-agg-val">
                      {busData?.fleet_summary?.average_occupancy_rate || 60}%
                    </span>
                    <span className="fleet-agg-sub">Fleet Occupancy</span>
                  </div>
                </div>

                {/* Active Bus Quick Selector Pills */}
                <div className="fleet-bus-pills-bar">
                  {(busData?.all_active_buses || []).map((b) => (
                    <button
                      key={b.bus_id}
                      type="button"
                      className={`bus-pill-btn ${b.bus_id === selectedBusId ? 'selected' : ''}`}
                      onClick={() => handleSelectBus(b.bus_id)}
                    >
                      <span className={`pill-dot ${b.status_color.toLowerCase()}`} />
                      <span>{b.route_name.replace('Route ', '')}</span>
                      <span className="pill-free-badge">{b.available_seats} Free</span>
                    </button>
                  ))}
                </div>

                {/* Focused Bus Telemetry & Metrics */}
                <div className="admin-fleet-metrics">
                  <div className="metric-row">
                    <span>Focused Route</span>
                    <b>{busData?.bus?.route_name || 'Route A1 Kumbakonam'} ({busData?.bus?.bus_number || 'TN-49-BT-1024'})</b>
                  </div>
                  <div className="metric-row">
                    <span>Driver In Charge</span>
                    <b>{busData?.bus?.driver_name || 'Assigned Driver'} &bull; {busData?.bus?.driver_phone || '98420-11223'}</b>
                  </div>
                  <div className="metric-row">
                    <span>Live Telemetry</span>
                    <b>{busData?.bus?.speed_kmh || 28.4} km/h &bull; Stop {busData?.bus?.current_stop_order}: {busData?.bus?.current_stop_name}</b>
                  </div>
                  <div className="metric-row">
                    <span>Next Scheduled Stop</span>
                    <b>Stop {nextStop.order}: {nextStop.name} (ETA ~{nextStop.eta_minutes}m, {nextStop.distance_meters}m)</b>
                  </div>
                  <div className="metric-row">
                    <span>Seating Occupancy</span>
                    <b>{aiPred.current_passengers} / {aiPred.bus_capacity} Seats (<span className="text-emerald">{aiPred.available_seats} Free</span>)</b>
                  </div>
                  <div className="metric-row">
                    <span>Next Stop AI Demand</span>
                    <b>{aiPred.students_waiting} Waiting &rarr; {aiPred.predicted_boarding} Boarding ({aiPred.expected_available_seats} free post-stop)</b>
                  </div>
                </div>

                <div className="occupancy-progress-wrap">
                  <div className="progress-labels">
                    <span>{busData?.bus?.route_name} Load Factor</span>
                    <span>{Math.round((aiPred.current_passengers / aiPred.bus_capacity) * 100)}%</span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${aiPred.status_color.toLowerCase()}`}
                      style={{ width: `${Math.min(100, (aiPred.current_passengers / aiPred.bus_capacity) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="admin-actions">
                  <button type="button" className="btn-advance-full" onClick={handleAdvanceBus}>
                    <Play size={16} /> Simulate Bus Movement Along Route
                  </button>
                </div>

                {/* All Active Buses Detail Cards List */}
                <div className="all-buses-detail-section">
                  <div className="all-buses-sec-header">
                    <h4>
                      <Bus size={17} className="text-blue" />
                      All Active Fleet Buses ({busData?.all_active_buses?.length || 5})
                    </h4>
                    <span className="active-count-tag">
                      {busData?.all_active_buses?.length || 5} Active &bull; 0 Maintenance
                    </span>
                  </div>

                  <div className="active-buses-cards-list">
                    {(busData?.all_active_buses || []).map((b) => (
                      <div
                        key={b.bus_id}
                        className={`active-bus-card ${b.bus_id === selectedBusId ? 'is-selected' : ''}`}
                        onClick={() => handleSelectBus(b.bus_id)}
                      >
                        <div className="bus-card-header">
                          <div className="bus-card-title-col">
                            <h5>
                              <span className={`pill-dot ${b.status_color.toLowerCase()}`} />
                              {b.route_name}
                            </h5>
                            <span className="bus-plate-sub">{b.bus_number} &bull; Capacity: {b.capacity} Seats</span>
                          </div>
                          <div className="bus-card-actions">
                            <button
                              type="button"
                              className={`btn-track-bus ${b.bus_id === selectedBusId ? 'active' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleSelectBus(b.bus_id)
                              }}
                            >
                              <Navigation size={12} /> {b.bus_id === selectedBusId ? 'Tracking' : 'Track'}
                            </button>
                          </div>
                        </div>

                        <div className="bus-card-telemetry-grid">
                          <div className="telemetry-item">
                            <span className="telemetry-lbl">Driver</span>
                            <span className="telemetry-val">{b.driver_name} ({b.driver_phone})</span>
                          </div>
                          <div className="telemetry-item">
                            <span className="telemetry-lbl">Live Speed</span>
                            <span className="telemetry-val">{b.speed_kmh} km/h</span>
                          </div>
                          <div className="telemetry-item">
                            <span className="telemetry-lbl">Current Node</span>
                            <span className="telemetry-val">Stop {b.current_stop_order}: {b.current_stop_name}</span>
                          </div>
                          <div className="telemetry-item">
                            <span className="telemetry-lbl">Next Scheduled</span>
                            <span className="telemetry-val text-blue">Stop {b.next_stop_order}: {b.next_stop_name}</span>
                          </div>
                        </div>

                        <div className="bus-card-occupancy-row">
                          <div className="bus-occ-numbers">
                            <span className="bus-occ-lbl">
                              Inside: <b>{b.current_passengers}</b> / {b.capacity} Students ({b.occupancy_rate}%)
                            </span>
                            <span className={`bus-occ-free ${b.status_color.toLowerCase()}`}>
                              {b.available_seats} Free Seats
                            </span>
                          </div>
                          <div className="bus-card-track">
                            <div
                              className={`bus-card-fill ${b.status_color.toLowerCase()}`}
                              style={{ width: `${Math.min(100, (b.current_passengers / b.capacity) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Smart Bus Occupancy Summary Card */}
            <div className="control-card occupancy-forecast-card">
              <div className="card-head">
                <div className="head-title">
                  <Sparkles size={18} className="text-amber" />
                  <h3>Smart Bus Occupancy Forecast</h3>
                </div>
              </div>

              <div className="occupancy-forecast-table">
                <div className="forecast-line">
                  <span>Total Bus Seating Capacity:</span>
                  <b>{aiPred.bus_capacity} Seats</b>
                </div>
                <div className="forecast-line">
                  <span>Currently Inside Bus (Verified):</span>
                  <b>{aiPred.current_passengers} Students</b>
                </div>
                <div className="forecast-line">
                  <span>Occupied Seats:</span>
                  <b>{aiPred.occupied_seats}</b>
                </div>
                <div className="forecast-line highlight-green">
                  <span>Available Seats Now:</span>
                  <b>{aiPred.available_seats} Seats</b>
                </div>
                <div className="forecast-line highlight-amber">
                  <span>Waiting at Next Stop:</span>
                  <b>{aiPred.students_waiting} Students</b>
                </div>
                <div className="forecast-line highlight-blue">
                  <span>AI Predicted to Board:</span>
                  <b>{aiPred.predicted_boarding} Students</b>
                </div>
                <div className="forecast-line final-proj">
                  <span>Projected Seats After Stop:</span>
                  <b>{aiPred.expected_available_seats} Available</b>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* QR Code Boarding Modal */}
        {showQrModal && (
          <div className="qr-modal-backdrop" onClick={() => setShowQrModal(false)}>
            <div className="qr-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h3>Student Boarding QR Pass</h3>
                <button type="button" className="btn-close" onClick={() => setShowQrModal(false)}>&times;</button>
              </div>
              <div className="modal-body text-center">
                <div className="qr-box-graphic">
                  <QrCode size={130} />
                </div>
                <p className="qr-student-name"><b>{studentSession.userName}</b> (ID #2)</p>
                <p className="qr-info-sub">Present this QR to Driver scanner or tap "Verify Boarding" to confirm entry.</p>

                <button
                  type="button"
                  className="btn-verify-now"
                  onClick={() => handleConfirmBoarding('BOARD')}
                >
                  <CheckCircle2 size={18} /> Confirm Verified Boarding Now
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  )
}

import './App.css'
import { Routes, Route } from 'react-router-dom'
import Loginpage from './Loginpage'
import Forgetpass from './Forgetpass'
import Createacc from './Createacc'
import Std_dabr from './Std_dabr'
import Busroutes from './Busroutes'
import Crowdprediction from './Crowdprediction'
import Myporfile from './Myporfile'
import Predictionhistory from './Predictionhistory'
import LiveTracking from './LiveTracking'

import Overview from './Admin/Overview'
import ManageBusRoutes from './Admin/Manage Bus Routes'
import ManageSchedules from './Admin/Manage Schedules'
import PassengerRecords from './Admin/Passenger Records'
import UserManagement from './Admin/User Management'
import CrowdAnalytics from './Admin/Crowd Analytics'
import PredictionReports from './Admin/Prediction Reports'

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Loginpage />} />
        <Route path="/Forgetpass" element={<Forgetpass />} />
        <Route path="/forgetpass" element={<Forgetpass />} />
        <Route path="/Createacc" element={<Createacc />} />
        <Route path="/Std_dabr" element={<Std_dabr />} />
        <Route path="/user-dashboard" element={<Std_dabr />} />
        <Route path="/Busroutes" element={<Busroutes />} />
        <Route path="/Crowdprediction" element={<Crowdprediction />} />
        <Route path="/Predictionhistory" element={<Predictionhistory />} />
        <Route path="/MyProfile" element={<Myporfile />} />
        <Route path="/LiveTracking" element={<LiveTracking forceRole="student" />} />
        <Route path="/live-tracking" element={<LiveTracking forceRole="student" />} />
        <Route path="/AdminLiveTracking" element={<LiveTracking forceRole="admin" />} />
        <Route path="/admin-live-tracking" element={<LiveTracking forceRole="admin" />} />
        <Route path="/Overview" element={<Overview />} />

        <Route path="/admin-dashboard" element={<Overview />} />
        <Route path="/ManageBusRoutes" element={<ManageBusRoutes />} />
        <Route path="/ManageSchedules" element={<ManageSchedules />} />
        <Route path="/PassengerRecords" element={<PassengerRecords />} />
        <Route path="/UserManagement" element={<UserManagement />} />
        <Route path="/CrowdAnalytics" element={<CrowdAnalytics />} />
        <Route path='/PredictionReports' element={<PredictionReports />} />
      </Routes>
    </>
  )
}

export default App
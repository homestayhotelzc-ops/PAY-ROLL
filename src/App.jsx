import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Toast from './components/ui/Toast'
import Dashboard from './pages/Dashboard'
import Employees from './pages/Employees'
import Payroll from './pages/Payroll'
import CashAdvances from './pages/CashAdvances'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard"     element={<Dashboard />} />
          <Route path="employees"     element={<Employees />} />
          <Route path="payroll"       element={<Payroll />} />
          <Route path="cash-advances" element={<CashAdvances />} />
          <Route path="reports"       element={<Reports />} />
          <Route path="settings"      element={<Settings />} />
          <Route path="*"             element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
      <Toast />
    </BrowserRouter>
  )
}

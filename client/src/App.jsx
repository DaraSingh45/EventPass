import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout, { GuestOnly, RequireAuth } from './components/Layout'
import Home from './pages/Home'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import { Login, Register } from './pages/Auth'
import { MyTickets, TicketPage } from './pages/Tickets'
import { PageLoader } from './components/ui'
import NotFound from './pages/NotFound'

// Organiser pages (and the camera library) load only when an organiser needs them,
// so attendees download a smaller app.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const EventForm = lazy(() => import('./pages/EventForm'))
const ManageEvent = lazy(() => import('./pages/ManageEvent'))
const Scanner = lazy(() => import('./pages/Scanner'))

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="events" element={<Events />} />
          <Route path="events/:id" element={<EventDetail />} />

          <Route element={<GuestOnly />}>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
          </Route>

          <Route element={<RequireAuth />}>
            <Route path="tickets" element={<MyTickets />} />
            <Route path="tickets/:id" element={<TicketPage />} />
          </Route>

          <Route element={<RequireAuth role="organizer" />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="dashboard/new" element={<EventForm />} />
            <Route path="dashboard/events/:id" element={<ManageEvent />} />
            <Route path="dashboard/events/:id/edit" element={<EventForm />} />
            <Route path="dashboard/events/:id/scan" element={<Scanner />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

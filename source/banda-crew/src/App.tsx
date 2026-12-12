import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { EVENTS } from './data/catalog'
import { world } from './lib/store'
import PhoneApp from './app/PhoneApp'
import DemoStage from './DemoStage'

const Admin = lazy(() => import('./admin/Admin'))

export default function App() {
  const w = world.use()
  const skin = EVENTS[w.eventId].skin
  useEffect(() => {
    document.documentElement.dataset.skin = skin
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', skin === 'bp' ? '#050505' : '#000000')
  }, [skin])
  return (
    <Routes>
      <Route path="/" element={<DemoStage />} />
      <Route path="/app/*" element={<PhoneApp />} />
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<div className="p-10 text-white/60">Loading dashboard…</div>}>
            <Admin />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { useEffect } from 'react'
import GlobalHeader from '../components/layout/GlobalHeader'
import Dashboard from '../pages/Dashboard'
import RoutinePage from '../pages/RoutinePage'
import Achievements from '../pages/Achievements'
import Settings from '../pages/Settings'
import Compare from '../pages/Compare'
import Goals from '../pages/Goals'
import Tasks from '../pages/Tasks'
import Log from '../pages/Log'
import AI from '../pages/AI'
import Streaks from '../pages/Streaks'
import Calendar from '../pages/Calendar'
import { initDb } from '../db/db'
import { unlockDueTasks } from '../hooks/useProjects'
import scheduleMidnightFinalizer from '../utils/midnightLogger'

export default function App() {
  useEffect(() => {
    initDb()
    unlockDueTasks()
    scheduleMidnightFinalizer()
  }, [])

  return (
    <BrowserRouter>
      <div style={{ minHeight: '100vh' }}>
        <GlobalHeader />
        <main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/routine/:id" element={<RoutinePage />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/log" element={<Log />} />
            <Route path="/ai" element={<AI />} />
            <Route path="/streaks" element={<Streaks />} />
            <Route path="/calendar" element={<Calendar />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

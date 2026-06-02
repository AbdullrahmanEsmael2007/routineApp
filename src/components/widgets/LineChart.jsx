import { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale,
  Filler, Tooltip, Legend
} from 'chart.js'
import { useEntries } from '../../hooks/useEntries'
import { formatDateShort } from '../../utils/dateUtils'
import { valueToNumber } from '../../utils/valueUtils'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend)

const CHART_OPTIONS = (color) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#1a1a26',
      borderColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      titleColor: '#94a3b8',
      bodyColor: '#f1f5f9',
      padding: 10,
    },
  },
  scales: {
    x: {
      grid: { color: 'rgba(255,255,255,0.04)' },
      ticks: { color: '#475569', font: { size: 11 } },
    },
    y: {
      grid: { color: 'rgba(255,255,255,0.04)' },
      ticks: { color: '#475569', font: { size: 11 } },
    },
  },
})

export default function LineChartWidget({ config, routineName, fieldLabel }) {
  const { routineId, fieldId, timeRange = '30d', color = '#8b5cf6' } = config || {}
  const entries = useEntries(routineId, timeRange)

  const chartData = useMemo(() => {
    if (!entries.length || !fieldId) return null
    const grouped = {}
    for (const e of entries) {
      const v = e.values?.[fieldId]
      const n = valueToNumber(v)
      if (n !== null) grouped[e.date] = n
    }
    const dates = Object.keys(grouped).sort()
    return {
      labels: dates.map(formatDateShort),
      datasets: [{
        data: dates.map(d => grouped[d]),
        borderColor: color,
        backgroundColor: `${color}22`,
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointRadius: dates.length > 30 ? 0 : 3,
        pointHoverRadius: 5,
        pointBackgroundColor: color,
      }],
    }
  }, [entries, fieldId, color])

  if (!routineId || !fieldId) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">📈</span>
        <p>Configure this widget to select a routine and field.</p>
      </div>
    )
  }

  if (!chartData) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">📈</span>
        <h3>No data yet</h3>
        <p>Log some entries for {routineName} → {fieldLabel}</p>
      </div>
    )
  }

  if (chartData.labels.length === 1) {
    return (
      <>
        <div style={{ height: 180, position: 'relative' }}>
          <Line data={chartData} options={CHART_OPTIONS(color)} />
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>
          Need more entries for a trend
        </p>
      </>
    )
  }

  return (
    <div style={{ height: 180, position: 'relative' }}>
      <Line data={chartData} options={CHART_OPTIONS(color)} />
    </div>
  )
}

import { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip
} from 'chart.js'
import { useEntries } from '../../hooks/useEntries'
import { formatDateShort } from '../../utils/dateUtils'
import { valueToNumber } from '../../utils/valueUtils'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip)

export default function CumulativeChartWidget({ config, fieldLabel }) {
  const { routineId, fieldId, timeRange = 'all', color = '#06b6d4' } = config || {}
  const entries = useEntries(routineId, timeRange)

  const chartData = useMemo(() => {
    if (!entries.length || !fieldId) return null
    const sorted = [...entries].sort((a,b) => a.date.localeCompare(b.date))
    let cum = 0
    const labels = []
    const data = []
    for (const e of sorted) {
      const v = e.values?.[fieldId]
      const n = valueToNumber(v)
      if (n !== null) {
        cum += n
        labels.push(formatDateShort(e.date))
        data.push(cum)
      }
    }
    if (!labels.length) return null
    return {
      labels,
      datasets: [{
        data,
        borderColor: color,
        backgroundColor: `${color}22`,
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointBackgroundColor: color,
      }],
    }
  }, [entries, fieldId, color])

  if (!chartData) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">📈</span>
        <h3>No cumulative data yet</h3>
        <p>{fieldLabel}</p>
      </div>
    )
  }

  return (
    <div style={{ height: 180, position: 'relative' }}>
      <Line data={chartData} options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: {
          backgroundColor: '#1a1a26', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
          titleColor: '#94a3b8', bodyColor: '#f1f5f9',
        }},
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 }, maxRotation: 0 } },
          y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
        },
      }} />
    </div>
  )
}

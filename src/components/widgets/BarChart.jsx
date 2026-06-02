import { useMemo } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS, BarElement, LinearScale, CategoryScale, Tooltip, Legend
} from 'chart.js'
import { useEntries } from '../../hooks/useEntries'
import { formatDateShort } from '../../utils/dateUtils'
import { valueToNumber } from '../../utils/valueUtils'

ChartJS.register(BarElement, LinearScale, CategoryScale, Tooltip, Legend)

export default function BarChartWidget({ config, routineName, fieldLabel }) {
  const { routineId, fieldId, timeRange = '30d', color = '#10b981', aggregation = 'sum' } = config || {}
  const entries = useEntries(routineId, timeRange)

  const chartData = useMemo(() => {
    if (!entries.length || !fieldId) return null
    const grouped = {}
    for (const e of entries) {
      const v = e.values?.[fieldId]
      const n = valueToNumber(v)
      if (n !== null) {
        if (!grouped[e.date]) grouped[e.date] = []
        grouped[e.date].push(n)
      }
    }
    const dates = Object.keys(grouped).sort()
    const values = dates.map(d => {
      const arr = grouped[d]
      if (aggregation === 'avg') return arr.reduce((a,b) => a+b, 0) / arr.length
      if (aggregation === 'max') return Math.max(...arr)
      if (aggregation === 'min') return Math.min(...arr)
      return arr.reduce((a,b) => a+b, 0)
    })
    return {
      labels: dates.map(formatDateShort),
      datasets: [{
        data: values,
        backgroundColor: `${color}99`,
        hoverBackgroundColor: color,
        borderRadius: 4,
      }],
    }
  }, [entries, fieldId, color, aggregation])

  if (!chartData) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">📊</span>
        <h3>No data yet</h3>
        <p>{routineName} → {fieldLabel}</p>
      </div>
    )
  }

  return (
    <div style={{ height: 180, position: 'relative' }}>
      <Bar data={chartData} options={{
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
          },
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
          y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
        },
      }} />
    </div>
  )
}

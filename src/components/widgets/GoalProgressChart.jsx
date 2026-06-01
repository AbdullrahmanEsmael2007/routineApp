import { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale,
  CategoryScale, Filler, Tooltip, Legend,
} from 'chart.js'
import { useEntries } from '../../hooks/useEntries'
import { formatDateShort } from '../../utils/dateUtils'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend)

function buildOptions(color, target) {
  return {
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
        callbacks: {
          label: (ctx) => {
            if (ctx.datasetIndex === 1) return `Target: ${target}`
            return `Progress: ${ctx.parsed.y}`
          },
        },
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
        min: 0,
        suggestedMax: target * 1.1,
      },
    },
  }
}

export default function GoalProgressChart({ goal, color = '#6366f1' }) {
  const entries = useEntries(goal.routineId, 'all')

  const chartData = useMemo(() => {
    const startDate = goal.createdAt.slice(0, 10)
    const relevant = entries
      .filter(e => e.date >= startDate && e.values?.[goal.fieldId] !== undefined)
      .sort((a, b) => a.date.localeCompare(b.date))

    if (!relevant.length) return null

    // Group values by date
    const byDate = {}
    for (const e of relevant) {
      const v = Number(e.values[goal.fieldId])
      if (isNaN(v)) continue
      if (!byDate[e.date]) byDate[e.date] = []
      byDate[e.date].push(v)
    }

    const dates = Object.keys(byDate).sort()
    let running = 0
    const progressValues = []

    for (const d of dates) {
      if (goal.aggregation === 'max') {
        running = Math.max(running, ...byDate[d])
      } else {
        running += byDate[d].reduce((a, b) => a + b, 0)
      }
      progressValues.push(Math.min(running, goal.target * 1.5))
    }

    const labels = dates.map(formatDateShort)

    return {
      labels,
      datasets: [
        {
          label: 'Progress',
          data: progressValues,
          borderColor: color,
          backgroundColor: `${color}22`,
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: dates.length > 60 ? 0 : 3,
          pointHoverRadius: 5,
          pointBackgroundColor: color,
          order: 1,
        },
        {
          label: 'Target',
          data: labels.map(() => goal.target),
          borderColor: '#22c55e',
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          borderDash: [6, 4],
          pointRadius: 0,
          pointHoverRadius: 0,
          tension: 0,
          order: 2,
        },
      ],
    }
  }, [entries, goal, color])

  if (!chartData) {
    return (
      <div style={{ padding: '12px 0', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
        No entries logged yet for this goal.
      </div>
    )
  }

  return (
    <div style={{ height: 160, position: 'relative' }}>
      <Line data={chartData} options={buildOptions(color, goal.target)} />
    </div>
  )
}

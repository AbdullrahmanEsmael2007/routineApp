import { useState, useMemo } from 'react'
import { useRoutines } from '../hooks/useRoutine'
import { useAllEntries } from '../hooks/useEntries'
import { Line, Scatter } from 'react-chartjs-2'
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale,
  Filler, Tooltip, Legend
} from 'chart.js'
import { formatDateShort, getTimeRange } from '../utils/dateUtils'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Filler, Tooltip, Legend)

const TIME_RANGES = [
  { value: '30d', label: '30d' },
  { value: '90d', label: '90d' },
  { value: 'all', label: 'All' },
]

const PALETTE = ['#8b5cf6','#10b981','#f59e0b','#3b82f6','#ef4444','#ec4899','#06b6d4','#f97316']

function useEntriesMap(entries) {
  return useMemo(() => {
    const map = {}
    for (const e of entries) {
      if (!map[e.routineId]) map[e.routineId] = {}
      if (!map[e.routineId][e.date]) map[e.routineId][e.date] = []
      map[e.routineId][e.date].push(e)
    }
    return map
  }, [entries])
}

// ── Overlay chart: same timeline, multiple series ──
function OverlayChart({ series, timeRange }) {
  const allEntries = useAllEntries()
  const entriesMap = useEntriesMap(allEntries)

  const chartData = useMemo(() => {
    if (!series.length) return null
    const fromDate = timeRange === 'all' ? null : getTimeRange(timeRange)

    const dateSets = series.map(s => {
      const routineEntries = entriesMap[s.routineId] || {}
      const map = {}
      for (const [date, entries] of Object.entries(routineEntries)) {
        if (fromDate && date < fromDate) continue
        const val = entries.map(e => e.values?.[s.fieldId]).filter(v => v !== undefined && v !== '').map(Number).filter(n => !isNaN(n))
        if (val.length) map[date] = val[val.length - 1]
      }
      return map
    })

    const allDates = [...new Set(dateSets.flatMap(d => Object.keys(d)))].sort()
    if (!allDates.length) return null

    return {
      labels: allDates.map(formatDateShort),
      datasets: series.map((s, i) => ({
        label: s.label,
        data: allDates.map(d => dateSets[i][d] ?? null),
        borderColor: PALETTE[i % PALETTE.length],
        backgroundColor: `${PALETTE[i % PALETTE.length]}22`,
        borderWidth: 2,
        fill: false,
        tension: 0.4,
        pointRadius: allDates.length > 40 ? 0 : 3,
        pointHoverRadius: 5,
        spanGaps: true,
      })),
    }
  }, [series, timeRange, entriesMap])

  if (!chartData) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">📈</span>
        <p>No overlapping data in this time range.</p>
      </div>
    )
  }

  return (
    <div style={{ height: 300, position: 'relative' }}>
      <Line data={chartData} options={{
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: '#94a3b8', boxWidth: 12, font: { size: 12 } } },
          tooltip: { backgroundColor: '#1a1a26', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, titleColor: '#94a3b8', bodyColor: '#f1f5f9' },
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
          y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
        },
      }} />
    </div>
  )
}

// ── Scatter correlation chart ──
function CorrelationChart({ xSeries, ySeries, timeRange }) {
  const allEntries = useAllEntries()
  const entriesMap = useEntriesMap(allEntries)

  const { points, rSquared } = useMemo(() => {
    if (!xSeries || !ySeries) return { points: [], rSquared: null }
    const fromDate = timeRange === 'all' ? null : getTimeRange(timeRange)
    const xMap = {}
    for (const [date, entries] of Object.entries(entriesMap[xSeries.routineId] || {})) {
      if (fromDate && date < fromDate) continue
      const vals = entries.map(e => e.values?.[xSeries.fieldId]).filter(v => v !== undefined && v !== '').map(Number).filter(n => !isNaN(n))
      if (vals.length) xMap[date] = vals[vals.length - 1]
    }
    const yMap = {}
    for (const [date, entries] of Object.entries(entriesMap[ySeries.routineId] || {})) {
      if (fromDate && date < fromDate) continue
      const vals = entries.map(e => e.values?.[ySeries.fieldId]).filter(v => v !== undefined && v !== '').map(Number).filter(n => !isNaN(n))
      if (vals.length) yMap[date] = vals[vals.length - 1]
    }
    const sharedDates = Object.keys(xMap).filter(d => d in yMap).sort()
    const pts = sharedDates.map((d, i) => ({ x: xMap[d], y: yMap[d], date: d, t: i / Math.max(sharedDates.length - 1, 1) }))

    // simple linear regression R²
    if (pts.length >= 3) {
      const n = pts.length
      const sumX  = pts.reduce((s, p) => s + p.x, 0)
      const sumY  = pts.reduce((s, p) => s + p.y, 0)
      const sumXY = pts.reduce((s, p) => s + p.x * p.y, 0)
      const sumX2 = pts.reduce((s, p) => s + p.x * p.x, 0)
      const sumY2 = pts.reduce((s, p) => s + p.y * p.y, 0)
      const denom = Math.sqrt((n * sumX2 - sumX ** 2) * (n * sumY2 - sumY ** 2))
      const r = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0
      return { points: pts, rSquared: (r * r).toFixed(3) }
    }
    return { points: pts, rSquared: null }
  }, [xSeries, ySeries, timeRange, entriesMap])

  if (points.length === 0) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">🔍</span>
        <p>No days where both fields were logged.</p>
      </div>
    )
  }

  if (points.length < 5) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">📊</span>
        <h3>Only {points.length} overlapping day{points.length > 1 ? 's' : ''}</h3>
        <p>Keep logging both routines for a meaningful correlation.</p>
      </div>
    )
  }

  const chartData = {
    datasets: [{
      label: `${xSeries.label} vs ${ySeries.label}`,
      data: points.map(p => ({ x: p.x, y: p.y })),
      backgroundColor: points.map(p => {
        const g = Math.round(p.t * 255)
        return `rgba(139, 92, ${g}, 0.7)`
      }),
      pointRadius: 6,
      pointHoverRadius: 8,
    }],
  }

  return (
    <div>
      {rSquared !== null && (
        <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-secondary)' }}>
          <span style={{ color: 'var(--text-muted)' }}>R² =</span>{' '}
          <span style={{ fontWeight: 700, color: Number(rSquared) > 0.5 ? 'var(--green)' : 'var(--text-secondary)' }}>
            {rSquared}
          </span>
          <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>
            {Number(rSquared) > 0.7 ? 'Strong correlation' : Number(rSquared) > 0.4 ? 'Moderate correlation' : 'Weak correlation'}
          </span>
          <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>· {points.length} points</span>
        </div>
      )}
      <div style={{ height: 300, position: 'relative' }}>
        <Scatter data={chartData} options={{
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1a1a26', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
              titleColor: '#94a3b8', bodyColor: '#f1f5f9',
              callbacks: {
                label: (ctx) => `${xSeries.label}: ${ctx.parsed.x} · ${ySeries.label}: ${ctx.parsed.y}`,
              },
            },
          },
          scales: {
            x: { title: { display: true, text: xSeries.label, color: '#475569', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
            y: { title: { display: true, text: ySeries.label, color: '#475569', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#475569', font: { size: 11 } } },
          },
        }} />
      </div>
    </div>
  )
}

// ── Series picker row ──
function SeriesPicker({ routines, value, onChange, colorIdx, label }) {
  const routine = routines.find(r => r.id === value?.routineId)
  const numericFields = (routine?.fields || []).filter(f => ['int','float','slider','computed','boolean'].includes(f.type))

  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ width: 12, height: 12, borderRadius: '50%', background: PALETTE[colorIdx % PALETTE.length], flexShrink: 0 }} />
      <span style={{ fontSize: 12, color: 'var(--text-muted)', minWidth: 20 }}>{label}</span>
      <select
        className="input" style={{ width: 160 }}
        value={value?.routineId || ''}
        onChange={e => onChange({ routineId: e.target.value, fieldId: '', label: '' })}
      >
        <option value="">Routine…</option>
        {routines.map(r => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}
      </select>
      <select
        className="input" style={{ width: 160 }}
        value={value?.fieldId || ''}
        onChange={e => onChange({ ...value, fieldId: e.target.value, label: `${routine?.name} · ${numericFields.find(f => f.id === e.target.value)?.label || ''}` })}
        disabled={!routine || numericFields.length === 0}
      >
        <option value="">Field…</option>
        {numericFields.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
    </div>
  )
}

export default function Compare() {
  const routines = useRoutines()
  const [mode, setMode]         = useState('overlay')
  const [timeRange, setTimeRange] = useState('30d')
  const [overlaySeries, setOverlaySeries] = useState([{ routineId: '', fieldId: '', label: '' }])
  const [xSeries, setXSeries]   = useState({ routineId: '', fieldId: '', label: '' })
  const [ySeries, setYSeries]   = useState({ routineId: '', fieldId: '', label: '' })

  const validOverlay = overlaySeries.filter(s => s.routineId && s.fieldId)
  const validX = xSeries.routineId && xSeries.fieldId
  const validY = ySeries.routineId && ySeries.fieldId

  const numericRoutines = routines.filter(r =>
    r.visibility?.compare !== false &&
    (r.fields || []).some(f => ['int','float','slider','computed','boolean'].includes(f.type))
  )

  if (!numericRoutines.length) {
    return (
      <div style={{ padding: '48px 24px' }}>
        <div className="empty-state">
          <span className="icon">📊</span>
          <h3>No numeric routines yet</h3>
          <p>Add routines with numeric fields to compare them here.</p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: '24px 24px 48px' }}>
      <h1 style={{ fontSize: 28, fontWeight: 900, color: 'var(--text)', marginBottom: 6, letterSpacing: '-0.02em' }}>
        📊 Compare
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        Overlay trends from multiple routines or explore correlations between fields.
      </p>

      {/* mode + time range */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24, alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="tabs" style={{ maxWidth: 280 }}>
          <button className={`tab ${mode === 'overlay' ? 'active' : ''}`} onClick={() => setMode('overlay')}>
            Overlay
          </button>
          <button className={`tab ${mode === 'correlation' ? 'active' : ''}`} onClick={() => setMode('correlation')}>
            Correlation
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {TIME_RANGES.map(tr => (
            <button
              key={tr.value}
              className={`btn ${timeRange === tr.value ? 'btn-green' : 'btn-ghost'}`}
              style={{ fontSize: 12, padding: '5px 12px' }}
              onClick={() => setTimeRange(tr.value)}
            >
              {tr.label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERLAY mode */}
      {mode === 'overlay' && (
        <div>
          <div className="chart-card" style={{ marginBottom: 16 }}>
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {overlaySeries.map((s, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <SeriesPicker
                      routines={numericRoutines}
                      value={s}
                      onChange={v => setOverlaySeries(prev => prev.map((x, j) => j === i ? v : x))}
                      colorIdx={i}
                      label={`S${i + 1}`}
                    />
                    {overlaySeries.length > 1 && (
                      <button
                        className="btn-icon"
                        style={{ fontSize: 14, color: 'var(--red)' }}
                        onClick={() => setOverlaySeries(prev => prev.filter((_, j) => j !== i))}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                {overlaySeries.length < 6 && (
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: 12, alignSelf: 'flex-start' }}
                    onClick={() => setOverlaySeries(prev => [...prev, { routineId: '', fieldId: '', label: '' }])}
                  >
                    + Add Series
                  </button>
                )}
              </div>
            </div>
            <OverlayChart series={validOverlay} timeRange={timeRange} />
          </div>
        </div>
      )}

      {/* CORRELATION mode */}
      {mode === 'correlation' && (
        <div className="chart-card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
            <SeriesPicker routines={numericRoutines} value={xSeries} onChange={setXSeries} colorIdx={0} label="X axis" />
            <SeriesPicker routines={numericRoutines} value={ySeries} onChange={setYSeries} colorIdx={1} label="Y axis" />
          </div>
          {validX && validY ? (
            <CorrelationChart xSeries={xSeries} ySeries={ySeries} timeRange={timeRange} />
          ) : (
            <div className="empty-state" style={{ padding: 24 }}>
              <span className="icon">🔬</span>
              <p>Select a field for both axes above.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

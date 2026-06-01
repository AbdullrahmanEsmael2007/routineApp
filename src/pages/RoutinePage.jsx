import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useRoutine } from '../hooks/useRoutine'
import { useTodayEntry, submitEntry, updateEntry, deleteEntry } from '../hooks/useEntries'
import { useLiveQuery } from 'dexie-react-hooks'
import EntryForm from '../components/forms/EntryForm'
import ProjectTaskManager from '../components/forms/ProjectTaskManager'
import RoutineBuilder from '../components/forms/RoutineBuilder'
import WidgetConfigurator from '../components/forms/WidgetConfigurator'
import LineChartWidget from '../components/widgets/LineChart'
import BarChartWidget from '../components/widgets/BarChart'
import AreaChartWidget from '../components/widgets/AreaChart'
import CumulativeChartWidget from '../components/widgets/CumulativeChart'
import CalendarHeatmap from '../components/widgets/CalendarHeatmap'
import PRBoard from '../components/widgets/PRBoard'
import EntryHistoryLog from '../components/widgets/EntryHistoryLog'
import StatCard from '../components/widgets/StatCard'
import ContainerTile from '../components/widgets/ContainerTile'
import SubRoutineSection from '../components/widgets/SubRoutineSection'
import Modal from '../components/ui/Modal'
import { awardXp, deductXp, recalcGlobalStreak, rewards } from '../utils/xpEngine'
import { runAchievementEngine } from '../utils/achievementEngine'
import { checkGoalsForRoutine } from '../utils/goalEngine'
import db from '../db/db'
import { today } from '../utils/dateUtils'

function useRoutineStreak(routineId) {
  return useLiveQuery(async () => {
    if (!routineId) return 0
    const entries = await db.entries.where('routineId').equals(routineId).sortBy('date')
    if (!entries.length) return 0
    const dates = [...new Set(entries.map(e => e.date))].sort().reverse()
    let streak = 0
    for (let i = 0; i < dates.length; i++) {
      if (i === 0) { streak = 1; continue }
      const diff = Math.round((new Date(dates[i-1]) - new Date(dates[i])) / 86400000)
      if (diff === 1) streak++
      else break
    }
    return streak
  }, [routineId]) || 0
}

function WidgetRenderer({ widget, routine }) {
  const field = (routine.fields || []).find(f => f.id === widget.config?.fieldId)
  const props = { config: { ...widget.config }, routine, fieldLabel: field?.label, routineName: routine.name }
  switch (widget.type) {
    case 'line_chart':       return <LineChartWidget {...props} />
    case 'bar_chart':        return <BarChartWidget  {...props} />
    case 'area_chart':       return <AreaChartWidget {...props} />
    case 'cumulative_chart': return <CumulativeChartWidget {...props} />
    case 'calendar_heatmap': return <CalendarHeatmap config={{ ...widget.config, color: routine.color }} routineColor={routine.color} />
    case 'pr_board':         return <PRBoard routineId={routine.id} routine={routine} />
    case 'entry_history':    return <EntryHistoryLog config={widget.config} routine={routine} />
    case 'sub_routines':     return <ContainerTile routine={routine} />
    case 'stat_card':        return <StatCard config={widget.config} />
    default:                 return <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Unknown: {widget.type}</div>
  }
}

const WIDGET_LABELS = {
  line_chart: 'Line Chart', bar_chart: 'Bar Chart', area_chart: 'Area Chart',
  cumulative_chart: 'Cumulative', calendar_heatmap: 'Calendar', pr_board: 'Personal Records',
  entry_history: 'Entry History', sub_routines: 'Sub-Routines', stat_card: 'Stat',
}

export default function RoutinePage() {
  const { id } = useParams()
  const routine = useRoutine(id)
  const todayEntry = useTodayEntry(id)
  const streak = useRoutineStreak(id)
  const routinePages = useLiveQuery(() => db.pages.where('routineId').equals(id).toArray(), [id])
  const [selectedPageId, setSelectedPageId] = useState(null)
  const [editing, setEditing] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [showEditRoutine, setShowEditRoutine] = useState(false)
  const [showAddWidget, setShowAddWidget] = useState(false)
  const [unlogging, setUnlogging] = useState(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [pageTitleDraft, setPageTitleDraft] = useState('')

  const page = (routinePages || []).find(p => p.id === selectedPageId) ?? routinePages?.[0] ?? null

  const generatePageId = () => crypto?.randomUUID?.() ?? `page-${Date.now()}`

  const createRoutinePage = async (title) => {
    const newPage = {
      id: generatePageId(),
      routineId: id,
      title: title?.trim() || `${routine?.name || 'Routine'} Page`,
      widgets: [],
    }
    await db.pages.put(newPage)
    setSelectedPageId(newPage.id)
    return newPage
  }

  const deleteRoutinePage = async (pageId) => {
    if (!pageId) return
    await db.pages.delete(pageId)
    const remaining = (routinePages || []).filter(p => p.id !== pageId)
    if (selectedPageId === pageId) {
      if (remaining.length) setSelectedPageId(remaining[0].id)
      else createRoutinePage()
    }
  }

  const ensurePage = async () => {
    if (selectedPageId) {
      const currentPage = await db.pages.get(selectedPageId)
      if (currentPage) return currentPage
    }
    if (routinePages?.length) {
      return routinePages[0]
    }
    return createRoutinePage(routine?.name)
  }

  useEffect(() => {
    if (!editingTitle) {
      setPageTitleDraft(page?.title || routine?.name || '')
    }
  }, [page?.title, routine?.name, editingTitle])

  useEffect(() => {
    if (!routine || routinePages === undefined) return
    if (routinePages.length === 0 && !selectedPageId) {
      createRoutinePage()
      return
    }
    if (!selectedPageId && routinePages.length > 0) {
      setSelectedPageId(routinePages[0].id)
    }
  }, [routine, routinePages, selectedPageId])

  if (!routine) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading…</div>
  if (!page) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Loading page…</div>

  const handleSubmit = async (values) => {
    const isEdit = !!(todayEntry && editing)
    let entry
    if (isEdit) {
      await updateEntry(todayEntry.id, values)
      entry = { ...todayEntry, values }
    } else {
      entry = await submitEntry(routine.id, values)
    }
    for (const field of (routine.fields || [])) {
      if (!['int','float','slider','computed'].includes(field.type)) continue
      const val = values[field.id]
      if (val === undefined || val === '') continue
      const numVal = Number(val)
      const existing = await db.personalRecords.where('[routineId+fieldId]').equals([routine.id, field.id]).first()
      if (!existing || numVal > existing.value) {
        await db.personalRecords.put({ id: existing?.id ?? crypto.randomUUID(), routineId: routine.id, fieldId: field.id, value: numVal, entryId: entry.id, achievedAt: new Date().toISOString() })
      }
    }
    if (!isEdit && routine.visibility?.log !== false) {
      await awardXp(rewards.xpPerEntry, rewards.coinsPerEntry)
      await runAchievementEngine(routine.id, entry)
      await checkGoalsForRoutine(routine.id)
    }
    setEditing(false)
  }

  const handleUnlog = async () => {
    if (!todayEntry || unlogging) return
    setUnlogging(true)
    try {
      for (const field of (routine.fields || [])) {
        if (!['int','float','slider','computed'].includes(field.type)) continue
        const pr = await db.personalRecords.where('[routineId+fieldId]').equals([routine.id, field.id]).first()
        if (pr?.entryId === todayEntry.id) {
          const allEntries = await db.entries.where('routineId').equals(routine.id).toArray()
          const prevVals = allEntries
            .filter(e => e.id !== todayEntry.id)
            .map(e => ({ id: e.id, val: Number(e.values?.[field.id]), at: e.createdAt }))
            .filter(x => !isNaN(x.val))
            .sort((a, b) => b.val - a.val)
          if (!prevVals.length) await db.personalRecords.delete(pr.id)
          else await db.personalRecords.update(pr.id, { value: prevVals[0].val, entryId: prevVals[0].id, achievedAt: prevVals[0].at })
        }
      }
      await deleteEntry(todayEntry.id)
      if (routine.visibility?.log !== false) {
        await deductXp(rewards.xpPerEntry, rewards.coinsPerEntry)
        await recalcGlobalStreak()
      }
    } finally {
      setUnlogging(false)
    }
  }

  const addWidget = async (widget) => {
    const currentPage = await ensurePage()
    const widgets = [...(currentPage.widgets || []), widget]
    await db.pages.update(currentPage.id, { widgets })
  }

  const removeWidget = async (widgetId) => {
    const currentPage = await ensurePage()
    const widgets = (currentPage?.widgets || []).filter(w => w.id !== widgetId)
    await db.pages.update(currentPage.id, { widgets })
  }

  const moveWidget = async (widgetId, direction) => {
    const currentPage = await ensurePage()
    const widgets = [...(currentPage.widgets || [])]
    const index = widgets.findIndex(w => w.id === widgetId)
    if (index < 0) return
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= widgets.length) return
    const temp = widgets[index]
    widgets[index] = widgets[nextIndex]
    widgets[nextIndex] = temp
    await db.pages.update(currentPage.id, { widgets })
  }

  const savePageTitle = async () => {
    const currentPage = await ensurePage()
    await db.pages.update(currentPage.id, { title: pageTitleDraft.trim() || routine.name })
    setEditingTitle(false)
  }

  const pageTitle = page?.title || routine.name
  const widgetScopeLabel = (scope) => {
    if (scope === 'both') return 'Page + Dashboard'
    if (scope === 'dashboard') return 'Dashboard only'
    return 'Page only'
  }
  const widgets = (page?.widgets || []).filter(w => w.scope !== 'dashboard')
  const numericFields = (routine.fields || []).filter(f => ['int','float','slider','computed'].includes(f.type))
  const isLoggedToday = !!todayEntry && !editing

  return (
    <div style={{ padding: '24px 24px 48px' }}>
      <Link to="/" style={{ textDecoration: 'none' }}>
        <button className="btn btn-ghost" style={{ marginBottom: 20, fontSize: 13 }}>← Back</button>
      </Link>

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 18 }}>
        <div>
          {editingTitle ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="input"
                value={pageTitleDraft}
                onChange={e => setPageTitleDraft(e.target.value)}
                style={{ minWidth: 280 }}
                placeholder="Page title"
              />
              <button className="btn btn-green" onClick={savePageTitle}>Save</button>
              <button className="btn btn-ghost" onClick={() => setEditingTitle(false)}>Cancel</button>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{pageTitle}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Custom page builder for this routine.</div>
            </div>
          )}
        </div>
        {!editingTitle && (
          <button className="btn btn-ghost" style={{ fontSize: 13, alignSelf: 'flex-start' }} onClick={() => setEditingTitle(true)}>
            Edit page title
          </button>
        )}
      </div>

      <div style={{ marginBottom: 10, color: 'var(--text-muted)', fontSize: 12 }}>
        Page selector — switch between pages for this routine, or remove pages you no longer need.
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 18 }}>
        {(routinePages || []).map((p) => (
          <div key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              className={p.id === selectedPageId ? 'btn btn-primary' : 'btn btn-ghost'}
              style={{ fontSize: 12, padding: '8px 12px', minWidth: 120, whiteSpace: 'nowrap' }}
              onClick={() => setSelectedPageId(p.id)}
            >
              {p.title || 'Untitled Page'}
            </button>
            {(routinePages?.length > 1) && (
              <button
                className="btn btn-ghost"
                style={{ fontSize: 12, padding: '6px 8px', minWidth: 'auto' }}
                onClick={(e) => { e.stopPropagation(); deleteRoutinePage(p.id) }}
                title="Delete this page"
              >
                ×
              </button>
            )}
          </div>
        ))}
        <button className="btn btn-green" style={{ fontSize: 12, padding: '8px 12px' }} onClick={() => createRoutinePage()}>
          + Add Page
        </button>
      </div>

      {/* header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24,
        padding: '20px 24px', background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius)', position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: routine.color || '#8b5cf6' }} />
        <span style={{ fontSize: 40 }}>{routine.icon}</span>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', margin: 0, letterSpacing: '-0.02em' }}>
            {routine.name}
          </h1>
          <div style={{ display: 'flex', gap: 10, marginTop: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            {streak >= 2 && <span className="badge badge-green">🔥 {streak} day streak</span>}
            <span className="badge badge-gray">{routine.type}</span>
            <span className="badge badge-gray">{routine.schedule?.type}</span>
          </div>
        </div>
        <button className="btn btn-ghost" style={{ fontSize: 13 }} onClick={() => setShowEditRoutine(true)}>
          ✏️ Edit Routine
        </button>
      </div>

      {/* tabs */}
      <div className="tabs" style={{ marginBottom: 24, maxWidth: 480 }}>
        {['overview', 'analytics', ...(routine.type === 'project' ? ['tasks'] : [])].map(tab => (
          <button key={tab} className={`tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)} style={{ textTransform: 'capitalize' }}>
            {tab}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {routine.loggable !== false && (
            <div style={{ display: 'grid', gridTemplateColumns: routine.type === 'habit' ? '1fr 1fr' : '1fr', gap: 20 }}>
              <div className="card">
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text)' }}>
                  {isLoggedToday && !editing ? 'Today\'s Entry' : 'Log Today'}
                </h3>
                {routine.type === 'habit' ? (
                  isLoggedToday ? (
                    <div style={{ background: `${routine.color}11`, border: `1px solid ${routine.color}33`, borderRadius: 8, padding: '14px 16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <span style={{ color: routine.color, fontWeight: 700 }}>✓ Logged today</span>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setEditing(true)}>Edit</button>
                          <button className="btn btn-danger" style={{ fontSize: 12 }} onClick={handleUnlog} disabled={unlogging}>
                            {unlogging ? '…' : 'Unlog'}
                          </button>
                        </div>
                      </div>
                      {(routine.fields || [])
                        .filter(f => f.visibility?.tile !== false)
                        .map(f => {
                          const v = todayEntry.values?.[f.id]
                          let display
                          if (f.type === 'group') {
                            display = Array.isArray(v) ? `[${v?.length ?? 0} items]` : `{${Object.keys(v || {}).length} fields}`
                          } else {
                            display = String(v ?? '—')
                          }
                          return (
                            <div key={f.id} style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                              <span style={{ color: 'var(--text-muted)' }}>{f.label}: </span>
                              <span style={{ fontWeight: 700, color: f.type === 'group' ? 'var(--purple)' : 'var(--text)' }}>{display}</span>
                            </div>
                          )
                        })}
                    </div>
                  ) : (
                    <EntryForm routine={routine} existingEntry={editing ? todayEntry : null}
                      onSubmit={handleSubmit} onCancel={editing ? () => setEditing(false) : null} />
                  )
                ) : (
                  <ProjectTaskManager routine={routine} />
                )}
              </div>

              {numericFields.length > 0 && routine.type === 'habit' && (
                <div className="card">
                  <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text)' }}>Personal Records</h3>
                  <PRBoard routineId={routine.id} routine={routine} />
                </div>
              )}
            </div>
          )}

          <SubRoutineSection routineId={id} />
        </div>
      )}

      {/* ANALYTICS */}
      {activeTab === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-green" onClick={() => setShowAddWidget(true)}>
              + Add Widget
            </button>
          </div>

          {widgets.length === 0 ? (
            <div className="empty-state">
              <span className="icon">📊</span>
              <h3>No widgets yet</h3>
              <p>Click "Add Widget" to add charts and stats to this page.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 16 }}>
              {widgets.map((widget, idx) => {
                const field = (routine.fields || []).find(f => f.id === widget.config?.fieldId)
                return (
                  <div key={widget.id} className="chart-card" style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
                          {widget.config?.label || field?.label || WIDGET_LABELS[widget.type] || widget.type}
                        </span>
                        <span className="badge badge-gray" style={{ fontSize: 10, padding: '4px 8px' }}>
                          {widgetScopeLabel(widget.scope)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          className="btn btn-ghost"
                          style={{ fontSize: 12, padding: '4px 10px' }}
                          onClick={() => moveWidget(widget.id, -1)}
                          disabled={idx === 0}
                          title="Move up"
                        >
                          ↑
                        </button>
                        <button
                          className="btn btn-ghost"
                          style={{ fontSize: 12, padding: '4px 10px' }}
                          onClick={() => moveWidget(widget.id, 1)}
                          disabled={idx === widgets.length - 1}
                          title="Move down"
                        >
                          ↓
                        </button>
                        <button
                          className="btn-icon"
                          style={{ fontSize: 12, color: 'var(--red)' }}
                          onClick={() => removeWidget(widget.id)}
                          title="Remove widget"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                    <WidgetRenderer widget={widget} routine={routine} />
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TASKS */}
      {activeTab === 'tasks' && routine.type === 'project' && (
        <div className="card">
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text)' }}>Task List</h3>
          <ProjectTaskManager routine={routine} />
        </div>
      )}

      {/* Edit Routine modal */}
      {showEditRoutine && (
        <Modal title={`Edit — ${routine.name}`} onClose={() => setShowEditRoutine(false)} wide>
          <RoutineBuilder
            existing={routine}
            onSave={() => setShowEditRoutine(false)}
            onCancel={() => setShowEditRoutine(false)}
          />
        </Modal>
      )}

      {/* Add Widget modal */}
      {showAddWidget && (
        <WidgetConfigurator
          routine={routine}
          onAdd={addWidget}
          onClose={() => setShowAddWidget(false)}
        />
      )}
    </div>
  )
}

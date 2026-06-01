import { useLiveQuery } from 'dexie-react-hooks'
import db from '../../db/db'
import { formatDate } from '../../utils/dateUtils'

export default function PRBoard({ routineId, routine }) {
  const prs = useLiveQuery(
    () => routineId ? db.personalRecords.where('routineId').equals(routineId).toArray() : [],
    [routineId]
  ) || []

  const numFields = (routine?.fields || []).filter(f => ['int','float','slider'].includes(f.type))

  if (!numFields.length) {
    return (
      <div className="empty-state" style={{ padding: 24 }}>
        <span className="icon">🏆</span>
        <h3>No numeric fields</h3>
        <p>Add a numeric field to track personal records.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {numFields.map(field => {
        const pr = prs.find(p => p.fieldId === field.id)
        return (
          <div key={field.id} style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{field.label}</div>
              {pr && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  {formatDate(pr.achievedAt?.split('T')[0])}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              {pr ? (
                <>
                  <span style={{ fontSize: 22, fontWeight: 900, color: 'var(--yellow)' }}>
                    {pr.value}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 4 }}>PR</span>
                </>
              ) : (
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>No record yet</span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import db from '../../db/db'
import RoutineTile from './RoutineTile'
import ProjectTile from './ProjectTile'
import ContainerTile from './ContainerTile'

export default function SubRoutineSection({ routineId, onAchievements }) {
  const children = useLiveQuery(
    () => db.routines.where('parentId').equals(routineId).sortBy('createdAt'),
    [routineId]
  ) || []

  if (!children.length) return null

  return (
    <div>
      <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 14, letterSpacing: '-0.01em' }}>
        Sub-routines
      </h3>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: 14,
      }}>
        {children.map(r => {
          if (r.loggable === false) return <ContainerTile key={r.id} routine={r} />
          if (r.type === 'project') return <ProjectTile key={r.id} routine={r} />
          return <RoutineTile key={r.id} routine={r} onAchievements={onAchievements} />
        })}
      </div>
    </div>
  )
}

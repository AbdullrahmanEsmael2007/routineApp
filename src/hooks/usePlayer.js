import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'

export function usePlayer() {
  return useLiveQuery(() => db.playerProfile.get('player'), [])
}

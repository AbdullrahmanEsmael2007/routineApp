import { useState } from 'react'

const CATEGORIES = {
  '💪 Fitness':    ['💪','🏃','🧘','🏋️','🚴','🏊','⛹️','🤸','🧗','🥊','🤼','🏇','🤺','🎽','👟','🥋'],
  '📚 Study':      ['📚','📖','✏️','📝','🔬','🔭','🧪','🧫','💻','🖥️','📐','📏','🎓','🏫','🧠','💡'],
  '🎮 Hobbies':    ['🎮','🎨','🎵','🎸','🎹','🎤','🎭','🎬','🎲','♟️','🎯','🎻','🎺','🥁','📸','🎪'],
  '🍎 Food':       ['🍎','🥗','🥦','🍕','🍔','🌮','🥤','☕','🍵','🍺','🥑','🍳','🥗','🍇','🍓','🍌'],
  '🌿 Nature':     ['🌿','🌱','🌸','🌺','🌻','🌙','⭐','🔥','💧','🌊','🌲','🌼','☀️','🌈','❄️','🍃'],
  '❤️ Wellness':   ['❤️','💚','💙','💜','🧡','💛','🩺','💊','🛁','😴','🧘','🌡️','🫀','🫁','🧬','🩸'],
  '🏠 Life':       ['🏠','🚗','✈️','💰','💳','📱','🔑','🛒','👕','👗','💄','🪴','🐕','🐈','👶','🤝'],
  '🏆 Goals':      ['🏆','🥇','🎖️','🏅','💯','⚡','✨','💫','🌟','💥','🎯','🔑','📈','🚀','💎','🗝️'],
  '⚙️ Work':       ['⚙️','🔧','🔨','💼','📊','📋','📌','📎','🖊️','📧','📞','🖨️','💹','📉','📈','🗂️'],
  '😊 Mood':       ['😊','😄','🥳','😎','🤔','😴','😤','🥺','😍','🤩','😌','🧐','😂','🥰','🤗','😇'],
}

export default function EmojiPicker({ value, onChange }) {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState(Object.keys(CATEGORIES)[0])

  const allEmojis = Object.values(CATEGORIES).flat()
  const filtered = search
    ? allEmojis.filter(() => true) // show all when searching (no text labels to filter by)
    : CATEGORIES[activeCategory] || []

  const display = search
    ? allEmojis.filter((_, i) => true) // simplification: just show active category when no search
    : filtered

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border-bright)',
      borderRadius: 'var(--radius)',
      overflow: 'hidden',
      width: 320,
    }}>
      {/* search */}
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}>
        <input
          className="input"
          placeholder="Search emoji…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ fontSize: 13 }}
          autoFocus
        />
      </div>

      {/* category tabs */}
      {!search && (
        <div style={{
          display: 'flex', overflowX: 'auto', gap: 2, padding: '6px 8px',
          borderBottom: '1px solid var(--border)',
          scrollbarWidth: 'none',
        }}>
          {Object.keys(CATEGORIES).map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 18, cursor: 'pointer',
                background: activeCategory === cat ? 'var(--purple-dim)' : 'transparent',
                outline: activeCategory === cat ? '1px solid rgba(139,92,246,0.4)' : 'none',
                flexShrink: 0,
              }}
              title={cat}
            >
              {cat.split(' ')[0]}
            </button>
          ))}
        </div>
      )}

      {/* grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(8, 1fr)',
        gap: 2,
        padding: 8,
        maxHeight: 200,
        overflowY: 'auto',
      }}>
        {(search
          ? allEmojis.filter((e, i, arr) => arr.indexOf(e) === i) // dedupe
          : CATEGORIES[activeCategory] || []
        ).map((emoji, i) => (
          <button
            key={i}
            onClick={() => onChange(emoji)}
            style={{
              fontSize: 20, width: '100%', aspectRatio: '1',
              border: 'none', borderRadius: 6, cursor: 'pointer',
              background: value === emoji ? 'var(--purple-dim)' : 'transparent',
              outline: value === emoji ? '2px solid var(--purple)' : 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'background 0.1s',
            }}
            onMouseEnter={e => { if (value !== emoji) e.currentTarget.style.background = 'rgba(255,255,255,0.08)' }}
            onMouseLeave={e => { if (value !== emoji) e.currentTarget.style.background = 'transparent' }}
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* current selection */}
      <div style={{
        padding: '8px 12px', borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{ fontSize: 24 }}>{value}</span>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Selected</span>
      </div>
    </div>
  )
}

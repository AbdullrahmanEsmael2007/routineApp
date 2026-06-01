import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useRoutines, saveRoutine, deleteRoutine } from '../hooks/useRoutine'
import { createTask, updateTask, deleteTask } from '../hooks/useTasks'
import { createGoal, updateGoal, deleteGoal } from '../hooks/useGoals'
import { submitEntry } from '../hooks/useEntries'
import { callOpenAI, executeTool } from '../utils/openaiClient'
import db, { applyRoutineDefaults } from '../db/db'

// ─── Sub-components ──────────────────────────────────────────────────────────

function UserBubble({ content }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <div style={{
        maxWidth: '75%',
        background: 'rgba(99,102,241,0.15)',
        border: '1px solid rgba(99,102,241,0.3)',
        borderRadius: '16px 16px 4px 16px',
        padding: '10px 14px',
        fontSize: 14,
        color: 'var(--text)',
        lineHeight: 1.5,
        whiteSpace: 'pre-wrap',
      }}>
        {content}
      </div>
    </div>
  )
}

function ToolResultCard({ toolName, summary, ok }) {
  return (
    <div style={{
      background: 'var(--card)',
      border: `1px solid ${ok ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)'}`,
      borderRadius: 'var(--radius-md)',
      padding: '10px 14px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute', top: 0, left: 0, bottom: 0, width: 3,
        background: ok ? '#22c55e' : '#ef4444',
      }} />
      <div style={{ paddingLeft: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span className="badge badge-gray" style={{ fontSize: 10, letterSpacing: '0.04em' }}>
            {toolName.replace(/_/g, ' ')}
          </span>
          {ok
            ? <span style={{ fontSize: 12, color: '#22c55e' }}>✓</span>
            : <span style={{ fontSize: 12, color: '#ef4444' }}>✗</span>}
        </div>
        <p style={{ fontSize: 13, color: ok ? 'var(--text)' : '#ef4444', margin: 0, lineHeight: 1.5 }}>
          {summary}
        </p>
      </div>
    </div>
  )
}

function TextBubble({ content }) {
  return (
    <div style={{
      maxWidth: '80%',
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: '4px 16px 16px 16px',
      padding: '10px 14px',
      fontSize: 14,
      color: 'var(--text)',
      lineHeight: 1.6,
      whiteSpace: 'pre-wrap',
    }}>
      {content}
    </div>
  )
}

function ThinkingBubble() {
  return (
    <div style={{ display: 'flex', gap: 5, padding: '12px 16px', alignItems: 'center' }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 7, height: 7,
          borderRadius: '50%',
          background: 'var(--text-muted)',
          animation: `thinkingDot 1.2s ease-in-out ${i * 0.2}s infinite`,
        }} />
      ))}
    </div>
  )
}

function AssistantMessage({ msg }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start', maxWidth: '85%' }}>
      {msg.content && <TextBubble content={msg.content} />}
      {(msg.toolResults || []).map((r, i) => (
        <ToolResultCard key={i} toolName={r.toolName} summary={r.summary} ok={r.ok} />
      ))}
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AI() {
  const routines = useRoutines()
  const [messages, setMessages] = useState([])
  const [displayMessages, setDisplayMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const scrollRef = useRef(null)
  const textareaRef = useRef(null)

  const apiKey = localStorage.getItem('openai_api_key')

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [displayMessages.length, loading])

  const hooks = { createTask, updateTask, deleteTask, createGoal, updateGoal, deleteGoal, submitEntry, saveRoutine, deleteRoutine }

  const MAX_ITERATIONS = 8

  const handleSubmit = async (e) => {
    e?.preventDefault()
    const text = input.trim()
    if (!text || loading) return

    setInput('')
    setError(null)
    setLoading(true)

    const userMsg = { role: 'user', content: text }
    let currentMessages = [...messages, userMsg]
    let currentRoutines = routines

    setDisplayMessages(prev => [...prev, { type: 'user', content: text }])

    try {
      for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
        const assistantMsg = await callOpenAI(currentMessages, currentRoutines, apiKey)

        // No tool calls → AI is done, show final text response
        if (!assistantMsg.tool_calls?.length) {
          if (assistantMsg.content) {
            setDisplayMessages(prev => [...prev, { type: 'assistant', content: assistantMsg.content, toolResults: [] }])
          }
          currentMessages = [...currentMessages, assistantMsg]
          break
        }

        // Execute every tool call in this iteration
        const toolResults = []
        const newApiMessages = [assistantMsg]

        for (const call of assistantMsg.tool_calls) {
          const args = JSON.parse(call.function.arguments)
          const result = await executeTool(call.function.name, args, hooks, currentRoutines)
          toolResults.push({ toolName: call.function.name, summary: result.ok ? result.summary : result.error, ok: result.ok })
          newApiMessages.push({
            role: 'tool',
            tool_call_id: call.id,
            content: result.ok ? result.summary : `Error: ${result.error}`,
          })
        }

        // Show this iteration's results immediately
        setDisplayMessages(prev => [...prev, { type: 'assistant', content: assistantMsg.content || null, toolResults }])
        currentMessages = [...currentMessages, ...newApiMessages]

        // Refresh routines from DB so the next iteration has updated context
        // (e.g. AI creates a routine in iter 1, can log/goal against it in iter 2)
        currentRoutines = (await db.routines.toArray()).map(applyRoutineDefaults)

        if (iter === MAX_ITERATIONS - 1) {
          setDisplayMessages(prev => [...prev, {
            type: 'assistant',
            content: `Reached the ${MAX_ITERATIONS}-step limit. Send another message to continue.`,
            toolResults: [],
          }])
        }
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setMessages(currentMessages)
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  // ── API key gate ───────────────────────────────────────────────────────────
  if (!apiKey) {
    return (
      <div style={{ padding: '24px 24px 48px', maxWidth: 760, margin: '0 auto' }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', letterSpacing: '-0.02em', marginBottom: 24 }}>
          🤖 AI Assistant
        </h1>
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔑</div>
          <h3 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>OpenAI API key required</h3>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 24, lineHeight: 1.6 }}>
            Add your OpenAI API key in Settings to start using the AI assistant.
          </p>
          <Link to="/settings" style={{ textDecoration: 'none' }}>
            <button className="btn btn-primary" onClick={() => localStorage.setItem('settings_tab_hint', 'ai')}>
              Go to Settings → AI tab
            </button>
          </Link>
        </div>
      </div>
    )
  }

  // ── Main chat UI ───────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @keyframes thinkingDot {
          0%, 60%, 100% { opacity: 0.2; transform: scale(0.85); }
          30% { opacity: 1; transform: scale(1.15); }
        }
      `}</style>

      <div style={{
        padding: '24px 24px 0',
        maxWidth: 760,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 80px)',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', letterSpacing: '-0.02em', margin: 0 }}>
              🤖 AI Assistant
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              Create tasks, log entries, set goals, or build routines with natural language
            </p>
          </div>
          {displayMessages.length > 0 && (
            <button
              className="btn btn-ghost"
              style={{ fontSize: 12 }}
              onClick={() => { setMessages([]); setDisplayMessages([]); setError(null) }}
            >
              Clear chat
            </button>
          )}
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            paddingBottom: 16,
          }}
        >
          {displayMessages.length === 0 && !loading && (
            <div style={{ margin: 'auto', textAlign: 'center', paddingBottom: 40 }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>💬</div>
              <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.8 }}>
                Try:<br />
                <em>"Create a task to review my notes by Friday"</em><br />
                <em>"Log that I ran 5km today"</em><br />
                <em>"Set a goal to read 150 pages by end of June"</em>
              </p>
            </div>
          )}

          {displayMessages.map((msg, i) =>
            msg.type === 'user'
              ? <UserBubble key={i} content={msg.content} />
              : <AssistantMessage key={i} msg={msg} />
          )}

          {loading && (
            <div style={{ display: 'flex', alignItems: 'flex-start' }}>
              <ThinkingBubble />
            </div>
          )}

          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 14px',
              fontSize: 13,
              color: '#ef4444',
            }}>
              {error}
            </div>
          )}
        </div>

        {/* Input */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, paddingBottom: 16 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <textarea
              ref={textareaRef}
              className="input"
              rows={2}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything… (Enter to send, Shift+Enter for new line)"
              style={{ flex: 1, resize: 'none', fontSize: 14, lineHeight: 1.5 }}
              disabled={loading}
            />
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={loading || !input.trim()}
              style={{ alignSelf: 'flex-end', height: 42 }}
            >
              {loading ? '…' : 'Send'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

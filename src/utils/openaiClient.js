import { today } from './dateUtils'

const NUMERIC_FIELD_TYPES = ['int', 'float', 'slider', 'computed']
const LOGGABLE_FIELD_TYPES = ['int', 'float', 'slider', 'string', 'long_text', 'boolean', 'date', 'time', 'duration']

export function buildSystemPrompt(routines) {
  const loggable = (routines || [])
    .filter(r => r.loggable !== false)
    .map(r => ({
      id: r.id,
      name: r.name,
      icon: r.icon || '',
      fields: (r.fields || [])
        .filter(f => LOGGABLE_FIELD_TYPES.includes(f.type))
        .map(f => ({ id: f.id, label: f.label, type: f.type })),
    }))

  const context = loggable.length > 0
    ? JSON.stringify(loggable, null, 2)
    : '(no routines yet — suggest creating one first)'

  return `You are an AI assistant embedded in a personal life tracker app called NewRoutines.
Today is ${today()}.

You can help users by calling the available tools to create, update, or delete tasks, goals, routines, and log entries.
You have full control: create new items, modify existing ones, or remove items the user no longer needs.
Always use tool calls for actions — never describe what you would do, just do it.
For informational questions (e.g. "what routines do I have?"), reply with plain text.

You operate in an agentic loop: after your tool calls are executed you will be called again with the results, and can continue taking actions. Use this to break complex requests into multiple steps.
When you have finished all actions, respond with a plain-text summary of everything you did. That plain-text response ends the loop.
When multiple items are requested in one step (e.g. "create three tasks"), call the tool multiple times in the same response.

The user's current routines (use exact IDs when calling tools):
${context}

Rules:
- For log_entry: use the exact routineId and fieldId from the list above. Match field types (int/float = numbers, boolean = true/false, string/long_text = text).
- For create_goal: only use numeric field types (int, float, slider). If the user names a non-numeric field, explain why it can't be tracked.
- For create_routine: generate a suitable emoji icon if not specified.
- Dates must be YYYY-MM-DD format.
- If a routine or field isn't found, say so clearly rather than guessing IDs.`
}

export const TOOL_SCHEMAS = [
  {
    type: 'function',
    function: {
      name: 'create_task',
      description: 'Create a new one-time standalone task with optional deadline, weight, and subtasks',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Task name' },
          deadline: { type: 'string', description: 'Due date in YYYY-MM-DD format, or omit if none' },
          weight: { type: 'number', description: 'Priority weight from 0.1 to 1.0 (e.g. 0.9 = takes most of a day, 0.3 = light task)' },
          subtasks: {
            type: 'array',
            description: 'Optional list of sub-items',
            items: {
              type: 'object',
              properties: { name: { type: 'string' } },
              required: ['name'],
            },
          },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_goal',
      description: 'Create a goal tied to a numeric field of an existing routine',
      parameters: {
        type: 'object',
        properties: {
          routineId: { type: 'string', description: 'UUID of the routine' },
          fieldId: { type: 'string', description: 'UUID of the numeric field to track (must be int, float, or slider type)' },
          name: { type: 'string', description: 'Goal name, e.g. "Read Atomic Habits"' },
          target: { type: 'number', description: 'The numeric target to reach' },
          aggregation: {
            type: 'string',
            enum: ['sum', 'max'],
            description: 'sum = cumulative total across all entries, max = best single entry value',
          },
          deadline: { type: 'string', description: 'Target completion date YYYY-MM-DD, or omit if none' },
        },
        required: ['routineId', 'fieldId', 'name', 'target'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'log_entry',
      description: 'Log a data entry for an existing routine',
      parameters: {
        type: 'object',
        properties: {
          routineId: { type: 'string', description: 'UUID of the routine to log' },
          values: {
            type: 'object',
            description: 'Key = fieldId (UUID), value = the logged value. Match the field type from the routine context.',
          },
          date: { type: 'string', description: 'Date to log for in YYYY-MM-DD format. Omit to use today.' },
        },
        required: ['routineId', 'values'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_routine',
      description: 'Create a new routine/tracker with custom fields',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Routine name' },
          icon: { type: 'string', description: 'A single emoji representing the routine' },
          color: { type: 'string', description: 'Hex color string like #10b981' },
          type: {
            type: 'string',
            enum: ['habit', 'log', 'project', 'metric'],
            description: 'habit = daily check-in, log = detailed entries, project = task list, metric = numeric tracking',
          },
          fields: {
            type: 'array',
            description: 'Fields to track in each entry',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string', description: 'Field display name' },
                type: {
                  type: 'string',
                  enum: ['int', 'float', 'string', 'long_text', 'boolean', 'slider', 'date', 'time', 'duration'],
                },
              },
              required: ['label', 'type'],
            },
          },
          subroutines: {
            type: 'array',
            description: 'Optional child routines nested under this one',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                icon: { type: 'string', description: 'A single emoji' },
                color: { type: 'string', description: 'Hex color like #10b981' },
                type: { type: 'string', enum: ['habit', 'log', 'project', 'metric'] },
                fields: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      type: { type: 'string', enum: ['int', 'float', 'string', 'long_text', 'boolean', 'slider', 'date', 'time', 'duration'] },
                    },
                    required: ['label', 'type'],
                  },
                },
              },
              required: ['name'],
            },
          },
        },
        required: ['name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_task',
      description: 'Update an existing task (name, deadline, weight, or fields)',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'UUID of the task to update' },
          name: { type: 'string', description: 'New task name (optional)' },
          deadline: { type: 'string', description: 'New deadline in YYYY-MM-DD format, or empty to remove (optional)' },
          weight: { type: 'number', description: 'New weight 0.1–1.0, or omit to remove (optional)' },
        },
        required: ['taskId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_task',
      description: 'Delete a task permanently',
      parameters: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'UUID of the task to delete' },
        },
        required: ['taskId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_goal',
      description: 'Update an existing goal (name, target, or deadline)',
      parameters: {
        type: 'object',
        properties: {
          goalId: { type: 'string', description: 'UUID of the goal to update' },
          name: { type: 'string', description: 'New goal name (optional)' },
          target: { type: 'number', description: 'New numeric target (optional)' },
          deadline: { type: 'string', description: 'New deadline in YYYY-MM-DD format, or empty to remove (optional)' },
        },
        required: ['goalId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_goal',
      description: 'Delete a goal permanently',
      parameters: {
        type: 'object',
        properties: {
          goalId: { type: 'string', description: 'UUID of the goal to delete' },
        },
        required: ['goalId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_routine',
      description: 'Delete a routine (habit/project) and all its associated data permanently',
      parameters: {
        type: 'object',
        properties: {
          routineId: { type: 'string', description: 'UUID of the routine to delete' },
        },
        required: ['routineId'],
      },
    },
  },
]

export async function callOpenAI(messages, routines, apiKey) {
  const systemMessage = { role: 'system', content: buildSystemPrompt(routines) }
  const body = {
    model: 'gpt-4o',
    tools: TOOL_SCHEMAS,
    tool_choice: 'auto',
    messages: [systemMessage, ...messages],
  }

  let res
  try {
    res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Network error — check your internet connection.')
  }

  if (res.status === 401) throw new Error('Invalid API key — check Settings → AI.')
  if (res.status === 429) throw new Error('Rate limit reached — wait a moment and try again.')
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`OpenAI error ${res.status}${text ? ': ' + text.slice(0, 120) : ''}`)
  }

  const data = await res.json()
  return data.choices[0].message
}

// hooks: { createTask, updateTask, deleteTask, createGoal, updateGoal, deleteGoal, submitEntry, saveRoutine, deleteRoutine }
// routinesRef: the live routines array (for ID validation)
export async function executeTool(toolName, args, hooks, routines = []) {
  try {
    if (toolName === 'create_task') {
      await hooks.createTask({
        name: args.name,
        subtasks: args.subtasks || [],
        deadline: args.deadline || null,
        weight: args.weight != null ? Number(args.weight) : null,
      })
      const parts = [`Created task "${args.name}"`]
      if (args.deadline) parts.push(`due ${args.deadline}`)
      if (args.weight != null) parts.push(`weight ${args.weight}`)
      if (args.subtasks?.length) parts.push(`with ${args.subtasks.length} subtask${args.subtasks.length > 1 ? 's' : ''}`)
      return { ok: true, summary: parts.join(' · ') }
    }

    if (toolName === 'create_goal') {
      const routine = routines.find(r => r.id === args.routineId)
      if (!routine) return { ok: false, error: `Routine not found (id: ${args.routineId}). Check that the routine exists.` }
      const field = (routine.fields || []).find(f => f.id === args.fieldId)
      if (!field) return { ok: false, error: `Field not found (id: ${args.fieldId}) in routine "${routine.name}".` }
      if (!NUMERIC_FIELD_TYPES.includes(field.type)) {
        return { ok: false, error: `Field "${field.label}" is type "${field.type}" — goals require a numeric field (int, float, or slider).` }
      }
      await hooks.createGoal({
        routineId: args.routineId,
        fieldId: args.fieldId,
        name: args.name,
        target: Number(args.target),
        aggregation: args.aggregation || 'sum',
        deadline: args.deadline || null,
      })
      return { ok: true, summary: `Created goal "${args.name}" — target ${args.target} ${field.label} in ${routine.name}${args.deadline ? ` by ${args.deadline}` : ''}` }
    }

    if (toolName === 'log_entry') {
      const routine = routines.find(r => r.id === args.routineId)
      if (!routine) return { ok: false, error: `Routine not found (id: ${args.routineId}).` }
      await hooks.submitEntry(args.routineId, args.values || {}, { date: args.date || undefined })
      const fieldLabels = Object.keys(args.values || {}).map(fid => {
        const f = (routine.fields || []).find(f => f.id === fid)
        const val = args.values[fid]
        return f ? `${f.label}: ${val}` : `${fid}: ${val}`
      })
      return { ok: true, summary: `Logged entry for ${routine.icon || ''} ${routine.name}${args.date ? ` on ${args.date}` : ' (today)'}${fieldLabels.length ? ' — ' + fieldLabels.join(', ') : ''}` }
    }

    if (toolName === 'create_routine') {
      const fields = (args.fields || []).map(f => ({
        id: crypto.randomUUID(),
        label: f.label,
        type: f.type,
        visibility: { form: true, tile: true, history: true, export: true },
        conditional: null,
      }))
      const routine = {
        id: crypto.randomUUID(),
        name: args.name,
        icon: args.icon || '📋',
        color: args.color || '#6366f1',
        type: args.type || 'log',
        fields,
        loggable: true,
        order: Date.now(),
        visibility: { dashboard: true, parent: true, compare: true, log: true },
        parentId: null,
        createdAt: new Date().toISOString(),
      }
      await hooks.saveRoutine(routine)

      const children = args.subroutines || []
      for (let i = 0; i < children.length; i++) {
        const c = children[i]
        const childFields = (c.fields || []).map(f => ({
          id: crypto.randomUUID(),
          label: f.label,
          type: f.type,
          visibility: { form: true, tile: true, history: true, export: true },
          conditional: null,
        }))
        await hooks.saveRoutine({
          id: crypto.randomUUID(),
          name: c.name,
          icon: c.icon || routine.icon,
          color: c.color || routine.color,
          type: c.type || routine.type,
          fields: childFields,
          loggable: true,
          order: Date.now() + i + 1,
          visibility: { dashboard: true, parent: true, compare: true, log: true },
          parentId: routine.id,
          createdAt: new Date().toISOString(),
        })
      }

      const childSummary = children.length ? ` + ${children.length} sub-routine${children.length > 1 ? 's' : ''}: ${children.map(c => c.name).join(', ')}` : ''
      return { ok: true, summary: `Created routine ${routine.icon} ${routine.name}${fields.length ? ` with fields: ${fields.map(f => f.label).join(', ')}` : ''}${childSummary}` }
    }

    if (toolName === 'update_task') {
      if (!hooks.updateTask) return { ok: false, error: 'Update task not available' }
      const updates = {}
      if (args.name !== undefined) updates.name = args.name.trim()
      if (args.deadline !== undefined) updates.deadline = args.deadline || null
      if (args.weight !== undefined) updates.weight = args.weight != null ? Number(args.weight) : null
      await hooks.updateTask(args.taskId, updates)
      const parts = ['Updated task']
      if (args.name) parts.push(`name to "${args.name}"`)
      if (args.deadline !== undefined) parts.push(`deadline to ${args.deadline || 'none'}`)
      if (args.weight !== undefined) parts.push(`weight to ${args.weight || 'none'}`)
      return { ok: true, summary: parts.join(' · ') }
    }

    if (toolName === 'delete_task') {
      if (!hooks.deleteTask) return { ok: false, error: 'Delete task not available' }
      await hooks.deleteTask(args.taskId)
      return { ok: true, summary: `Deleted task` }
    }

    if (toolName === 'update_goal') {
      if (!hooks.updateGoal) return { ok: false, error: 'Update goal not available' }
      const updates = {}
      if (args.name !== undefined) updates.name = args.name.trim()
      if (args.target !== undefined) updates.target = Number(args.target)
      if (args.deadline !== undefined) updates.deadline = args.deadline || null
      await hooks.updateGoal(args.goalId, updates)
      const parts = ['Updated goal']
      if (args.name) parts.push(`name to "${args.name}"`)
      if (args.target !== undefined) parts.push(`target to ${args.target}`)
      if (args.deadline !== undefined) parts.push(`deadline to ${args.deadline || 'none'}`)
      return { ok: true, summary: parts.join(' · ') }
    }

    if (toolName === 'delete_goal') {
      if (!hooks.deleteGoal) return { ok: false, error: 'Delete goal not available' }
      await hooks.deleteGoal(args.goalId)
      return { ok: true, summary: `Deleted goal` }
    }

    if (toolName === 'delete_routine') {
      if (!hooks.deleteRoutine) return { ok: false, error: 'Delete routine not available' }
      const routine = routines.find(r => r.id === args.routineId)
      if (!routine) return { ok: false, error: `Routine not found (id: ${args.routineId})` }
      await hooks.deleteRoutine(args.routineId)
      return { ok: true, summary: `Deleted routine "${routine.name}"` }
    }

    return { ok: false, error: `Unknown tool: ${toolName}` }
  } catch (err) {
    return { ok: false, error: err?.message || String(err) }
  }
}

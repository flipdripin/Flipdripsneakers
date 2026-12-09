import { supabase } from './supabase'

// Anonymous id for this browser, so guest activity can be linked up later.
const SESSION_KEY = 'fd.session'
export const sessionId = (() => {
  try {
    let id = localStorage.getItem(SESSION_KEY)
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(SESSION_KEY, id) }
    return id
  } catch { return null }
})()

let currentUserId = null
export const setTrackedUser = (id) => { currentUserId = id || null }

// Batches events and sends them every couple of seconds (and when the tab is hidden).
let queue = []
let timer = null
const flush = () => {
  clearTimeout(timer); timer = null
  if (!supabase || !queue.length) return
  const rows = queue; queue = []
  supabase.from('activity_log').insert(rows).then(({ error }) => error && console.warn('[track]', error.message))
}

export function track(event, data = {}) {
  if (!supabase) return
  queue.push({ event, data, path: location.pathname + location.search, session_id: sessionId, user_id: currentUserId })
  if (queue.length >= 20) flush()
  else if (!timer) timer = setTimeout(flush, 2000)
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush())

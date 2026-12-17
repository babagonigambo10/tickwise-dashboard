import { createClient } from '@supabase/supabase-js'

const MAX_MINUTES = 7 * 24 * 60

async function serviceUp(env) {
  if (!env.ORCHESTRATOR_URL) return false
  try {
    const res = await fetch(`${env.ORCHESTRATOR_URL}/health`, { signal: AbortSignal.timeout(8000) })
    return res.ok
  } catch {
    return false
  }
}

export function makeHandler(admin, env) {
  return async function handler(req, res) {
    res.setHeader?.('Cache-Control', 'no-store')
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ detail: 'Method not allowed' })

    const token = (req.headers.authorization || '').replace('Bearer ', '')
    const { data, error } = await admin.auth.getUser(token)
    // Anyone who is not the founder gets the same answer as a missing page.
    if (error || !data?.user || !env.FOUNDER_USER_ID || data.user.id !== env.FOUNDER_USER_ID) {
      return res.status(404).json({ detail: 'Not found' })
    }

    const current = await admin.from('system_state').select('paused,paused_until').eq('id', 1).single()
    if (current.error) return res.status(503).json({ detail: 'Could not read pause state' })

    if (req.method === 'POST') {
      const { action, minutes } = req.body || {}
      const timed = minutes !== undefined && minutes !== null && minutes !== ''
      if (timed && !(Number.isInteger(Number(minutes)) && Number(minutes) >= 1 && Number(minutes) <= MAX_MINUTES)) {
        return res.status(400).json({ detail: 'Minutes must be between 1 and 10080' })
      }
      const later = (from) => new Date(from + Number(minutes) * 60000).toISOString()
      const until = current.data.paused_until ? Date.parse(current.data.paused_until) : null
      let next
      if (action === 'pause') next = { paused: true, paused_until: timed ? later(Date.now()) : null }
      else if (action === 'resume') next = { paused: false, paused_until: null }
      else if (action === 'extend') {
        if (!timed || !current.data.paused || !until) {
          return res.status(409).json({ detail: 'Only an active timed pause can be extended' })
        }
        next = { paused: true, paused_until: later(Math.max(until, Date.now())) }
      } else return res.status(400).json({ detail: 'Unknown action' })

      const saved = await admin.from('system_state').update(next).eq('id', 1)
      if (saved.error) return res.status(503).json({ detail: 'Could not save pause state' })
      if (action !== 'resume') return res.status(200).json({ state: next })
      return res.status(200).json({ state: next, serviceUp: await serviceUp(env) })
    }

    const coins = await admin.from('traded_coins').select('symbol,exchange,name,networks,first_seen')
      .order('first_seen', { ascending: false })
    const orders = await admin.from('bot_orders').select('user_id,symbol,exchange,state').neq('state', 'closed')
    if (coins.error || orders.error) return res.status(503).json({ detail: 'Could not load data' })

    const attention = []
    for (const order of orders.data) {
      const found = await admin.auth.admin.getUserById(order.user_id)
      attention.push({
        client: found.data?.user?.email || order.user_id,
        symbol: order.symbol, exchange: order.exchange, state: order.state,
      })
    }
    return res.status(200).json({ state: current.data, coins: coins.data, attention })
  }
}

let handler
export default async function founder(req, res) {
  handler ||= makeHandler(
    createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY),
    process.env
  )
  return handler(req, res)
}

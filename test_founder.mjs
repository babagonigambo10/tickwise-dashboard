import assert from 'node:assert/strict'
import { makeHandler } from './api/founder.js'
import { isPaused, viewFor } from './src/pauseState.js'

const state = { paused: false, paused_until: null }
const admin = {
  auth: {
    getUser: async (t) => t ? { data: { user: { id: t } } } : { data: {}, error: {} },
    admin: { getUserById: async () => ({ data: { user: { email: 'client@example.com' } } }) },
  },
  from(table) {
    const rows = table === 'system_state' ? state : table === 'bot_orders'
      ? [{ user_id: 'u1', symbol: 'A/USDT', exchange: 'mexc', state: 'unknown' }] : []
    const q = {
      select: () => q, eq: () => q, neq: () => q, order: () => q,
      single: () => q,
      update: (next) => { Object.assign(state, next); return q },
      then: (done) => done({ data: rows, error: null }),
    }
    return q
  },
}
const handler = makeHandler(admin, { FOUNDER_USER_ID: 'boss' })
async function send(token, method = 'GET', body) {
  const res = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await handler({ method, body, headers: { authorization: token ? `Bearer ${token}` : '' } }, res)
  return res
}

assert.equal((await send('')).code, 404)
assert.equal((await send('client')).code, 404)
assert.equal((await send('client', 'POST', { action: 'pause' })).code, 404)
assert.equal(state.paused, false)
assert.equal((await makeHandlerCheck()).code, 404)
assert.equal((await send('boss', 'POST', { action: 'extend', minutes: 5 })).code, 409)
assert.equal((await send('boss', 'POST', { action: 'pause', minutes: -1 })).code, 400)
assert.equal((await send('boss', 'POST', { action: 'pause', minutes: 10 })).code, 200)
const first = Date.parse(state.paused_until)
assert.equal((await send('boss', 'POST', { action: 'extend', minutes: 5 })).code, 200)
assert.equal(Date.parse(state.paused_until) - first, 300000)
// An overdue pause can still be extended, from now rather than the old time.
state.paused_until = new Date(Date.now() - 60000).toISOString()
assert.equal(isPaused(state), true)
assert.equal((await send('boss', 'POST', { action: 'extend', minutes: 5 })).code, 200)
assert.ok(Date.parse(state.paused_until) > Date.now() + 290000)
const resumed = await send('boss', 'POST', { action: 'resume' })
assert.equal(resumed.code, 200)
assert.equal(resumed.body.serviceUp, false) // no ORCHESTRATOR_URL in this test
assert.equal(isPaused(state), false)
assert.equal((await send('boss')).body.attention[0].client, 'client@example.com')
assert.equal(viewFor({ founder: false, paused: true, unresolved: false }), 'paused')
assert.equal(viewFor({ founder: false, paused: true, unresolved: true }), 'dashboard')
assert.equal(viewFor({ founder: true, paused: true, unresolved: false }), 'founder')
console.log('dashboard checks passed')

async function makeHandlerCheck() {
  const res = { setHeader() {}, status(c) { this.code = c; return this }, json() { return this } }
  await makeHandler(admin, {})({ method: 'GET', headers: { authorization: 'Bearer boss' } }, res)
  return res
}

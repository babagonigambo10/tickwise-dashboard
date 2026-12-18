import assert from 'node:assert/strict'
import { makeHandler } from './api/founder.js'

const admin = {
  auth: { getUser: async (t) => t ? { data: { user: { id: t } } } : { data: {}, error: {} } },
  from(table) {
    const q = { select: () => q, order: () => q, then: (done) => done({ data: [{ symbol: 'A/USDT' }], error: null }) }
    assert.equal(table, 'traded_coins')
    return q
  },
}
async function send(env, token, method = 'GET') {
  const res = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
  await makeHandler(admin, env)({ method, headers: { authorization: token ? `Bearer ${token}` : '' } }, res)
  return res
}
const env = { FOUNDER_USER_ID: 'boss' }
assert.equal((await send(env, '')).code, 404)
assert.equal((await send(env, 'client')).code, 404)
assert.equal((await send({}, 'boss')).code, 404)
assert.equal((await send(env, 'boss', 'POST')).code, 405)
const ok = await send(env, 'boss')
assert.equal(ok.code, 200); assert.deepEqual(Object.keys(ok.body), ['coins'])
console.log('coins page checks passed')

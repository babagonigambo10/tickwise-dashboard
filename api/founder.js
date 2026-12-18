import { createClient } from '@supabase/supabase-js'

export function makeHandler(admin, env) {
  return async function handler(req, res) {
    res.setHeader?.('Cache-Control', 'no-store')
    if (req.method !== 'GET') return res.status(405).json({ detail: 'Method not allowed' })

    const token = (req.headers.authorization || '').replace('Bearer ', '')
    const { data, error } = await admin.auth.getUser(token)
    // Anyone who is not the founder gets the same answer as a missing page.
    if (error || !data?.user || !env.FOUNDER_USER_ID || data.user.id !== env.FOUNDER_USER_ID) {
      return res.status(404).json({ detail: 'Not found' })
    }

    const coins = await admin.from('traded_coins').select('symbol,exchange,name,networks,first_seen')
      .order('first_seen', { ascending: false })
    if (coins.error) return res.status(503).json({ detail: 'Could not load coins' })
    return res.status(200).json({ coins: coins.data })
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

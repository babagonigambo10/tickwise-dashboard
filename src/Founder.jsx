import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

async function loadCoins() {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch('/api/founder', { headers: { Authorization: `Bearer ${session.access_token}` } })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.detail || 'Request failed')
  return json.coins
}

export default function Founder({ brand }) {
  const [coins, setCoins] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = () => loadCoins().then((c) => { setCoins(c); setError('') }).catch((e) => setError(e.message))
    load()
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [])

  return (
    <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {brand}
      {error && <p className="text-fall text-sm font-mono">{error}</p>}
      <h2 className="font-display text-lg">Coins</h2>
      {coins === null ? <p className="text-mute">Loading</p> : (
        <section className="space-y-4">
          {coins.length === 0 && <p className="text-mute">No coins recorded yet</p>}
          {coins.map((c) => (
            <div key={`${c.exchange}:${c.symbol}`} className="border border-line rounded-md p-3 font-mono text-sm break-all">
              <p>{c.symbol} ({c.name || 'Not available'}) on {c.exchange}</p>
              {!c.networks?.length && <p className="text-mute">Network and contract: Not available</p>}
              {c.networks?.map((n, i) => <p key={i}>{n.network}: {n.contract}</p>)}
            </div>
          ))}
        </section>
      )}
    </main>
  )
}

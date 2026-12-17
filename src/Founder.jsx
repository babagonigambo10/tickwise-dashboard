import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { isPaused } from './pauseState'

async function call(body) {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch('/api/founder', {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.detail || 'Request failed')
  return json
}

export default function Founder({ brand }) {
  const [data, setData] = useState(null)
  const [minutes, setMinutes] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const load = () => call().then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  useEffect(() => {
    load()
    const timer = setInterval(load, 10000)
    return () => clearInterval(timer)
  }, [])

  async function act(action) {
    setBusy(true)
    try {
      setNotice('')
      const out = await call({ action, minutes: action === 'resume' ? undefined : minutes })
      if (action === 'resume') {
        setNotice(out.serviceUp ? 'Resumed. The trading service is responding.'
          : 'Resumed, but the trading service did not respond. Check it now.')
      }
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const paused = data && isPaused(data.state)
  const until = data?.state.paused_until
  const overdue = paused && until && Date.parse(until) <= Date.now()

  return (
    <main className="max-w-5xl mx-auto px-4 py-6 space-y-8">
      {brand}
      {error && <p className="text-fall text-sm font-mono">{error}</p>}
      {!data ? <p className="text-mute">Loading</p> : (
        <>
          <section className="space-y-3">
            <h2 className="font-display text-lg">
              {paused ? (until ? `Paused until ${new Date(until).toLocaleString()}` : 'Paused until you resume') : 'Running'}
            </h2>
            {overdue && (
              <p className="text-ember text-sm" role="alert">
                The expected time has passed. Still paused until every order is confirmed closed, or you resume.
              </p>
            )}
            {notice && <p className="text-sm" role="status">{notice}</p>}
            <input className="input" inputMode="numeric" value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder="Minutes (leave empty to pause until resumed)" />
            <div className="flex flex-wrap gap-3">
              <button className="btn-stop" disabled={busy} onClick={() => act('pause')}>Pause</button>
              <button className="btn-secondary" disabled={busy || !paused || !until || !minutes}
                onClick={() => act('extend')}>Extend</button>
              <button className="btn-primary" disabled={busy || !paused} onClick={() => act('resume')}>Resume now</button>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg">Orders not confirmed closed</h2>
            <p className="text-mute text-sm">Includes orders of bots that are running now.</p>
            {data.attention.length === 0 && <p className="text-mute">None</p>}
            {data.attention.map((o, i) => (
              <p key={i} className="font-mono text-sm break-words">{o.client} | {o.symbol} | {o.exchange} | {o.state}</p>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-lg">Coins</h2>
            {data.coins.length === 0 && <p className="text-mute">No coins recorded yet</p>}
            {data.coins.map((c) => (
              <div key={`${c.exchange}:${c.symbol}`} className="border border-line rounded-md p-3 font-mono text-sm break-all">
                <p>{c.symbol} ({c.name || 'Not available'}) on {c.exchange}</p>
                {!c.networks?.length && <p className="text-mute">Network and contract: Not available</p>}
                {c.networks?.map((n, i) => <p key={i}>{n.network}: {n.contract}</p>)}
              </div>
            ))}
          </section>
        </>
      )}
    </main>
  )
}

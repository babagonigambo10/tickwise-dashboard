import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { isPaused, viewFor } from './pauseState'
import Founder from './Founder'

export default function PauseGate({ session, brand, children }) {
  const [status, setStatus] = useState(null)
  const [founder, setFounder] = useState(null)
  const [adminOpen, setAdminOpen] = useState(true)
  const userId = session.user.id

  useEffect(() => {
    let live = true
    setFounder(null)
    fetch('/api/founder', { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then((res) => live && setFounder(res.ok))
      .catch(() => live && setFounder(false))
    return () => { live = false }
  }, [userId])

  useEffect(() => {
    let live = true
    async function check() {
      const [state, orders] = await Promise.all([
        supabase.from('system_state').select('paused,paused_until').eq('id', 1).maybeSingle(),
        supabase.from('bot_orders').select('id').eq('user_id', userId).neq('state', 'closed').limit(1),
      ])
      if (!live) return
      // The backend enforces the pause, so a failed read keeps the last view.
      setStatus((previous) => state.error
        ? previous || { paused: false, unresolved: false }
        : { paused: isPaused(state.data), unresolved: Boolean(orders.error || orders.data?.length) })
    }
    check()
    const timer = setInterval(check, 10000)
    return () => { live = false; clearInterval(timer) }
  }, [userId])

  if (status === null || founder === null) return <div className="min-h-screen" aria-busy="true" />

  const view = viewFor({ founder, ...status })
  if (view === 'paused') {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 text-center">
        {brand}
        <h1 className="font-display text-xl" role="status">Something went wrong</h1>
      </main>
    )
  }
  if (view === 'founder') {
    return (
      <>
        <div className="max-w-5xl mx-auto px-4 pt-3 flex justify-end">
          <button className="btn-secondary" onClick={() => setAdminOpen(!adminOpen)}>
            {adminOpen ? 'My dashboard' : 'Admin'}
          </button>
        </div>
        {adminOpen ? <Founder brand={brand} /> : children}
      </>
    )
  }
  return children
}

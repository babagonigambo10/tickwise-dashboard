import { useEffect, useState } from 'react'
import Founder from './Founder'

// Everyone gets the normal dashboard. Only the founder account also gets a coins page.
export default function FounderGate({ session, brand, children }) {
  const [founder, setFounder] = useState(false)
  const [showCoins, setShowCoins] = useState(true)

  useEffect(() => {
    let live = true
    setFounder(false)
    fetch('/api/founder', { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then((res) => live && setFounder(res.ok))
      .catch(() => {})
    return () => { live = false }
  }, [session.user.id])

  if (!founder) return children
  return (
    <>
      <div className="max-w-5xl mx-auto px-4 pt-3 flex justify-end">
        <button className="btn-secondary" onClick={() => setShowCoins(!showCoins)}>
          {showCoins ? 'My dashboard' : 'Coins'}
        </button>
      </div>
      {showCoins ? <Founder brand={brand} /> : children}
    </>
  )
}

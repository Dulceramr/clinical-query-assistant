import { useEffect, useState } from 'react'

const SLOW_AFTER_MS = 5000

/** "Validating…", plus an explanation if the server takes long (free hosting sleeps when idle). */
export default function LoadingMessage() {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <p role="status" className="text-sm text-slate-500">
      Validating…
      {slow && ' The server may be waking up after being idle. This can take up to a minute.'}
    </p>
  )
}

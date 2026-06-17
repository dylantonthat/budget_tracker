import { useCallback, useRef, useState } from 'react'

export function useSaveFeedback(durationMs = 1500) {
  const [saved, setSaved] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const triggerSaved = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setSaved(true)
    timerRef.current = setTimeout(() => setSaved(false), durationMs)
  }, [durationMs])

  return { saved, triggerSaved }
}

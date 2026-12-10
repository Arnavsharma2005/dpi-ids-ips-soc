import { useCallback, useEffect, useEffectEvent, useState } from "react"

interface ApiResource<T> {
  data: T | null
  /** True from the moment a request starts until it settles. */
  loading: boolean
  error: string | null
  /** Refetch with the current inputs (e.g. a Refresh button, or after a write). */
  reload: () => void
}

/**
 * Fetch once on mount, again whenever `key` changes, and on `reload()`.
 *
 * `loading` is derived (requested id vs settled id) rather than set inside the
 * effect, and responses for superseded requests are dropped, so switching a
 * filter quickly can never show results for the previous filter.
 */
export function useApiResource<T>(fetcher: () => Promise<T>, fallbackError: string, key = ""): ApiResource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [settledId, setSettledId] = useState<string | null>(null)
  const requestId = `${key}#${reloadCount}`

  // Reads the latest fetcher (and whatever props/state it closes over) without
  // making the effect re-run on every render.
  const runFetch = useEffectEvent(fetcher)

  useEffect(() => {
    let superseded = false
    runFetch()
      .then((result) => {
        if (superseded) return
        setData(result)
        setError(null)
      })
      .catch((err: unknown) => {
        if (superseded) return
        setError(err instanceof Error && err.message ? err.message : fallbackError)
      })
      .finally(() => {
        if (!superseded) setSettledId(requestId)
      })
    return () => {
      superseded = true
    }
  }, [requestId, fallbackError])

  const reload = useCallback(() => setReloadCount((n) => n + 1), [])

  return { data, loading: settledId !== requestId, error, reload }
}

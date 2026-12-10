import { createContext, useContext } from "react"
import type { WebSocketStatus } from "../services/websocket"
import type { SystemStatusEventData, TrafficUpdateEventData, AlertItem } from "../services/api/types"

// Kept out of SecurityContext.tsx so that file exports only a component,
// which React Fast Refresh needs to hot-swap it without a full reload.

export interface SecurityContextValue {
  wsStatus: WebSocketStatus
  latestSystemStatus: SystemStatusEventData | null
  latestTraffic: TrafficUpdateEventData | null
  liveAlerts: AlertItem[]
  clearLiveAlerts: () => void
  adminApiKey: string | null
  setAdminApiKey: (key: string | null) => void
  /** Whether BLOCK verdicts are dropped at the host firewall: live feed first, REST stats until it arrives. */
  blockingEnforced: boolean | undefined
}

export const SecurityContext = createContext<SecurityContextValue | null>(null)

export const useSecurityContext = (): SecurityContextValue => {
  const ctx = useContext(SecurityContext)
  if (!ctx) {
    throw new Error("useSecurityContext must be used within a SecurityProvider")
  }
  return ctx
}

/**
 * Whether BLOCK verdicts are actually dropped at the host firewall, from the
 * live feed, or from REST stats before the feed starts. Undefined until either answers.
 */
export function useBlockingEnforced(): boolean | undefined {
  return useSecurityContext().blockingEnforced
}

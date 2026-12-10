import React from "react"

interface LoadingStateProps {
  message?: string
}

export const LoadingState: React.FC<LoadingStateProps> = ({ message = "Loading…" }) => {
  return (
    <p role="status" className="border-y border-rule-soft py-6 text-[13px] text-ink-muted">
      {message}
    </p>
  )
}

export { formatBytes } from "./cn"

const CATEGORY_NAMES: Record<string, string> = {
  SQL_INJECTION: "SQL injection",
  XSS: "Cross-site scripting",
  PATH_TRAVERSAL: "Path traversal",
  COMMAND_INJECTION: "Command injection",
  DNS_TUNNELING: "DNS tunnelling",
  PORT_SCAN: "Port scan",
  SYN_SCAN: "SYN scan",
  SYN_FLOOD: "SYN flood",
  MALICIOUS_IP: "Known-bad IP",
  MALICIOUS_DOMAIN: "Known-bad domain",
  SIGNATURE_MATCH: "Signature match",
  EVASION_TECHNIQUE: "Evasion attempt",
  ML_CLASSIFICATION: "ML classifier",
  ML_ANOMALY: "ML anomaly",
}

/** "PATH_TRAVERSAL" -> "Path traversal"; unknown codes fall back to sentence case. */
export function humanizeCategory(code: string): string {
  if (CATEGORY_NAMES[code]) return CATEGORY_NAMES[code]
  const s = code.replace(/_/g, " ").toLowerCase()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

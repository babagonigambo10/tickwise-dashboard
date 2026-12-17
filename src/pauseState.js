// The database flag is the authority. An expired timer stays paused until the
// orchestrator confirms every tracked order is closed and clears it.
export function isPaused(row) {
  return Boolean(row?.paused)
}

// What a signed-in user sees. A client with an unconfirmed order keeps the
// normal dashboard so Stop and Cancel stay available.
export function viewFor({ founder, paused, unresolved }) {
  if (founder) return 'founder'
  if (paused && !unresolved) return 'paused'
  return 'dashboard'
}

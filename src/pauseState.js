export function isPaused(row, now = Date.now()) {
  if (!row || !row.paused) return false
  return !row.paused_until || Date.parse(row.paused_until) > now
}

// What a signed-in user sees. A client with an unconfirmed order keeps the
// normal dashboard so Stop and Cancel stay available.
export function viewFor({ founder, paused, unresolved }) {
  if (founder) return 'founder'
  if (paused && !unresolved) return 'paused'
  return 'dashboard'
}

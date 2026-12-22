import type { ReelEntry } from './reel'

// Whether a visitor would see this entry on the homepage ring. Shared by the ring and by the
// admin checks, so a list that would leave the homepage empty cannot be saved.
export function isVisible(entry: ReelEntry): boolean {
  if ('slot' in entry) return false
  return 'project' in entry || Boolean(entry.image || entry.art || entry.href)
}

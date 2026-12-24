// fplAPI stores a new league's latest gameweek in about a minute, and its CDN keeps a
// pending answer for 10 seconds.
export const REFRESH_MS = 12_000;
// About 3 minutes.
export const MAX_REFRESHES = 15;

export const MOVES_DELAYED =
  "We're fetching this league's moves. Check back within the hour.";

// The message while the page refreshes itself, then once it has stopped.
export function pendingNotice(refreshes: number): string {
  return refreshes < MAX_REFRESHES
    ? "We're fetching this league's moves. They'll show here in about a minute."
    : MOVES_DELAYED;
}

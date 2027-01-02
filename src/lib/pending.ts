import type { LeagueActivity } from "@/lib/activity";

// fplAPI stores a new league's latest gameweek in about a minute, and its CDN keeps a
// pending answer for 10 seconds.
export const CHECK_MS = 12_000;
// About 3 minutes.
export const MAX_CHECKS = 15;

export const MOVES_DELAYED =
  "We're fetching this league's moves. Check back within the hour.";

// The message while the page checks for moves, then once it has stopped.
export function pendingNotice(checks: number): string {
  return checks < MAX_CHECKS
    ? "We're fetching this league's moves. They'll show here in about a minute."
    : MOVES_DELAYED;
}

export type MovesProgress = {
  // Moves will be in within a minute or so. A league that isn't new can stay pending
  // for an hour.
  arrivingSoon: boolean;
  teams: number;
};

export function movesProgress(
  activity: Pick<LeagueActivity, "pending" | "new" | "teams">,
): MovesProgress {
  return {
    arrivingSoon: activity.pending && activity.new,
    teams: activity.teams.length,
  };
}

// Asks the server for a league's progress. Null when it can't say, since the page
// keeps what it shows and asks again.
export async function checkProgress(
  leagueId: number,
): Promise<MovesProgress | null> {
  try {
    const response = await fetch(`/leagues/${leagueId}/progress`, {
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_MS),
    });
    return response.ok ? ((await response.json()) as MovesProgress) : null;
  } catch {
    return null;
  }
}

import { cacheLife } from "next/cache";
import { parseLeagueId } from "@/lib/league-id";
import { getLeague } from "@/lib/leagues";
import { teamCount } from "@/lib/moves";

// The leagues this browser opened, most recent first. Ids only: names are looked up,
// so a renamed league shows its new name.
export const RECENT_LEAGUES_COOKIE = "leagues";
export const MAX_RECENT_LEAGUES = 5;
// More than are listed, so ids that turn out missing don't push out real leagues.
const MAX_STORED_LEAGUES = 10;
export const RECENT_LEAGUES_TITLE = "Recent leagues";

// "." needs no encoding in a cookie, unlike ",".
const SEPARATOR = ".";

export function parseRecentLeagues(value: string | undefined): number[] {
  if (!value) return [];
  const ids = value
    .split(SEPARATOR)
    .map(parseLeagueId)
    .filter((id) => id !== null);
  return [...new Set(ids)].slice(0, MAX_STORED_LEAGUES);
}

export function addRecentLeague(ids: number[], id: number): number[] {
  return [id, ...ids.filter((other) => other !== id)].slice(
    0,
    MAX_STORED_LEAGUES,
  );
}

export function formatRecentLeagues(ids: number[]): string {
  return ids.join(SEPARATOR);
}

// Browsers cap cookies at 400 days.
const MAX_AGE = 400 * 24 * 60 * 60;

// The cookie to set when a league is opened, given its current value.
export function recentLeaguesCookie(current: string | undefined, id: number) {
  return {
    name: RECENT_LEAGUES_COOKIE,
    value: formatRecentLeagues(
      addRecentLeague(parseRecentLeagues(current), id),
    ),
    maxAge: MAX_AGE,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

// The league a page belongs to: its moves, or its standings for any gameweek.
export function visitedLeagueId(pathname: string): number | null {
  const match = pathname.match(
    /^\/leagues\/([^/]+)(?:\/standings(?:\/gameweeks\/[^/]+)?)?\/?$/,
  );
  return match ? parseLeagueId(match[1]) : null;
}

export type RecentLeague = { id: number; name: string; teams: string };

// Cached so the list doesn't wait on fplAPI each visit. A 404 is kept for less time.
async function getRecentLeague(id: number): Promise<RecentLeague | null> {
  "use cache";
  const league = await getLeague(id);
  if (league) cacheLife("hours");
  else cacheLife("minutes");
  return league && { id, name: league.name, teams: teamCount(league) };
}

// Leagues FPL no longer has are left out, and so is any that fails to load: the list
// is a shortcut, not worth failing the page for.
export async function loadRecentLeagues(
  ids: number[],
): Promise<RecentLeague[]> {
  const results = await Promise.allSettled(
    ids.map((id) => getRecentLeague(id)),
  );
  return results
    .flatMap((result) =>
      result.status === "fulfilled" && result.value ? [result.value] : [],
    )
    .slice(0, MAX_RECENT_LEAGUES);
}

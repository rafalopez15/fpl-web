import { cacheLife } from "next/cache";
import { parseLeagueId } from "@/lib/league-id";
import { getLeague } from "@/lib/leagues";
import { teamCount } from "@/lib/moves";

// The leagues this browser opened, most recent first. Ids only: names are looked up,
// so a renamed league shows its new name.
export const RECENT_LEAGUES_COOKIE = "leagues";
export const MAX_RECENT_LEAGUES = 5;
export const RECENT_LEAGUES_TITLE = "Recent leagues";

// "." needs no encoding in a cookie, unlike ",".
const SEPARATOR = ".";

export function parseRecentLeagues(value: string | undefined): number[] {
  if (!value) return [];
  const ids = value
    .split(SEPARATOR)
    .map(parseLeagueId)
    .filter((id) => id !== null);
  return [...new Set(ids)].slice(0, MAX_RECENT_LEAGUES);
}

export function addRecentLeague(ids: number[], id: number): number[] {
  return [id, ...ids.filter((other) => other !== id)].slice(
    0,
    MAX_RECENT_LEAGUES,
  );
}

export function formatRecentLeagues(ids: number[]): string {
  return ids.join(SEPARATOR);
}

// The league a page belongs to: its moves, earlier gameweeks or standings.
export function visitedLeagueId(pathname: string): number | null {
  const match = pathname.match(
    /^\/leagues\/([^/]+)(?:\/standings|\/gameweeks\/[^/]+)?\/?$/,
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
  return results.flatMap((result) =>
    result.status === "fulfilled" && result.value ? [result.value] : [],
  );
}

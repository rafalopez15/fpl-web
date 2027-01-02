import { redirect } from "next/navigation";
import { getLatestGameweek, parseGameweek } from "@/lib/gameweeks";
import { findLeague, type League } from "@/lib/leagues";
import { firstGameweek } from "@/lib/past-standings";

export type LeaguePage = {
  league: League;
  // FPL's current gameweek. Null before the season's first deadline.
  latest: number | null;
};

// The league a URL asks for, and the current gameweek.
export async function resolveLeaguePage(rawId: string): Promise<LeaguePage> {
  const [league, latest] = await Promise.all([
    findLeague(rawId),
    getLatestGameweek(),
  ]);
  return { league, latest };
}

export type StandingsPage = LeaguePage & {
  // The gameweek shown. Null before the season's first deadline.
  event: number | null;
  // The earliest gameweek to switch to, or null when only today's table is offered.
  first: number | null;
};

// The same for the standings, with the gameweek a URL asks for, or the latest without
// one. A gameweek with no table, such as one before the league started, goes back to
// today's.
export async function resolveStandingsPage(
  rawId: string,
  rawEvent?: string,
): Promise<StandingsPage> {
  const { league, latest } = await resolveLeaguePage(rawId);
  const first = firstGameweek(league);
  if (rawEvent === undefined) return { league, event: latest, latest, first };

  const event = parseGameweek(rawEvent);
  const hasTable =
    event !== null &&
    latest !== null &&
    (event === latest || (first !== null && event >= first && event < latest));
  if (!hasTable) redirect(`/leagues/${league.id}/standings`);
  return { league, event, latest, first };
}

import { redirect } from "next/navigation";
import { getLatestGameweek, parseGameweek } from "@/lib/gameweeks";
import { findLeague, type League } from "@/lib/leagues";
import { firstGameweek } from "@/lib/past-standings";

export type LeaguePage = {
  league: League;
  // Null before the season's first deadline.
  event: number | null;
  latest: number | null;
};

// The league and gameweek a URL asks for. Without a gameweek it's the latest; an
// unknown or future one goes back to the league's latest, since there's nothing to show.
export async function resolveLeaguePage(
  rawId: string,
  rawEvent?: string,
): Promise<LeaguePage> {
  const [league, latest] = await Promise.all([
    findLeague(rawId),
    getLatestGameweek(),
  ]);
  if (rawEvent === undefined) return { league, event: latest, latest };

  const event = parseGameweek(rawEvent);
  if (event === null || latest === null || event > latest) {
    redirect(`/leagues/${league.id}`);
  }
  return { league, event, latest };
}

export type StandingsPage = LeaguePage & {
  // The earliest gameweek to switch to, or null when only today's table is offered.
  first: number | null;
};

// The same for the standings. A gameweek with no table, such as one before the league
// started, goes back to today's.
export async function resolveStandingsPage(
  rawId: string,
  rawEvent?: string,
): Promise<StandingsPage> {
  const [league, latest] = await Promise.all([
    findLeague(rawId),
    getLatestGameweek(),
  ]);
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

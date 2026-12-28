import { cache } from "react";
import { fplapi } from "@/lib/fplapi/client";
import type { League } from "@/lib/leagues";
import type { Standing } from "@/lib/standings";

// Past tables are worked out from every team's totals, and fplAPI only knows a big
// league's top 50.
const MAX_TEAMS = 50;

// The earliest gameweek with a table: the league's first, or null when past tables
// aren't offered. fplAPI's own rule, so its 422 is rare.
export function firstGameweek(league: League): number | null {
  const tooBig =
    league.has_next ||
    league.new_entries_has_next ||
    league.standings.length + league.new_entries.length > MAX_TEAMS;
  return tooBig ? null : (league.start_event ?? 1);
}

export type PastStandings =
  | { kind: "ok"; standings: Standing[] }
  // Some team's totals aren't stored yet, e.g. in a new league.
  | { kind: "pending" }
  // 422: more than 50 teams.
  | { kind: "too-big" }
  // 429: fplAPI is tracking as many new leagues as it can for now.
  | { kind: "busy" };

// A league's table as it stood after a gameweek before the latest, fetched once per
// request.
export const getPastStandings = cache(
  async (leagueId: number, event: number): Promise<PastStandings> => {
    const { data, response } = await fplapi().GET("/api/leagues/{league_id}", {
      params: { path: { league_id: leagueId }, query: { event } },
    });
    if (response.status === 422) return { kind: "too-big" };
    if (response.status === 429) return { kind: "busy" };
    // Without an event it's today's table, which would be wrong under this gameweek.
    if (!data || !("event" in data)) {
      throw new Error(
        `fplAPI returned ${response.status} for league ${leagueId}'s gameweek ${event} standings`,
      );
    }
    return data.pending
      ? { kind: "pending" }
      : { kind: "ok", standings: data.standings };
  },
);

// The message in place of a past table, or null when there is one.
export function pastStandingsNotice(past: PastStandings): string | null {
  switch (past.kind) {
    case "ok":
      return null;
    case "pending":
      return "This gameweek's table isn't ready yet. Check back in a few minutes.";
    case "too-big":
      return "Past standings need a league of 50 teams or fewer.";
    case "busy":
      return "Lots of leagues are being added right now. Try again in a few minutes.";
  }
}

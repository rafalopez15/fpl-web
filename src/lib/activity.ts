import { cache } from "react";
import { fplapi } from "@/lib/fplapi/client";
import type { components } from "@/lib/fplapi/schema";
import { MOVES_DELAYED } from "@/lib/pending";

export type LeagueActivity = components["schemas"]["LeagueActivityResponse"];

export type ActivityResult =
  | { kind: "ok"; activity: LeagueActivity }
  // 422: more than 50 teams.
  | { kind: "too-big" }
  // 429: fplAPI is tracking as many new leagues as it can for now.
  | { kind: "busy" }
  // 404 for the gameweek: no deadline has passed yet.
  | { kind: "season-not-started" }
  | { kind: "league-not-found" };

// What each team in a league did in the current gameweek, fetched once per request.
export const getActivity = cache(
  async (leagueId: number): Promise<ActivityResult> => {
    const { data, error, response } = await fplapi().GET(
      "/api/leagues/{league_id}/activity",
      { params: { path: { league_id: leagueId } } },
    );
    if (data) return { kind: "ok", activity: data };
    if (response.status === 422) return { kind: "too-big" };
    if (response.status === 429) return { kind: "busy" };
    if (response.status === 404) {
      const detail = (error as { detail?: unknown } | undefined)?.detail;
      return detail === "League not found"
        ? { kind: "league-not-found" }
        : { kind: "season-not-started" };
    }
    throw new Error(
      `fplAPI returned ${response.status} for league ${leagueId}'s activity`,
    );
  },
);

// The gameweek the moves are for: fplAPI's when it sent some, since it moves on at the
// deadline, before FPL marks the new gameweek current. Null before the season.
export function movesGameweek(
  result: ActivityResult | null,
  latest: number | null,
): number | null {
  return result?.kind === "ok" ? result.activity.event : latest;
}

// The message above the standings when there are no moves to show for the league,
// or null when there are.
export function activityNotice(result: ActivityResult): string | null {
  if (result.kind === "season-not-started") {
    return "The season hasn't started yet.";
  }
  if (result.kind === "too-big") return "Leagues up to 50 teams for now.";
  if (result.kind === "busy") {
    return "Lots of leagues are being added right now. Try again in a few minutes.";
  }
  if (
    result.kind === "ok" &&
    result.activity.pending &&
    result.activity.teams.length === 0
  ) {
    return MOVES_DELAYED;
  }
  return null;
}

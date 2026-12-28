import { getActivity } from "@/lib/activity";
import { parseGameweek } from "@/lib/gameweeks";
import { parseLeagueId } from "@/lib/league-id";
import { movesProgress } from "@/lib/pending";

// How far fplAPI has got with a new league's moves, for its page to check.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/leagues/[id]/gameweeks/[event]/progress">,
) {
  const { id, event: rawEvent } = await params;
  const leagueId = parseLeagueId(id);
  const event = parseGameweek(rawEvent);
  const result =
    leagueId !== null && event !== null
      ? await getActivity(leagueId, event)
      : null;
  if (result?.kind !== "ok") return new Response(null, { status: 404 });
  return Response.json(movesProgress(result.activity));
}

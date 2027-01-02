import { getActivity } from "@/lib/activity";
import { parseLeagueId } from "@/lib/league-id";
import { movesProgress } from "@/lib/pending";

// How far fplAPI has got with a new league's moves, for its page to check.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/leagues/[id]/progress">,
) {
  const leagueId = parseLeagueId((await params).id);
  const result = leagueId === null ? null : await getActivity(leagueId);
  if (result?.kind !== "ok") return new Response(null, { status: 404 });
  return Response.json(movesProgress(result.activity));
}

import { standingsMetadata, StandingsView } from "../../standings-view";

// The table after one gameweek, so a link keeps showing that gameweek.
export function generateMetadata({
  params,
}: PageProps<"/leagues/[id]/standings/gameweeks/[event]">) {
  return standingsMetadata(params);
}

export default function GameweekStandingsPage({
  params,
}: PageProps<"/leagues/[id]/standings/gameweeks/[event]">) {
  return <StandingsView params={params} />;
}

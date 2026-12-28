import { standingsMetadata, StandingsView } from "./standings-view";

// Today's standings. Earlier ones are at /leagues/[id]/standings/gameweeks/[event].
export function generateMetadata({
  params,
}: PageProps<"/leagues/[id]/standings">) {
  return standingsMetadata(params);
}

export default function StandingsPage({
  params,
}: PageProps<"/leagues/[id]/standings">) {
  return <StandingsView params={params} />;
}

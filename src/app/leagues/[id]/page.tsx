import { LeagueView, leagueMetadata } from "./league-view";

// The league's moves in the current gameweek.
export function generateMetadata({ params }: PageProps<"/leagues/[id]">) {
  return leagueMetadata(params);
}

export default function LeaguePage({ params }: PageProps<"/leagues/[id]">) {
  return <LeagueView params={params} />;
}

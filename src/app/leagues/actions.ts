"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { openLeagueTarget } from "@/lib/league-id";
import {
  RECENT_LEAGUES_COOKIE,
  recentLeaguesCookie,
} from "@/lib/recent-leagues";

export type OpenLeagueState = { error?: string; input?: string };

export async function openLeague(
  _previous: OpenLeagueState,
  formData: FormData,
): Promise<OpenLeagueState> {
  const input = String(formData.get("league") ?? "");
  const target = openLeagueTarget(input);
  if ("error" in target) return { error: target.error, input };
  // Next drops the proxy's cookie when an action redirects, so it's set here too.
  const store = await cookies();
  store.set(
    recentLeaguesCookie(store.get(RECENT_LEAGUES_COOKIE)?.value, target.id),
  );
  redirect(target.href);
}

"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  CHECK_MS,
  checkProgress,
  MAX_CHECKS,
  type MovesProgress,
  pendingNotice,
} from "@/lib/pending";

const ChecksContext = createContext(0);

// Checks for a new league's moves, and reloads the page's data when there are more to
// show, until they're all in or it has tried enough. A failed refresh would replace the
// page with its error state, so it never refreshes without news.
// Wraps the whole page, so the count carries on while teams arrive one by one.
export function PendingMoves({
  checkPath,
  teams,
  children,
}: {
  // The gameweek to check, or null when there's nothing to wait for.
  checkPath: string | null;
  teams: number;
  children: ReactNode;
}) {
  const router = useRouter();
  const [checks, setChecks] = useState(0);

  useEffect(() => {
    if (checkPath === null || checks >= MAX_CHECKS) return;
    let cancelled = false;
    const hasNews = (progress: MovesProgress) =>
      !progress.arrivingSoon || progress.teams !== teams;
    const timer = setTimeout(async () => {
      const progress = await checkProgress(checkPath);
      if (cancelled) return;
      if (progress && hasNews(progress)) router.refresh();
      setChecks(checks + 1);
    }, CHECK_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [checkPath, checks, router, teams]);

  return <ChecksContext value={checks}>{children}</ChecksContext>;
}

export function PendingNotice() {
  return <p className="notice">{pendingNotice(useContext(ChecksContext))}</p>;
}

// The children while the page checks for moves, then the fallback.
export function WhileChecking({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return useContext(ChecksContext) < MAX_CHECKS ? children : fallback;
}

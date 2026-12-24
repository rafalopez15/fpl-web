"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { MAX_REFRESHES, pendingNotice, REFRESH_MS } from "@/lib/pending";

const RefreshesContext = createContext(0);

// Reloads the page's data until the league's moves are in, or it has tried enough.
// Wraps the whole page, so the count carries on while teams arrive one by one.
export function PendingMoves({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [refreshes, setRefreshes] = useState(0);

  useEffect(() => {
    if (!active || refreshes >= MAX_REFRESHES) return;
    const timer = setTimeout(() => {
      router.refresh();
      setRefreshes(refreshes + 1);
    }, REFRESH_MS);
    return () => clearTimeout(timer);
  }, [active, refreshes, router]);

  return <RefreshesContext value={refreshes}>{children}</RefreshesContext>;
}

export function PendingNotice() {
  return (
    <p className="notice">{pendingNotice(useContext(RefreshesContext))}</p>
  );
}

// The children while the page refreshes itself, then the fallback.
export function WhileRefreshing({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return useContext(RefreshesContext) < MAX_REFRESHES ? children : fallback;
}

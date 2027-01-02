import type { NextConfig } from "next";
import { homeRedirects } from "./src/lib/your-team";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Stops `next dev` writing AGENTS.md; CLAUDE.md points at the bundled docs instead.
  agentRules: false,
  redirects: async () => [
    ...homeRedirects,
    // Shared before moves covered only the current gameweek.
    {
      source: "/leagues/:id/gameweeks/:event",
      destination: "/leagues/:id",
      permanent: false,
    },
    {
      source: "/leagues/:id/gameweeks/:event/opengraph-image",
      destination: "/leagues/:id/opengraph-image",
      permanent: false,
    },
  ],
};

export default nextConfig;

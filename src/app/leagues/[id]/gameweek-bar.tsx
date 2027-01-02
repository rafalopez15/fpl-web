import Link from "next/link";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import {
  canJumpToLatest,
  formatDeadline,
  JUMP_TO_LATEST,
  JUMP_TO_LATEST_LABEL,
  LIVE,
} from "@/lib/gameweeks";

// Steps through the gameweeks of a league's standings.
export function GameweekBar({
  path,
  event,
  first,
  latest,
  deadline,
}: {
  path: (event: number) => string;
  event: number;
  first: number;
  latest: number;
  deadline: string | null;
}) {
  return (
    <div className="gameweek-bar">
      <nav className="stepper" aria-label="Gameweek">
        {event > first ? (
          <Link
            href={path(event - 1)}
            className="icon-button"
            aria-label={`Gameweek ${event - 1}`}
          >
            <ChevronLeft />
          </Link>
        ) : (
          <span className="icon-button disabled" aria-hidden="true">
            <ChevronLeft />
          </span>
        )}
        <div className="stepper-current" aria-current="page">
          <GameweekLabel event={event} deadline={deadline} />
        </div>
        {canJumpToLatest(event, latest) && (
          <Link
            href={path(latest)}
            className="text-button stepper-latest"
            aria-label={JUMP_TO_LATEST_LABEL}
          >
            {JUMP_TO_LATEST}
          </Link>
        )}
        {event < latest ? (
          <Link
            href={path(event + 1)}
            className="icon-button"
            aria-label={`Gameweek ${event + 1}`}
          >
            <ChevronRight />
          </Link>
        ) : (
          // The latest gameweek past its deadline: nothing after it to show yet.
          <span className="icon-button disabled" aria-hidden="true">
            <ChevronRight />
          </span>
        )}
      </nav>
    </div>
  );
}

// The current gameweek, on a league's moves: the same bar with nowhere to step.
export function CurrentGameweekBar({
  event,
  deadline,
  live,
}: {
  event: number;
  deadline: string | null;
  // Some team's points for the gameweek can still change.
  live: boolean;
}) {
  return (
    <div className="gameweek-bar">
      <div className="stepper">
        <div className="stepper-current">
          <GameweekLabel event={event} deadline={deadline} live={live} />
        </div>
      </div>
    </div>
  );
}

function GameweekLabel({
  event,
  deadline,
  live = false,
}: {
  event: number;
  deadline: string | null;
  live?: boolean;
}) {
  return (
    <>
      <span className="stepper-title">
        Gameweek {event}
        {/* Keeps "Gameweek 2 Live" three words for screen readers and copying. */}
        {live && " "}
        {live && (
          <span className="pill live">
            <span className="dot" aria-hidden="true" />
            {LIVE}
          </span>
        )}
      </span>
      {deadline && (
        <span className="muted small">{formatDeadline(deadline)}</span>
      )}
    </>
  );
}

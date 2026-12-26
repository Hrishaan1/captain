import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { Player } from '../types';
import type { DrawResult } from '../types';
import { getTeamTheme, pad2, teamLabel } from '../lib/teams';
import { playSound } from '../lib/sound';
import { prefersReducedMotion, useBodyLock } from '../lib/useBodyLock';
import { IconArrowRight } from './icons';

interface RevealOverlayProps {
  result: DrawResult;
  playersById: Map<string, Player>;
  isRedraw: boolean;
  onDone: () => void;
}

/** Dramatic full-screen team reveal shown right after a draw. */
export function RevealOverlay({ result, playersById, isRedraw, onDone }: RevealOverlayProps) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useBodyLock(true);

  useEffect(() => {
    playSound('reveal');
    const timeout = window.setTimeout(
      () => onDoneRef.current(),
      prefersReducedMotion() ? 1100 : 3200,
    );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onDoneRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const playerCount = playersById.size;
  const modeLabel = result.mode === 'skill' ? 'BALANCED BY SKILL' : 'FAIR SHUFFLE';

  return (
    <div
      className="reveal"
      role="dialog"
      aria-modal="true"
      aria-label={isRedraw ? 'Redraw complete' : 'Team draw complete'}
      onClick={() => onDoneRef.current()}
    >
      <div className="reveal__burst" aria-hidden="true" />
      <div className="reveal__content">
        <div className="reveal__kicker">
          <span className="live-dot" aria-hidden="true" />
          OFFICIAL TEAM DRAW {isRedraw ? '· REDRAW' : '· FINAL'}
        </div>
        <h2 className="reveal__title">
          <span className="reveal__title-line">TEAMS</span>
          <span className="reveal__title-line reveal__title-line--accent">ARE SET.</span>
        </h2>

        <div className="reveal__teams">
          {result.teams.map((team, index) => {
            const theme = getTeamTheme(team.slot);
            const captain = team.captainId ? playersById.get(team.captainId) : undefined;
            const style = {
              '--team-bg': theme.bg,
              '--team-ink': theme.ink,
              '--i': index,
            } as CSSProperties;
            return (
              <div className="reveal__team" key={team.id} style={style}>
                <span className="reveal__team-num" aria-hidden="true">
                  {pad2(team.slot)}
                </span>
                <span className="reveal__team-body">
                  <strong>{teamLabel(team.slot)}</strong>
                  <span>CAPT. {captain?.name ?? 'AUTO PICK'}</span>
                </span>
              </div>
            );
          })}
        </div>

        <div className="reveal__foot">
          <span className="reveal__meta">
            {pad2(result.teams.length)} TEAMS · {pad2(playerCount)} PLAYERS · {modeLabel}
          </span>
          <button
            type="button"
            className="btn btn--cream btn--sm reveal__go"
            onClick={(event) => {
              event.stopPropagation();
              onDoneRef.current();
            }}
          >
            HIT THE BOARD <IconArrowRight size={18} />
          </button>
        </div>
      </div>
      <div className="reveal__timer" aria-hidden="true" />
    </div>
  );
}

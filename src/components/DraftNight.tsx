import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { DraftPick, DraftProgress, Player, Team } from '../types';
import { getTeamTheme, pad2, teamLabel } from '../lib/teams';
import { playSound } from '../lib/sound';
import { useBodyLock } from '../lib/useBodyLock';
import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconNext,
  IconPause,
  IconPlay,
  IconPrev,
} from './icons';

const AUTO_MS = 2200;
const FINISH_MS = 1600;

interface DraftNightProps {
  picks: DraftPick[];
  teams: Team[];
  playersById: Map<string, Player>;
  draft: DraftProgress;
  onChange: (progress: DraftProgress) => void;
  onClose: () => void;
}

/**
 * Full-screen pick-by-pick draft show.
 * Each captain announces one player in snake order. Auto-play advances the
 * board, and the current pick is saved so the user can leave and resume.
 */
export function DraftNight({
  picks,
  teams,
  playersById,
  draft,
  onChange,
  onClose,
}: DraftNightProps) {
  const total = picks.length;
  const startIndex = Math.min(Math.max(0, draft.pickIndex), Math.max(0, total - 1));
  const [index, setIndex] = useState(startIndex);
  const [completed, setCompleted] = useState(draft.completed);
  const [auto, setAuto] = useState(true);

  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const activeChipRef = useRef<HTMLButtonElement>(null);
  const onChangeRef = useRef(onChange);
  const draftRef = useRef(draft);
  const onCloseRef = useRef(onClose);
  onChangeRef.current = onChange;
  draftRef.current = draft;
  onCloseRef.current = onClose;
  useBodyLock(true);

  const commit = (nextIndex: number, nextCompleted: boolean) => {
    if (total === 0) return;
    const safeIndex = Math.min(Math.max(0, nextIndex), total - 1);
    setIndex(safeIndex);
    setCompleted(nextCompleted);
    onChangeRef.current({
      resultId: draftRef.current.resultId,
      pickIndex: safeIndex,
      completed: nextCompleted,
      startedAt: draftRef.current.startedAt,
    });
  };

  // Auto-play timer. It resets on every new pick, pause, or mode change.
  useEffect(() => {
    if (completed || !auto || total === 0) return;
    const delay = index >= total - 1 ? FINISH_MS : AUTO_MS;
    const timeout = window.setTimeout(() => {
      if (index < total - 1) commit(index + 1, false);
      else commit(index, true);
    }, delay);
    return () => window.clearTimeout(timeout);
    // commit only uses refs and stable setters, so the timer keys are enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, completed, auto, total]);

  useEffect(() => {
    playSound(completed ? 'complete' : 'pick');
  }, [index, completed]);

  useEffect(() => {
    rootRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep the current pick centered in the pick log.
  useEffect(() => {
    const track = trackRef.current;
    const chip = activeChipRef.current;
    if (!track || !chip) return;
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = chip.offsetLeft - track.clientWidth / 2 + chip.clientWidth / 2;
    track.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [index, completed]);

  if (total === 0) return null;

  const currentPick = completed ? null : picks[index];
  const currentTeam = currentPick
    ? teams.find((team) => team.id === currentPick.teamId)
    : undefined;
  const currentCaptainId = currentPick?.captainId ?? currentTeam?.captainId ?? null;
  const currentCaptain = currentCaptainId ? playersById.get(currentCaptainId) : undefined;
  const currentPlayer = currentPick ? playersById.get(currentPick.playerId) : undefined;
  const theme = getTeamTheme(currentPick?.teamSlot ?? 1);
  const rootStyle = { '--team-bg': theme.bg, '--team-ink': theme.ink } as CSSProperties;
  const onClockName = currentCaptain?.name ?? 'Auto pick';

  const prev = () => {
    if (completed || index === 0) return;
    setAuto(false);
    commit(index - 1, false);
  };

  const next = () => {
    if (completed) return;
    if (index < total - 1) commit(index + 1, false);
    else commit(index, true);
  };

  const replay = () => {
    setAuto(true);
    commit(0, false);
  };

  const jumpTo = (target: number) => {
    if (completed || target > index) return;
    setAuto(false);
    commit(target, false);
  };

  return (
    <div
      className={`draft-night ${completed ? 'is-complete' : ''}`}
      style={rootStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-night-title"
      tabIndex={-1}
      ref={rootRef}
    >
      <header className="dn-bar">
        <div className="dn-bar__brand">
          <span className="brand__mark brand__mark--sm" aria-hidden="true">
            C
          </span>
          <span className="dn-bar__title" id="draft-night-title">
            DRAFT NIGHT
          </span>
        </div>
        <div className="dn-bar__counter">
          {completed ? (
            <>
              FINAL <strong>{pad2(total)}</strong> <span>PICKS</span>
            </>
          ) : (
            <>
              PICK <strong>{pad2(currentPick!.pickNumber)}</strong>{' '}
              <span>/ {pad2(total)}</span>
            </>
          )}
        </div>
        <button type="button" className="dn-bar__exit" onClick={onClose} aria-label="Exit Draft Night">
          <span>EXIT</span>
          <IconClose size={18} />
        </button>
      </header>

      <main className="dn-stage">
        {completed || !currentPick ? (
          <div className="dn-complete">
            <span className="eyebrow">THAT&apos;S A WRAP</span>
            <h2>
              DRAFT
              <br />
              <span>COMPLETE.</span>
            </h2>
            <p>
              {total} {total === 1 ? 'pick' : 'picks'} across {teams.length} teams. Every captain
              has spoken.
            </p>
            <div className="dn-complete__actions">
              <button type="button" className="btn btn--draft" onClick={onClose}>
                BACK TO THE BOARD <IconArrowRight size={20} />
              </button>
              <button type="button" className="btn btn--outline-cream" onClick={replay}>
                <IconPlay size={16} /> REPLAY DRAFT
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="dn-stage__grid">
              <section className="dn-clock" aria-label="Team on the clock">
                <div className="dn-clock__status">
                  <span className={`live-dot ${auto ? 'is-on' : ''}`} aria-hidden="true" />
                  {auto ? 'ON THE CLOCK' : 'AUTO PAUSED'}
                </div>
                <div className="dn-clock__team">
                  <span>TEAM</span>
                  <strong>{pad2(currentPick.teamSlot)}</strong>
                </div>
                <div className="dn-clock__captain">
                  <span>CAPTAIN</span>
                  <strong>{onClockName}</strong>
                </div>
                <div className="dn-clock__round">
                  ROUND {currentPick.round} <span aria-hidden="true">◆</span> PICK{' '}
                  {currentPick.roundPick}
                </div>
              </section>

              <article className="dn-pick" key={`pick-${index}`}>
                <span className="dn-pick__watermark" aria-hidden="true">
                  {pad2(currentPick.pickNumber)}
                </span>
                <div className="dn-pick__top">
                  <span className="dn-pick__league">CAPTAIN SELECTS</span>
                  <span className="dn-pick__selected">
                    <IconCheck size={15} /> SELECTED
                  </span>
                </div>
                <div className="dn-pick__name-wrap">
                  <span className="dn-pick__pick-label">PICK {pad2(currentPick.pickNumber)}</span>
                  <h2 className="dn-pick__name">{currentPlayer?.name ?? 'Unknown'}</h2>
                </div>
                <div className="dn-pick__bottom">
                  <span className="dn-pick__captain-line">CAPT. {onClockName} SELECTS</span>
                  <span className="dn-pick__rating">
                    {currentPlayer?.skill != null ? (
                      <>
                        SKILL <strong>{currentPlayer.skill}</strong>/5
                      </>
                    ) : (
                      'UNRATED'
                    )}
                  </span>
                </div>
              </article>
            </div>

            <div className="dn-progress" aria-hidden="true">
              <span
                key={`${index}-${auto}-${completed}`}
                className={auto ? 'is-running' : ''}
                style={{ animationDuration: `${index >= total - 1 ? FINISH_MS : AUTO_MS}ms` }}
              />
            </div>
          </>
        )}
      </main>

      <footer className="dn-controls">
        {!completed ? (
          <>
            <button
              type="button"
              className="dn-ctrl"
              onClick={prev}
              disabled={index === 0}
              aria-label="Previous pick"
            >
              <IconPrev size={20} />
              <span>PREV</span>
            </button>
            <button
              type="button"
              className="dn-ctrl dn-ctrl--auto"
              onClick={() => setAuto((value) => !value)}
              aria-pressed={auto}
              aria-label={auto ? 'Pause automatic picks' : 'Start automatic picks'}
            >
              {auto ? <IconPause size={18} /> : <IconPlay size={18} />}
              <span>{auto ? 'AUTO ON' : 'AUTO OFF'}</span>
            </button>
            <button type="button" className="dn-ctrl dn-ctrl--next" onClick={next}>
              <span>{index === total - 1 ? 'FINISH' : 'NEXT PICK'}</span>
              <IconNext size={20} />
            </button>
          </>
        ) : (
          <div className="dn-controls__final">
            DRAFT COMPLETE <span aria-hidden="true">◆</span> {pad2(total)} PICKS LOGGED
          </div>
        )}
      </footer>

      <section className="dn-ticker" aria-label="Pick tracker">
        <div className="dn-ticker__label">PICK LOG</div>
        <div className="dn-ticker__track" ref={trackRef}>
          {picks.map((pick) => {
            const isCurrent = !completed && pick.index === index;
            const revealed = completed || pick.index <= index;
            const chipTheme = getTeamTheme(pick.teamSlot);
            const playerName = playersById.get(pick.playerId)?.name ?? 'Unknown';
            const chipStyle = {
              '--chip-bg': chipTheme.bg,
              '--chip-ink': chipTheme.ink,
            } as CSSProperties;
            return (
              <button
                type="button"
                key={pick.index}
                ref={isCurrent ? activeChipRef : undefined}
                className={`dn-chip ${isCurrent ? 'is-current' : ''} ${revealed ? 'is-revealed' : ''}`}
                style={chipStyle}
                onClick={() => jumpTo(pick.index)}
                disabled={completed || pick.index > index}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={
                  revealed
                    ? `Round ${pick.round}, pick ${pick.roundPick}: ${teamLabel(
                        pick.teamSlot,
                      )} selected ${playerName}${isCurrent ? ', current pick' : ''}`
                    : `Round ${pick.round}, pick ${pick.roundPick}: upcoming`
                }
              >
                <span className="dn-chip__meta">
                  R{pick.round}·P{pick.roundPick}
                  <i>T{pad2(pick.teamSlot)}</i>
                </span>
                <strong className="dn-chip__name">{revealed ? playerName : '— — —'}</strong>
              </button>
            );
          })}
        </div>
      </section>

      <div className="sr-only" aria-live="polite">
        {completed
          ? `Draft complete. ${total} picks across ${teams.length} teams.`
          : `Pick ${currentPick?.pickNumber} of ${total}. ${teamLabel(
              currentPick?.teamSlot ?? 1,
            )}, captain ${onClockName}, selects ${currentPlayer?.name ?? ''}.`}
      </div>
    </div>
  );
}

import { useMemo } from 'react';
import type { DraftProgress, DrawResult, Player } from '../types';
import { buildDraftPicks, effectiveFallback, pad2 } from '../lib/teams';
import { TeamCard } from '../components/TeamCard';
import {
  IconArrowRight,
  IconCopy,
  IconLock,
  IconMic,
  IconShare,
  IconShuffle,
} from '../components/icons';

interface BoardProps {
  result: DrawResult | null;
  playersById: Map<string, Player>;
  draft: DraftProgress | null;
  onToggleLock: (teamId: string) => void;
  onRedraw: () => void;
  onOpenDraft: () => void;
  onCopy: () => void;
  onShare: () => void;
  onGoToRoom: () => void;
}

function formatWhen(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
      .format(new Date(timestamp))
      .toUpperCase();
  } catch {
    return '';
  }
}

export function Board({
  result,
  playersById,
  draft,
  onToggleLock,
  onRedraw,
  onOpenDraft,
  onCopy,
  onShare,
  onGoToRoom,
}: BoardProps) {
  const picks = useMemo(
    () => (result ? buildDraftPicks(result.teams, playersById.values()) : []),
    [result, playersById],
  );

  if (!result) {
    return (
      <div className="board board--empty">
        <section className="board-empty" aria-labelledby="empty-board-title">
          <span className="board-empty__ghost" aria-hidden="true">
            00
          </span>
          <span className="eyebrow">OFFICIAL TEAM SHEET</span>
          <h1 className="board-empty__title" id="empty-board-title">
            NO TEAMS
            <br />
            <span>ON THE BOARD.</span>
          </h1>
          <p>
            Build a roster in the Draft Room, then hit “Draw Teams.” Your sheet lands here, ready
            for Draft Night.
          </p>
          <button type="button" className="btn btn--draw" onClick={onGoToRoom}>
            OPEN DRAFT ROOM <IconArrowRight size={22} />
          </button>
        </section>
      </div>
    );
  }

  const lockedCount = result.teams.filter((team) => team.locked).length;
  const allLocked = lockedCount === result.teams.length;
  const pickCount = picks.length;
  const activeDraft = draft && draft.resultId === result.id ? draft : null;
  const clampedIndex = activeDraft
    ? Math.min(Math.max(0, activeDraft.pickIndex), Math.max(0, pickCount - 1))
    : 0;
  const unratedCount = Array.from(playersById.values()).filter(
    (player) => player.skill == null,
  ).length;
  const fallback = effectiveFallback(Array.from(playersById.values()));
  const modeLabel = result.mode === 'skill' ? 'BALANCED BY SKILL' : 'FAIR SHUFFLE';

  let draftTitle = 'DRAFT NIGHT';
  let draftMeta = 'PICK-BY-PICK REVEAL';
  let draftHelper = 'Draft Night runs a snake draft, pick by pick. It saves your spot if you leave.';

  if (pickCount === 0) {
    draftMeta = 'NO PICKS TO REVEAL';
    draftHelper =
      'Every player is a captain on this draw, so there are no picks to reveal. Add more players or pick fewer captains.';
  } else if (activeDraft?.completed) {
    draftTitle = 'REPLAY DRAFT NIGHT';
    draftMeta = `COMPLETE · ${pad2(pickCount)} PICKS`;
    draftHelper = 'Draft Night is complete. Replay it any time, or redraw below.';
  } else if (activeDraft) {
    draftTitle = activeDraft.pickIndex > 0 ? 'RESUME DRAFT NIGHT' : 'DRAFT NIGHT';
    draftMeta = `PICK ${pad2(clampedIndex + 1)} OF ${pad2(pickCount)}`;
    if (activeDraft.pickIndex > 0) {
      draftHelper = 'Your draft is paused. Jump back in at the next pick.';
    }
  }

  return (
    <div className="board">
      <section className="board-head" aria-labelledby="board-title">
        <div className="board-head__copy">
          <span className="eyebrow">OFFICIAL TEAM SHEET · {formatWhen(result.createdAt)}</span>
          <h1 className="board-title" id="board-title">
            THE <span>BOARD</span>
          </h1>
          <p className="board-head__sub">
            {pad2(playersById.size)} players · {pad2(result.teams.length)} teams · {modeLabel}
          </p>
        </div>
        <div className="board-stamp" aria-hidden="true">
          <span>FINAL</span>
          <strong>{pad2(result.teams.length)}</strong>
          <span>TEAMS</span>
        </div>
      </section>

      <div className="stat-strip" role="list" aria-label="Draw summary">
        <div className="stat-strip__cell stat-strip__cell--format" role="listitem">
          <span>FORMAT</span>
          <strong>{result.mode === 'skill' ? 'SKILL' : 'SHUFFLE'}</strong>
        </div>
        <div className="stat-strip__cell" role="listitem">
          <span>PLAYERS</span>
          <strong>{pad2(playersById.size)}</strong>
        </div>
        <div className="stat-strip__cell" role="listitem">
          <span>TEAMS</span>
          <strong>{pad2(result.teams.length)}</strong>
        </div>
        <div className="stat-strip__cell" role="listitem">
          <span>SPREAD</span>
          <strong>
            {result.mode === 'skill' && result.balanceSpread != null
              ? result.balanceSpread.toFixed(1)
              : 'EVEN'}
          </strong>
        </div>
        <div className="stat-strip__cell" role="listitem">
          <span>LOCKED</span>
          <strong>
            {lockedCount}/{result.teams.length}
          </strong>
        </div>
      </div>

      {result.mode === 'skill' && unratedCount > 0 ? (
        <p className="board-note">
          <span aria-hidden="true">◆</span> Balance note: {unratedCount} unrated{' '}
          {unratedCount === 1 ? 'player counts' : 'players count'} as the rated-group average (
          {fallback.toFixed(1)}). Team averages below use rated players only.
        </p>
      ) : null}

      <div className="control-deck">
        <button
          type="button"
          className="btn btn--draft control-deck__draft"
          onClick={onOpenDraft}
          disabled={pickCount === 0}
        >
          <span className="control-deck__icon" aria-hidden="true">
            <IconMic size={24} />
          </span>
          <span className="btn__stack">
            <small>{draftMeta}</small>
            <strong>{draftTitle}</strong>
          </span>
          <IconArrowRight size={22} />
        </button>
        <button
          type="button"
          className="btn btn--paper control-deck__tool"
          onClick={onCopy}
          aria-label="Copy result as plain text"
        >
          <IconCopy size={18} /> COPY
        </button>
        <button
          type="button"
          className="btn btn--paper control-deck__tool"
          onClick={onShare}
          aria-label="Share result as plain text"
        >
          <IconShare size={18} /> SHARE
        </button>
      </div>
      <p className="board-hint">{draftHelper}</p>

      <div className="team-grid" key={result.id}>
        {result.teams.map((team, index) => (
          <TeamCard
            key={team.id}
            team={team}
            playersById={playersById}
            index={index}
            onToggleLock={onToggleLock}
          />
        ))}
      </div>

      <section className="redraw-bar" aria-label="Lock and redraw">
        <div className="redraw-bar__copy">
          <span className="eyebrow">LOCK A TEAM · REDRAFT THE REST</span>
          <p>
            {lockedCount === 0
              ? 'Happy with a team? Lock it. Shuffle again and only the unlocked teams change.'
              : allLocked
                ? 'All teams are locked. Unlock one to redraw.'
                : `${lockedCount} of ${result.teams.length} teams locked. Redraw keeps them and reshuffles the rest with the players left in the pool.`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn--redraw"
          onClick={onRedraw}
          disabled={allLocked}
        >
          {lockedCount > 0 ? <IconLock size={18} /> : <IconShuffle size={20} />}
          <span>{lockedCount > 0 ? 'REDRAW UNLOCKED' : 'SHUFFLE AGAIN'}</span>
        </button>
      </section>

      <p className="board-footnote">
        Rosters and results stay in this browser on this device. Nothing is uploaded.
      </p>
    </div>
  );
}

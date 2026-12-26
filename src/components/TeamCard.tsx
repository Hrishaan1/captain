import type { CSSProperties } from 'react';
import type { Player, Team } from '../types';
import {
  getTeamTheme,
  orderTeamRoster,
  pad2,
  teamLabel,
  teamStats,
} from '../lib/teams';
import { IconLock, IconUnlock } from './icons';

interface TeamCardProps {
  team: Team;
  playersById: Map<string, Player>;
  index: number;
  onToggleLock: (teamId: string) => void;
}

export function TeamCard({ team, playersById, index, onToggleLock }: TeamCardProps) {
  const theme = getTeamTheme(team.slot);
  const style = {
    '--team-bg': theme.bg,
    '--team-ink': theme.ink,
    '--i': index,
  } as CSSProperties;
  const roster = orderTeamRoster(team, playersById);
  const stats = teamStats(team, playersById);
  const captain = team.captainId ? playersById.get(team.captainId) : undefined;

  return (
    <article
      className={`team-card ${team.locked ? 'is-locked' : ''}`}
      style={style}
      aria-label={teamLabel(team.slot)}
    >
      <header className="team-card__head">
        <div className="team-card__top">
          <span className="team-card__kicker">TEAM SHEET</span>
          <button
            type="button"
            className={`lock-btn ${team.locked ? 'is-locked' : ''}`}
            aria-pressed={team.locked}
            aria-label={`${team.locked ? 'Unlock' : 'Lock'} ${teamLabel(team.slot)}`}
            onClick={() => onToggleLock(team.id)}
          >
            {team.locked ? <IconLock size={15} /> : <IconUnlock size={15} />}
            <span>{team.locked ? 'LOCKED' : 'LOCK'}</span>
          </button>
        </div>
        <div className="team-card__title">
          <h3 className="sr-only">{teamLabel(team.slot)}</h3>
          <span className="team-card__word" aria-hidden="true">
            TEAM
          </span>
          <span className="team-card__big" aria-hidden="true">
            {pad2(team.slot)}
          </span>
        </div>
      </header>

      {team.locked ? (
        <div className="team-card__lockbar">
          <IconLock size={13} />
          <span>LOCKED · KEEPING THIS TEAM</span>
        </div>
      ) : null}

      <div className="team-card__captain">
        <span className="team-card__cap-label">CAPTAIN</span>
        <strong className="team-card__cap-name">{captain?.name ?? 'Auto pick'}</strong>
        {captain?.skill != null ? (
          <span className="team-card__cap-skill">SKILL {captain.skill}/5</span>
        ) : null}
      </div>

      <ol className="team-roster" aria-label={`${teamLabel(team.slot)} players`}>
        {roster.map((player, rosterIndex) => (
          <li className="team-roster__row" key={player.id}>
            <span className="jersey" aria-hidden="true">
              {pad2(rosterIndex + 1)}
            </span>
            <span className="team-roster__name">
              {player.name}
              {player.id === team.captainId ? (
                <span className="c-mark" aria-hidden="true">
                  C
                </span>
              ) : null}
            </span>
            <span
              className="team-roster__rating"
              aria-label={player.skill != null ? `Skill ${player.skill} of 5` : 'No rating'}
            >
              {player.skill != null ? (
                <>
                  <span className="rating-bar" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((step) => (
                      <i key={step} className={step <= player.skill! ? 'is-on' : ''} />
                    ))}
                  </span>
                  <span className="rating-num" aria-hidden="true">
                    {player.skill}
                  </span>
                </>
              ) : (
                <span className="rating-none" aria-hidden="true">
                  —
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>

      <footer className="team-card__foot">
        <div>
          <span>AVG SKILL</span>
          <strong>{stats.avgSkill != null ? stats.avgSkill.toFixed(1) : '—'}</strong>
        </div>
        <div>
          <span>PLAYERS</span>
          <strong>{pad2(stats.count)}</strong>
        </div>
        <div>
          <span>RATED</span>
          <strong>
            {stats.ratedCount}/{stats.count}
          </strong>
        </div>
      </footer>
    </article>
  );
}

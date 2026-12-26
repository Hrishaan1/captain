import { useState } from 'react';
import type { FormEvent } from 'react';
import type { SavedRoster } from '../types';
import { MAX_ROSTER_NAME_LENGTH, cleanName } from '../lib/names';
import { pad2 } from '../lib/teams';
import { SectionHeading } from '../components/SectionHeading';
import { IconArrowRight, IconRosters, IconTrash } from '../components/icons';

interface RostersProps {
  rosters: SavedRoster[];
  playerCount: number;
  onSave: (name: string) => void;
  onLoad: (roster: SavedRoster) => void;
  onDelete: (roster: SavedRoster) => void;
}

function formatSaved(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
      .format(new Date(timestamp))
      .toUpperCase();
  } catch {
    return '';
  }
}

function rosterPreview(roster: SavedRoster): string {
  const names = roster.players.slice(0, 5).map((player) => player.name);
  const extra = roster.players.length - names.length;
  return `${names.join(', ')}${extra > 0 ? ` +${extra} more` : ''}`;
}

export function Rosters({ rosters, playerCount, onSave, onLoad, onDelete }: RostersProps) {
  const [nameInput, setNameInput] = useState('');
  const cleanRosterName = cleanName(nameInput);
  const existing = rosters.find(
    (roster) => roster.name.toLowerCase() === cleanRosterName.toLowerCase(),
  );
  const canSave = cleanRosterName.length > 0 && playerCount > 0;
  const sorted = rosters.slice().sort((a, b) => b.savedAt - a.savedAt);

  const submitSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) return;
    onSave(cleanRosterName);
    setNameInput('');
  };

  return (
    <div className="rosters-screen">
      <section className="rosters-head" aria-labelledby="rosters-title">
        <span className="eyebrow">PLAYBOOK · SAVED LISTS</span>
        <h1 className="rosters-title" id="rosters-title">
          ROSTERS<span aria-hidden="true">.</span>
        </h1>
        <p>Save a squad, a class, or a crew. Load it again in one tap.</p>
      </section>

      <section className="sheet save-sheet" aria-labelledby="save-heading">
        <SectionHeading
          number="A"
          eyebrow="KEEP THIS LIST"
          title="SAVE THE CURRENT ROSTER"
          id="save-heading"
        />
        <form className="save-form" onSubmit={submitSave}>
          <label className="sr-only" htmlFor="roster-name">
            Roster name
          </label>
          <input
            id="roster-name"
            className="add-form__input"
            type="text"
            placeholder="Name it, like FTC 28874"
            value={nameInput}
            onChange={(event) => setNameInput(event.target.value)}
            maxLength={MAX_ROSTER_NAME_LENGTH}
            autoComplete="off"
            disabled={playerCount === 0}
          />
          <button type="submit" className="btn btn--draft save-form__btn" disabled={!canSave}>
            <span>{existing ? 'UPDATE ROSTER' : 'SAVE ROSTER'}</span>
            <IconArrowRight size={20} />
          </button>
        </form>
        <p className="save-sheet__hint">
          {playerCount === 0
            ? 'Your current list is empty. Add players in the Draft Room, then come back to save them.'
            : existing
              ? `“${existing.name}” is already saved. Saving again updates it with the current list.`
              : `Saves the ${playerCount} ${playerCount === 1 ? 'player' : 'players'} on your Draft Room sheet and your team count.`}
        </p>
      </section>

      <section aria-labelledby="saved-heading">
        <div className="saved-head">
          <h2 id="saved-heading">SAVED ROSTERS</h2>
          <span className="saved-head__count">{pad2(rosters.length)} FILED</span>
        </div>

        {sorted.length === 0 ? (
          <div className="empty-rosters">
            <span className="empty-rosters__ghost" aria-hidden="true">
              <IconRosters size={46} />
            </span>
            <h3>NO ROSTERS IN THE PLAYBOOK YET.</h3>
            <p>
              Save a list above. It stays on this device and loads back into the Draft Room in one
              tap.
            </p>
          </div>
        ) : (
          <div className="roster-cards">
            {sorted.map((roster) => {
              const rated = roster.players.filter((player) => player.skill != null).length;
              return (
                <article className="roster-card" key={roster.id} aria-label={roster.name}>
                  <div className="roster-card__top">
                    <span className="roster-card__tag">ROSTER FILE</span>
                    <span className="roster-card__date">{formatSaved(roster.savedAt)}</span>
                  </div>
                  <h3 className="roster-card__name">{roster.name}</h3>
                  <p className="roster-card__stats">
                    {pad2(roster.players.length)} players · {rated} rated · {roster.teamCount}{' '}
                    teams
                  </p>
                  <p className="roster-card__names">{rosterPreview(roster)}</p>
                  <div className="roster-card__actions">
                    <button
                      type="button"
                      className="btn btn--ink btn--sm roster-card__load"
                      onClick={() => onLoad(roster)}
                    >
                      LOAD ROSTER <IconArrowRight size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      aria-label={`Delete ${roster.name}`}
                      onClick={() => onDelete(roster)}
                    >
                      <IconTrash size={18} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

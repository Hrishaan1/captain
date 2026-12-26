import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, FormEvent } from 'react';
import type { Player, Skill } from '../types';
import { MAX_PLAYERS, cleanName, parseNames } from '../lib/names';
import { TEAM_COUNT_OPTIONS, pad2 } from '../lib/teams';
import { SectionHeading } from '../components/SectionHeading';
import {
  IconArrowRight,
  IconCheck,
  IconEdit,
  IconPlus,
  IconTrash,
} from '../components/icons';

const SKILL_OPTIONS: Skill[] = [1, 2, 3, 4, 5];

interface DraftRoomProps {
  players: Player[];
  teamCount: number;
  captainIds: string[];
  onAddPlayers: (names: string[]) => void;
  onUpdatePlayer: (id: string, name: string, skill: Skill | null) => void;
  onRemovePlayer: (id: string) => void;
  onClearPlayers: () => void;
  onLoadSample: () => void;
  onTeamCountChange: (count: number) => void;
  onToggleCaptain: (id: string) => void;
  onDraw: () => void;
}

export function DraftRoom({
  players,
  teamCount,
  captainIds,
  onAddPlayers,
  onUpdatePlayer,
  onRemovePlayer,
  onClearPlayers,
  onLoadSample,
  onTeamCountChange,
  onToggleCaptain,
  onDraw,
}: DraftRoomProps) {
  const [nameInput, setNameInput] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSkill, setEditSkill] = useState<Skill | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // If the list is replaced or cleared while a row is open, close the editor.
  useEffect(() => {
    if (editingId && !players.some((player) => player.id === editingId)) {
      setEditingId(null);
    }
  }, [players, editingId]);

  const ratedCount = players.filter((player) => player.skill != null).length;
  const selectedSet = new Set(captainIds);
  const remaining = Math.max(0, MAX_PLAYERS - players.length);
  const atCap = remaining === 0;
  const pasteNames = parseNames(pasteText);
  const canDraw = players.length >= teamCount;
  const missing = Math.max(0, teamCount - players.length);
  const modeSkill = ratedCount > 0;
  const captainSpotsFull = captainIds.length >= teamCount;

  const addNames = (names: string[]) => {
    if (names.length === 0 || atCap) return;
    onAddPlayers(names);
  };

  const submitName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const names = parseNames(nameInput);
    if (names.length === 0) {
      inputRef.current?.focus();
      return;
    }
    addNames(names);
    setNameInput('');
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text');
    const names = parseNames(text);
    if (names.length > 1) {
      event.preventDefault();
      addNames(names);
      setNameInput('');
    }
  };

  const submitPasteList = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pasteNames.length === 0) return;
    addNames(pasteNames);
    setPasteText('');
    setPasteOpen(false);
  };

  const beginEdit = (player: Player) => {
    setEditingId(player.id);
    setEditName(player.name);
    setEditSkill(player.skill);
  };

  const saveEdit = (event: FormEvent<HTMLFormElement>, id: string) => {
    event.preventDefault();
    const name = cleanName(editName);
    if (!name) return;
    onUpdatePlayer(id, name, editSkill);
    setEditingId(null);
  };

  return (
    <div className="draft-room">
      <section className="hero" aria-labelledby="room-title">
        <div className="hero__copy">
          <div className="hero__kicker">
            <span className="hero__kicker-pill">APEX, NC</span>
            <span>SEASON 26 · DRAFT CENTRAL</span>
          </div>
          <h1 className="hero__title" id="room-title" aria-label="Draft Room">
            <span>DRAFT</span>
            <span className="hero__title-accent">ROOM</span>
          </h1>
          <p className="hero__sub">
            Stack the roster. Set the teams. Let the board make the call.
          </p>
        </div>

        <div className="hero__scoreboard" role="group" aria-label="Draft summary">
          <div className="score-cell score-cell--pop">
            <span className="score-cell__label">PLAYERS</span>
            <strong>{pad2(players.length)}</strong>
          </div>
          <div className="score-cell">
            <span className="score-cell__label">TEAMS</span>
            <strong>{pad2(teamCount)}</strong>
          </div>
          <div className="score-cell">
            <span className="score-cell__label">RATED</span>
            <strong>{pad2(ratedCount)}</strong>
          </div>
        </div>
      </section>

      <section className="sheet" aria-labelledby="roster-heading">
        <SectionHeading
          number="01"
          eyebrow="BUILD THE ROSTER"
          title="WHO'S IN?"
          id="roster-heading"
        />

        <div className="add-panel">
          <form className="add-form" onSubmit={submitName}>
            <label className="sr-only" htmlFor="player-name">
              Player name
            </label>
            <input
              id="player-name"
              ref={inputRef}
              className="add-form__input"
              type="text"
              placeholder={atCap ? 'Roster is full (200 players)' : 'Type a name, hit Enter'}
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
              onPaste={handlePaste}
              maxLength={80}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              disabled={atCap}
            />
            <button type="submit" className="btn btn--draft btn--add" disabled={atCap}>
              <IconPlus size={20} />
              <span>ADD</span>
            </button>
          </form>

          <div className="add-panel__tools">
            <p className="add-panel__hint">
              Quick tip: paste a whole list at once. One name per line, or comma separated.
            </p>
            <button
              type="button"
              className="text-btn"
              onClick={() => setPasteOpen((value) => !value)}
              aria-expanded={pasteOpen}
              aria-controls="paste-list-panel"
            >
              {pasteOpen ? 'HIDE PASTE BOX' : 'PASTE A LIST'}
            </button>
          </div>

          {pasteOpen ? (
            <form id="paste-list-panel" className="paste-box" onSubmit={submitPasteList}>
              <label className="field-label" htmlFor="paste-list">
                PASTE NAMES
              </label>
              <textarea
                id="paste-list"
                className="paste-box__area"
                rows={4}
                placeholder={'Maya\nDev\nJordan, Zoe\nPriya'}
                value={pasteText}
                onChange={(event) => setPasteText(event.target.value)}
                autoFocus
                disabled={atCap}
              />
              <div className="paste-box__foot">
                <span className="paste-box__count">
                  {Math.min(pasteNames.length, remaining)} READY TO ADD
                </span>
                <button
                  type="submit"
                  className="btn btn--ink btn--sm"
                  disabled={pasteNames.length === 0 || atCap}
                >
                  ADD LIST
                </button>
              </div>
            </form>
          ) : null}
        </div>

        {players.length === 0 ? (
          <div className="empty-roster">
            <div className="empty-roster__ticket" aria-hidden="true">
              <span>NO.</span>
              <strong>00</strong>
            </div>
            <div className="empty-roster__copy">
              <h3>THE SHEET IS EMPTY.</h3>
              <p>
                Add players above, or start with a ready-made sample squad of twelve rated
                players.
              </p>
              <button type="button" className="btn btn--paper btn--sm" onClick={onLoadSample}>
                USE A SAMPLE SQUAD <IconArrowRight size={16} />
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="roster-bar">
              <div className="roster-bar__stat">
                <strong>{pad2(players.length)}</strong>
                <span>PLAYER{players.length === 1 ? '' : 'S'}</span>
              </div>
              <div className="roster-bar__stat">
                <strong>{pad2(ratedCount)}</strong>
                <span>RATED</span>
              </div>
              <span className="roster-bar__spacer" />
              <button type="button" className="text-btn text-btn--danger" onClick={onClearPlayers}>
                CLEAR ALL
              </button>
            </div>

            <ul className="roster-list" aria-label="Players">
              {players.map((player, index) => {
                const editing = editingId === player.id;
                const isCaptain = selectedSet.has(player.id);
                return (
                  <li key={player.id} className={`player-row ${editing ? 'is-editing' : ''}`}>
                    {editing ? (
                      <form className="player-edit" onSubmit={(event) => saveEdit(event, player.id)}>
                        <div className="player-edit__top">
                          <span className="player-row__num" aria-hidden="true">
                            {pad2(index + 1)}
                          </span>
                          <span className="player-edit__title">EDIT PLAYER</span>
                        </div>

                        <label className="field-label" htmlFor={`edit-name-${player.id}`}>
                          NAME
                        </label>
                        <input
                          id={`edit-name-${player.id}`}
                          className="input"
                          type="text"
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          maxLength={28}
                          autoComplete="off"
                          autoCapitalize="words"
                          autoFocus
                        />

                        <div className="field-label" id={`edit-skill-${player.id}`}>
                          SKILL RATING
                        </div>
                        <div
                          className="skill-picker"
                          role="group"
                          aria-labelledby={`edit-skill-${player.id}`}
                        >
                          <button
                            type="button"
                            className={`skill-picker__none ${editSkill === null ? 'is-selected' : ''}`}
                            aria-pressed={editSkill === null}
                            onClick={() => setEditSkill(null)}
                          >
                            No rating
                          </button>
                          {SKILL_OPTIONS.map((value) => (
                            <button
                              type="button"
                              key={value}
                              className={`skill-picker__num ${editSkill === value ? 'is-selected' : ''}`}
                              aria-pressed={editSkill === value}
                              aria-label={`Skill ${value} of 5`}
                              onClick={() => setEditSkill(value)}
                            >
                              {value}
                            </button>
                          ))}
                        </div>

                        <div className="player-edit__actions">
                          <button
                            type="submit"
                            className="btn btn--ink btn--sm"
                            disabled={!cleanName(editName)}
                          >
                            <IconCheck size={16} /> SAVE
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => setEditingId(null)}
                          >
                            CANCEL
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <span className="player-row__num" aria-hidden="true">
                          {pad2(index + 1)}
                        </span>
                        <div className="player-row__main">
                          <div className="player-row__name">
                            {player.name}
                            {isCaptain ? (
                              <>
                                <span className="cap-badge" aria-hidden="true">
                                  C
                                </span>
                                <span className="sr-only"> (captain)</span>
                              </>
                            ) : null}
                          </div>
                          <div className="player-row__meta">
                            {player.skill != null ? (
                              <>
                                <span className="skill-dots" aria-hidden="true">
                                  {SKILL_OPTIONS.map((step) => (
                                    <i
                                      key={step}
                                      className={step <= player.skill! ? 'is-on' : ''}
                                    />
                                  ))}
                                </span>
                                <span className="player-row__skill">SKILL {player.skill}/5</span>
                              </>
                            ) : (
                              <span className="player-row__unrated">NO RATING</span>
                            )}
                          </div>
                        </div>
                        <div className="player-row__actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Edit ${player.name}`}
                            onClick={() => beginEdit(player)}
                          >
                            <IconEdit size={18} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            aria-label={`Remove ${player.name}`}
                            onClick={() => onRemovePlayer(player.id)}
                          >
                            <IconTrash size={18} />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="sheet__footnote">
              Tap the pencil to change a name or set a 1–5 skill rating. Changing the list clears
              the current board until you draw again.
            </p>
          </>
        )}
      </section>

      <section className="sheet" aria-labelledby="setup-heading">
        <SectionHeading
          number="02"
          eyebrow="DRAFT SETUP"
          title="SET THE FORMAT"
          id="setup-heading"
        />

        <div className="setup-grid">
          <div className="setup-block">
            <div className="setup-block__label" id="team-count-label">
              NUMBER OF TEAMS
            </div>
            <div className="team-count" role="group" aria-labelledby="team-count-label">
              {TEAM_COUNT_OPTIONS.map((count) => (
                <button
                  type="button"
                  key={count}
                  className={`team-count__btn ${teamCount === count ? 'is-active' : ''}`}
                  aria-pressed={teamCount === count}
                  onClick={() => onTeamCountChange(count)}
                >
                  <strong>{count}</strong>
                  <span>TEAMS</span>
                </button>
              ))}
            </div>
            <p className="setup-block__hint">
              Team sizes stay within one player of each other.
            </p>
          </div>

          <div className="setup-block">
            <div className="setup-block__label">
              CAPTAINS
              <span className="setup-block__count">
                {captainIds.length}/{teamCount} PICKED
              </span>
            </div>
            {players.length === 0 ? (
              <p className="setup-block__hint">
                Add players first. Then tap who should be a captain, or leave it blank and Captain
                picks for you.
              </p>
            ) : (
              <div
                className="captain-chips"
                role="group"
                aria-label={`Pick captains, up to ${teamCount}`}
              >
                {players.map((player) => {
                  const selected = selectedSet.has(player.id);
                  const full = !selected && captainSpotsFull;
                  return (
                    <button
                      type="button"
                      key={player.id}
                      className={`captain-chip ${selected ? 'is-selected' : ''}`}
                      aria-pressed={selected}
                      disabled={full}
                      title={full ? 'All captain spots are filled. Deselect one first.' : undefined}
                      onClick={() => onToggleCaptain(player.id)}
                    >
                      <span className="captain-chip__c" aria-hidden="true">
                        {selected ? <IconCheck size={13} /> : 'C'}
                      </span>
                      {player.name}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="setup-block__hint">
              {captainSpotsFull
                ? `All ${teamCount} captain spots are filled. Tap a captain to swap.`
                : `Optional. Pick up to ${teamCount}. Open spots become automatic captain picks, and every team still gets a captain.`}
            </p>
          </div>
        </div>

        <div className="draw-cta">
          <div className="draw-cta__copy">
            <span
              className={`mode-stamp ${modeSkill ? 'mode-stamp--skill' : 'mode-stamp--shuffle'}`}
            >
              {modeSkill ? 'SKILL BALANCE ON' : 'FAIR SHUFFLE'}
            </span>
            <p>
              {modeSkill
                ? 'Teams are balanced by skill. Unrated players count as the rated-group average.'
                : 'No ratings yet. Players are shuffled into teams of equal size.'}
            </p>
          </div>
          <button type="button" className="btn btn--draw" onClick={onDraw} disabled={!canDraw}>
            <span>DRAW TEAMS</span>
            <IconArrowRight size={24} />
          </button>
          {!canDraw ? (
            <p className="draw-cta__warning" role="status">
              Add {missing} more {missing === 1 ? 'player' : 'players'} to draw {teamCount}{' '}
              teams.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

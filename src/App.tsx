import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppState,
  DraftProgress,
  DrawResult,
  Player,
  SavedRoster,
  Skill,
  Tab,
  ToastTone,
} from './types';
import {
  MAX_PLAYERS,
  MAX_ROSTERS,
  MAX_ROSTER_NAME_LENGTH,
  cleanName,
  createId,
  makeSamplePlayers,
} from './lib/names';
import {
  buildDraftPicks,
  clampTeamCount,
  formatDrawText,
  generateTeams,
  makeDrawResult,
  pad2,
  teamLabel,
} from './lib/teams';
import { loadState, saveState } from './lib/storage';
import { playSound, setSoundEnabled } from './lib/sound';
import { Masthead } from './components/Masthead';
import { BottomNav } from './components/BottomNav';
import { Ticker } from './components/Ticker';
import { DraftRoom } from './screens/DraftRoom';
import { Board } from './screens/Board';
import { Rosters } from './screens/Rosters';
import { RevealOverlay } from './components/RevealOverlay';
import { DraftNight } from './components/DraftNight';
import { ConfirmDialog, CopyDialog, Toast } from './components/Dialogs';
import type { ToastData } from './components/Dialogs';

interface ConfirmState {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  onConfirm: () => void;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or insecure context. Try the older method below.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [tab, setTab] = useState<Tab>(() => (state.result ? 'board' : 'room'));
  const [reveal, setReveal] = useState<{ result: DrawResult; isRedraw: boolean } | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [copyFallback, setCopyFallback] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    setSoundEnabled(state.soundOn);
  }, [state.soundOn]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const notify = useCallback((message: string, tone: ToastTone = 'ok') => {
    setToast({ id: Date.now() + Math.random(), message, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const navigate = useCallback((next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const playersById = useMemo(
    () => new Map(state.players.map((player) => [player.id, player])),
    [state.players],
  );

  const picks = useMemo(
    () => (state.result ? buildDraftPicks(state.result.teams, playersById.values()) : []),
    [state.result, playersById],
  );

  // ----- Roster editing (any change clears an outdated board) -----

  const handleAddPlayers = useCallback(
    (names: string[]) => {
      const cleaned = names.map(cleanName).filter(Boolean);
      if (cleaned.length === 0) return;
      const room = MAX_PLAYERS - state.players.length;
      if (room <= 0) {
        notify(`Roster is full (${MAX_PLAYERS} players).`, 'info');
        return;
      }
      const accepted = cleaned.slice(0, room);
      const skipped = cleaned.length - accepted.length;
      const invalidates = state.result != null;
      const now = Date.now();
      const created: Player[] = accepted.map((name, index) => ({
        id: createId('p'),
        name,
        skill: null,
        addedAt: now + index,
      }));
      setState((prev) => {
        const stillRoom = Math.max(0, MAX_PLAYERS - prev.players.length);
        const added = created.slice(0, stillRoom);
        if (added.length === 0) return prev;
        return {
          ...prev,
          players: [...prev.players, ...added],
          result: prev.result ? null : prev.result,
          draft: prev.result ? null : prev.draft,
        };
      });
      if (skipped > 0) {
        notify(
          `Added ${accepted.length}. The roster is capped at ${MAX_PLAYERS} players.`,
          'info',
        );
      } else if (invalidates) {
        notify('Added to the roster. Draw again to refresh the board.', 'info');
      }
    },
    [state.players.length, state.result, notify],
  );

  const handleUpdatePlayer = useCallback(
    (id: string, name: string, skill: Skill | null) => {
      const clean = cleanName(name);
      const current = state.players.find((player) => player.id === id);
      if (!current || !clean) return;
      if (current.name === clean && current.skill === skill) return;
      const invalidates = state.result != null;
      setState((prev) => {
        if (!prev.players.some((player) => player.id === id)) return prev;
        return {
          ...prev,
          players: prev.players.map((player) =>
            player.id === id ? { ...player, name: clean, skill } : player,
          ),
          result: prev.result ? null : prev.result,
          draft: prev.result ? null : prev.draft,
        };
      });
      notify(
        invalidates
          ? `Saved ${clean}. Draw again to refresh the board.`
          : `Saved ${clean}.`,
        invalidates ? 'info' : 'ok',
      );
    },
    [state.players, state.result, notify],
  );

  const handleRemovePlayer = useCallback(
    (id: string) => {
      const player = state.players.find((entry) => entry.id === id);
      if (!player) return;
      const invalidates = state.result != null;
      setState((prev) => ({
        ...prev,
        players: prev.players.filter((entry) => entry.id !== id),
        captainIds: prev.captainIds.filter((captainId) => captainId !== id),
        result: prev.result ? null : prev.result,
        draft: prev.result ? null : prev.draft,
      }));
      notify(
        invalidates
          ? `Removed ${player.name}. Draw again to refresh the board.`
          : `Removed ${player.name}.`,
        invalidates ? 'info' : 'ok',
      );
    },
    [state.players, state.result, notify],
  );

  const handleClearPlayers = useCallback(() => {
    if (state.players.length === 0) return;
    setConfirm({
      title: 'CLEAR THE ROSTER?',
      body: `This removes all ${state.players.length} players from the Draft Room and clears the board. Saved rosters are not touched.`,
      confirmLabel: 'CLEAR ROSTER',
      cancelLabel: 'KEEP PLAYERS',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          players: [],
          captainIds: [],
          result: null,
          draft: null,
        }));
        setConfirm(null);
        notify('Roster cleared.');
      },
    });
  }, [state.players.length, notify]);

  const handleLoadSample = useCallback(() => {
    setState((prev) => ({
      ...prev,
      players: makeSamplePlayers(),
      captainIds: [],
      result: null,
      draft: null,
    }));
    notify('Sample squad loaded: 12 players, all rated 1–5.');
  }, [notify]);

  // ----- Format and captains -----

  const handleTeamCountChange = useCallback(
    (count: number) => {
      const next = clampTeamCount(count);
      if (next === state.teamCount) return;
      const invalidates = state.result != null;
      setState((prev) => ({
        ...prev,
        teamCount: next,
        captainIds: prev.captainIds.slice(0, next),
        result: prev.result ? null : prev.result,
        draft: prev.result ? null : prev.draft,
      }));
      if (invalidates) {
        notify(`Team count set to ${next}. Draw again to refresh the board.`, 'info');
      }
    },
    [state.teamCount, state.result, notify],
  );

  const handleToggleCaptain = useCallback(
    (id: string) => {
      if (!state.players.some((player) => player.id === id)) return;
      const selected = state.captainIds.includes(id);
      if (!selected && state.captainIds.length >= state.teamCount) {
        notify(`All ${state.teamCount} captain spots are filled. Deselect one first.`, 'info');
        return;
      }
      const invalidates = state.result != null;
      setState((prev) => {
        if (!prev.players.some((player) => player.id === id)) return prev;
        const exists = prev.captainIds.includes(id);
        const captainIds = exists
          ? prev.captainIds.filter((captainId) => captainId !== id)
          : [...prev.captainIds, id].slice(0, prev.teamCount);
        return {
          ...prev,
          captainIds,
          result: prev.result ? null : prev.result,
          draft: prev.result ? null : prev.draft,
        };
      });
      if (invalidates) notify('Captains changed. Draw again to refresh the board.', 'info');
    },
    [state.players, state.captainIds, state.teamCount, state.result, notify],
  );

  // ----- Draw, lock, redraw -----

  const handleDraw = useCallback(() => {
    if (state.players.length < state.teamCount) {
      notify(`Add at least ${state.teamCount} players to draw teams.`, 'warn');
      return;
    }
    try {
      const generated = generateTeams({
        players: state.players,
        teamCount: state.teamCount,
        captainIds: state.captainIds,
        previousTeams: state.result?.teams,
      });
      const result = makeDrawResult(generated, state.teamCount);
      setState((prev) => ({ ...prev, result, draft: null }));
      setTab('board');
      setReveal({ result, isRedraw: false });
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'Could not draw teams. Please try again.',
        'warn',
      );
    }
  }, [state.players, state.teamCount, state.captainIds, state.result, notify]);

  const handleRedraw = useCallback(() => {
    if (!state.result) return;
    const current = state.result;
    const lockedTeams = current.teams.filter((team) => team.locked);
    if (lockedTeams.length === current.teams.length) {
      notify('All teams are locked. Unlock one to redraw.', 'info');
      return;
    }
    try {
      const generated = generateTeams({
        players: state.players,
        teamCount: current.teamCount,
        captainIds: state.captainIds,
        lockedTeams,
        previousTeams: current.teams,
      });
      const result = makeDrawResult(generated, current.teamCount);
      setState((prev) => ({ ...prev, result, draft: null }));
      setTab('board');
      setReveal({ result, isRedraw: true });
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'Could not redraw teams. Please try again.',
        'warn',
      );
    }
  }, [state.result, state.players, state.captainIds, notify]);

  const handleToggleLock = useCallback(
    (teamId: string) => {
      const team = state.result?.teams.find((entry) => entry.id === teamId);
      if (!team) return;
      const nextLocked = !team.locked;
      setState((prev) => {
        if (!prev.result) return prev;
        return {
          ...prev,
          result: {
            ...prev.result,
            teams: prev.result.teams.map((entry) =>
              entry.id === teamId ? { ...entry, locked: nextLocked } : entry,
            ),
          },
        };
      });
      playSound('lock');
      notify(
        nextLocked
          ? `${teamLabel(team.slot)} locked. It will stay on the next redraw.`
          : `${teamLabel(team.slot)} unlocked. It can be redrawn again.`,
        'info',
      );
    },
    [state.result, notify],
  );

  const handleRevealDone = useCallback(() => {
    setReveal(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // ----- Draft Night -----

  const handleOpenDraft = useCallback(() => {
    if (!state.result) return;
    if (picks.length === 0) {
      notify('No picks to reveal. Every player is a captain on this draw.', 'info');
      return;
    }
    const resumable =
      state.draft &&
      state.draft.resultId === state.result.id &&
      !state.draft.completed &&
      state.draft.pickIndex < picks.length
        ? state.draft
        : null;
    const progress: DraftProgress = resumable ?? {
      resultId: state.result.id,
      pickIndex: 0,
      completed: false,
      startedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, draft: progress }));
    setDraftOpen(true);
  }, [state.result, state.draft, picks.length, notify]);

  const handleDraftChange = useCallback((progress: DraftProgress) => {
    setState((prev) =>
      prev.result && prev.result.id === progress.resultId ? { ...prev, draft: progress } : prev,
    );
  }, []);

  const handleCloseDraft = useCallback(() => {
    setDraftOpen(false);
  }, []);

  // ----- Copy, share, save, load -----

  const copyText = useCallback(
    async (text: string, successMessage: string) => {
      const copied = await copyToClipboard(text);
      if (copied) {
        playSound('copy');
        notify(successMessage);
      } else {
        setCopyFallback(text);
      }
    },
    [notify],
  );

  const handleCopy = useCallback(() => {
    if (!state.result) return;
    void copyText(formatDrawText(state.result, playersById), 'Draw copied as plain text.');
  }, [state.result, playersById, copyText]);

  const handleShare = useCallback(async () => {
    if (!state.result) return;
    const text = formatDrawText(state.result, playersById);
    const shareNavigator = navigator as Navigator & {
      share?: (data: { title?: string; text?: string }) => Promise<void>;
    };
    if (typeof shareNavigator.share === 'function') {
      try {
        await shareNavigator.share({ title: 'Captain — Team Draw', text });
        return;
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
        // Other share errors fall back to copying the text.
      }
    }
    const copied = await copyToClipboard(text);
    if (copied) {
      playSound('copy');
      notify('Sharing is not available here, so the draw was copied instead.', 'info');
    } else {
      setCopyFallback(text);
    }
  }, [state.result, playersById, notify]);

  const handleSaveRoster = useCallback(
    (name: string) => {
      const trimmed = cleanName(name).slice(0, MAX_ROSTER_NAME_LENGTH);
      if (!trimmed) return;
      const existing = state.rosters.find(
        (roster) => roster.name.toLowerCase() === trimmed.toLowerCase(),
      );
      if (!existing && state.rosters.length >= MAX_ROSTERS) {
        notify(`You can save up to ${MAX_ROSTERS} rosters. Delete one to make room.`, 'warn');
        return;
      }
      const savedAt = Date.now();
      setState((prev) => {
        const index = prev.rosters.findIndex(
          (roster) => roster.name.toLowerCase() === trimmed.toLowerCase(),
        );
        const snapshot = prev.players.map((player) => ({ ...player }));
        if (index >= 0) {
          const next = prev.rosters.slice();
          next[index] = {
            ...next[index],
            name: trimmed,
            players: snapshot,
            teamCount: prev.teamCount,
            savedAt,
          };
          return { ...prev, rosters: next };
        }
        if (prev.rosters.length >= MAX_ROSTERS) return prev;
        const roster: SavedRoster = {
          id: createId('roster'),
          name: trimmed,
          players: snapshot,
          teamCount: prev.teamCount,
          savedAt,
        };
        return { ...prev, rosters: [roster, ...prev.rosters] };
      });
      notify(
        existing
          ? `Updated “${trimmed}” with the current list.`
          : `Saved “${trimmed}”. Load it any time from Rosters.`,
      );
    },
    [state.rosters, notify],
  );

  const loadRosterNow = useCallback(
    (roster: SavedRoster) => {
      setState((prev) => ({
        ...prev,
        players: roster.players.map((player) => ({ ...player })),
        teamCount: clampTeamCount(roster.teamCount),
        captainIds: [],
        result: null,
        draft: null,
      }));
      setConfirm(null);
      navigate('room');
      notify(`Loaded “${roster.name}” into the Draft Room.`);
    },
    [navigate, notify],
  );

  const handleLoadRoster = useCallback(
    (roster: SavedRoster) => {
      const samePlayers =
        state.players.length === 0 ||
        (state.players.length === roster.players.length &&
          state.players.every(
            (player, index) =>
              player.name === roster.players[index].name &&
              player.skill === roster.players[index].skill,
          ));
      if (samePlayers) {
        loadRosterNow(roster);
        return;
      }
      setConfirm({
        title: `LOAD “${roster.name}”?`,
        body: `This replaces your current list of ${state.players.length} players with the saved roster. Saved rosters stay as they are.`,
        confirmLabel: 'LOAD ROSTER',
        cancelLabel: 'KEEP CURRENT LIST',
        tone: 'default',
        onConfirm: () => loadRosterNow(roster),
      });
    },
    [state.players, loadRosterNow],
  );

  const handleDeleteRoster = useCallback(
    (roster: SavedRoster) => {
      setConfirm({
        title: `DELETE “${roster.name}”?`,
        body: 'This removes the saved roster from this device. Your current Draft Room list stays as it is.',
        confirmLabel: 'DELETE ROSTER',
        cancelLabel: 'KEEP IT',
        tone: 'danger',
        onConfirm: () => {
          setState((prev) => ({
            ...prev,
            rosters: prev.rosters.filter((entry) => entry.id !== roster.id),
          }));
          setConfirm(null);
          notify(`Deleted “${roster.name}”.`);
        },
      });
    },
    [notify],
  );

  const handleToggleSound = useCallback(() => {
    const next = !state.soundOn;
    setSoundEnabled(next);
    if (next) playSound('toggle');
    setState((prev) => ({ ...prev, soundOn: next }));
  }, [state.soundOn]);

  // ----- Lower-third ticker content -----

  const tickerItems = useMemo(() => {
    const items: string[] = [];
    if (state.result) {
      items.push(
        `${state.result.mode === 'skill' ? 'SKILL BALANCE' : 'FAIR SHUFFLE'} · ${pad2(
          state.result.teams.length,
        )} TEAMS SET`,
      );
      if (picks.length === 0) {
        items.push('NO PICKS LEFT · EVERY PLAYER IS A CAPTAIN');
      } else {
        picks.slice(0, 16).forEach((pick) => {
          const name = playersById.get(pick.playerId)?.name ?? 'PLAYER';
          items.push(
            `R${pick.round} P${pick.roundPick} · ${teamLabel(pick.teamSlot).toUpperCase()} PICKS ${name.toUpperCase()}`,
          );
        });
        if (picks.length > 16) {
          items.push(`+${picks.length - 16} MORE PICKS IN DRAFT NIGHT`);
        }
      }
    } else if (state.players.length > 0) {
      items.push(
        `${pad2(state.players.length)} PLAYERS ON THE SHEET`,
        `${pad2(state.teamCount)} TEAMS READY TO DRAW`,
        'SET RATINGS FOR A SKILL BALANCE',
      );
    } else {
      items.push('DRAFT ROOM IS OPEN', 'ADD PLAYERS · SET RATINGS · DRAW TEAMS', 'DRAFT NIGHT · PICK BY PICK');
    }
    items.push('SAVE ROSTERS FOR REUSE', 'WORKS OFFLINE', 'NO SIGN-UP', 'APEX, NC · DRAFT CENTRAL');
    return items;
  }, [state.result, state.players.length, state.teamCount, picks, playersById]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className={`app app--${tab}`}>
        <Masthead
          active={tab}
          onNavigate={navigate}
          soundOn={state.soundOn}
          onToggleSound={handleToggleSound}
        />

        <main className="page" id="main-content">
          {tab === 'room' ? (
            <DraftRoom
              players={state.players}
              teamCount={state.teamCount}
              captainIds={state.captainIds}
              onAddPlayers={handleAddPlayers}
              onUpdatePlayer={handleUpdatePlayer}
              onRemovePlayer={handleRemovePlayer}
              onClearPlayers={handleClearPlayers}
              onLoadSample={handleLoadSample}
              onTeamCountChange={handleTeamCountChange}
              onToggleCaptain={handleToggleCaptain}
              onDraw={handleDraw}
            />
          ) : null}

          {tab === 'board' ? (
            <Board
              result={state.result}
              playersById={playersById}
              draft={state.draft}
              onToggleLock={handleToggleLock}
              onRedraw={handleRedraw}
              onOpenDraft={handleOpenDraft}
              onCopy={handleCopy}
              onShare={() => {
                void handleShare();
              }}
              onGoToRoom={() => navigate('room')}
            />
          ) : null}

          {tab === 'rosters' ? (
            <Rosters
              rosters={state.rosters}
              playerCount={state.players.length}
              onSave={handleSaveRoster}
              onLoad={handleLoadRoster}
              onDelete={handleDeleteRoster}
            />
          ) : null}
        </main>

        <Ticker items={tickerItems} />
        <BottomNav
          active={tab}
          onNavigate={navigate}
          hasResult={Boolean(state.result)}
          rosterCount={state.rosters.length}
        />

        {reveal ? (
          <RevealOverlay
            result={reveal.result}
            playersById={playersById}
            isRedraw={reveal.isRedraw}
            onDone={handleRevealDone}
          />
        ) : null}

        {draftOpen && state.result && state.draft && picks.length > 0 ? (
          <DraftNight
            picks={picks}
            teams={state.result.teams}
            playersById={playersById}
            draft={state.draft}
            onChange={handleDraftChange}
            onClose={handleCloseDraft}
          />
        ) : null}

        {confirm ? (
          <ConfirmDialog
            title={confirm.title}
            body={confirm.body}
            confirmLabel={confirm.confirmLabel}
            cancelLabel={confirm.cancelLabel}
            tone={confirm.tone}
            onConfirm={confirm.onConfirm}
            onCancel={() => setConfirm(null)}
          />
        ) : null}

        {copyFallback ? (
          <CopyDialog text={copyFallback} onClose={() => setCopyFallback(null)} />
        ) : null}

        <Toast toast={toast} />
      </div>
    </>
  );
}

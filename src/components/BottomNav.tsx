import type { Tab } from '../types';
import { IconBoard, IconRoom, IconRosters } from './icons';

interface BottomNavProps {
  active: Tab;
  onNavigate: (tab: Tab) => void;
  hasResult: boolean;
  rosterCount: number;
}

export function BottomNav({ active, onNavigate, hasResult, rosterCount }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <button
        type="button"
        className={`bottom-nav__item ${active === 'room' ? 'is-active' : ''}`}
        aria-current={active === 'room' ? 'page' : undefined}
        onClick={() => onNavigate('room')}
      >
        <IconRoom size={22} />
        <span>Draft Room</span>
      </button>
      <button
        type="button"
        className={`bottom-nav__item ${active === 'board' ? 'is-active' : ''}`}
        aria-current={active === 'board' ? 'page' : undefined}
        onClick={() => onNavigate('board')}
      >
        <span className="bottom-nav__icon-wrap">
          <IconBoard size={22} />
          {hasResult ? <span className="bottom-nav__dot" aria-label="Teams are on the board" /> : null}
        </span>
        <span>The Board</span>
      </button>
      <button
        type="button"
        className={`bottom-nav__item ${active === 'rosters' ? 'is-active' : ''}`}
        aria-current={active === 'rosters' ? 'page' : undefined}
        onClick={() => onNavigate('rosters')}
      >
        <span className="bottom-nav__icon-wrap">
          <IconRosters size={22} />
          {rosterCount > 0 ? <span className="bottom-nav__count">{rosterCount}</span> : null}
        </span>
        <span>Rosters</span>
      </button>
    </nav>
  );
}

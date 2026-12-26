import type { Tab } from '../types';
import { IconSoundOff, IconSoundOn } from './icons';

export const TABS: Array<{ id: Tab; label: string; number: string }> = [
  { id: 'room', label: 'Draft Room', number: '01' },
  { id: 'board', label: 'The Board', number: '02' },
  { id: 'rosters', label: 'Rosters', number: '03' },
];

interface MastheadProps {
  active: Tab;
  onNavigate: (tab: Tab) => void;
  soundOn: boolean;
  onToggleSound: () => void;
}

export function Masthead({ active, onNavigate, soundOn, onToggleSound }: MastheadProps) {
  return (
    <header className="masthead">
      <div className="masthead__inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate('room')}
          aria-label="Captain — open Draft Room"
        >
          <span className="brand__mark" aria-hidden="true">
            C
          </span>
          <span className="brand__name" aria-hidden="true">
            CAPTAIN<span className="brand__dot">.</span>
          </span>
        </button>

        <nav className="top-nav" aria-label="Main">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`top-nav__item ${active === tab.id ? 'is-active' : ''}`}
              aria-current={active === tab.id ? 'page' : undefined}
              onClick={() => onNavigate(tab.id)}
            >
              <span className="top-nav__num" aria-hidden="true">
                {tab.number}
              </span>
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="masthead__right">
          <span className="masthead__place">
            APEX, NC <span aria-hidden="true">◆</span> DRAFT CENTRAL
          </span>
          <button
            type="button"
            className={`sound-toggle ${soundOn ? 'is-on' : ''}`}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Turn sounds off' : 'Turn sounds on'}
            onClick={onToggleSound}
          >
            {soundOn ? <IconSoundOn size={17} /> : <IconSoundOff size={17} />}
            <span>{soundOn ? 'SOUND ON' : 'SOUND OFF'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

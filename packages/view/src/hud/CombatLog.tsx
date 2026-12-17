import type { CSSProperties, ReactElement } from 'react';
import type { LogEntry, LogKind } from '../game/log';

/** How many entries the overlay keeps on screen; the log itself is unbounded. */
export const COMBAT_LOG_VISIBLE_ENTRIES = 8;

export type CombatLogProps = {
  readonly entries: readonly LogEntry[];
};

const panelStyle: CSSProperties = {
  pointerEvents: 'auto',
  width: 320,
  maxHeight: 148,
  overflowY: 'auto',
  padding: 8,
  borderRadius: 6,
  border: '1px solid #263441',
  background: 'rgba(14, 20, 27, 0.92)',
  fontSize: 11,
  lineHeight: 1.5,
};

const KIND_COLOR: Readonly<Record<LogKind, string>> = {
  cast: '#8fc7ff',
  move: '#8fffa0',
  turn: '#c8b46a',
  damage: '#ff9b8f',
  error: '#ff7b7b',
  outcome: '#7fe0a0',
  info: '#8fa3b8',
};

/** The last `COMBAT_LOG_VISIBLE_ENTRIES` entries, newest last, scrollable. */
export function CombatLog({ entries }: CombatLogProps): ReactElement {
  const visible = entries.slice(-COMBAT_LOG_VISIBLE_ENTRIES);

  return (
    <div style={panelStyle}>
      {visible.length === 0 ? (
        <span style={{ color: '#5c6c7d' }}>No actions yet.</span>
      ) : (
        visible.map((entry) => (
          <div key={entry.seq} style={{ color: KIND_COLOR[entry.kind] }}>
            {entry.text}
          </div>
        ))
      )}
    </div>
  );
}

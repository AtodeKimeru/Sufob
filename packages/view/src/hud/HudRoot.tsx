import type { CSSProperties, ReactElement } from 'react';
import type { LogEntry } from '../game/log';
import { CombatantPanel } from './CombatantPanel';
import { CombatLog } from './CombatLog';
import { OutcomeBanner } from './OutcomeBanner';
import { RoundIndicator } from './RoundIndicator';
import { SpellBar } from './SpellBar';
import type { HudStatus, HudViewModel } from './view-model';

export type HudRootProps = {
  readonly view: HudViewModel | null;
  readonly log: readonly LogEntry[];
  readonly selectedSpellId: string | null;
  readonly status: HudStatus;
  readonly onSelectSpell: (spellId: string) => void;
  readonly onEndTurn: () => void;
};

/**
 * Layout shell only: no kernel import, no state, no rules. It renders the status
 * notice until the renderer is ready and the view model is valid.
 *
 * The shell ignores pointer events so the canvas stays clickable in the middle of
 * the screen; every panel that accepts clicks re-enables them (`pointerEvents`).
 */
export function HudRoot({
  view,
  log,
  selectedSpellId,
  status,
  onSelectSpell,
  onEndTurn,
}: HudRootProps): ReactElement {
  if (status.kind !== 'ready' || view === null || !view.valid) {
    return <div style={noticeStyle}>{statusNotice(status, view)}</div>;
  }

  const player = view.combatants.find((combatant) => combatant.isPlayer);
  const enemies = view.combatants.filter((combatant) => !combatant.isPlayer);

  return (
    <div style={shellStyle}>
      <div style={topRowStyle}>
        <div style={roundPanelStyle}>
          <RoundIndicator
            round={view.round}
            activeName={view.activeName}
            isPlayerTurn={view.isPlayerTurn}
          />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {player === undefined ? null : <CombatantPanel combatant={player} />}
          {enemies.map((enemy) => (
            <CombatantPanel key={enemy.id} combatant={enemy} />
          ))}
        </div>
      </div>

      <div style={bottomRowStyle}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'auto' }}>
          <SpellBar
            spells={view.spells}
            selectedSpellId={selectedSpellId}
            disabled={!view.canIssueCommands}
            onSelectSpell={onSelectSpell}
          />
          <button
            type="button"
            disabled={!view.canIssueCommands}
            onClick={onEndTurn}
            style={endTurnStyle(!view.canIssueCommands)}
          >
            End turn (Space)
          </button>
        </div>
        <CombatLog entries={log} />
      </div>

      <OutcomeBanner outcome={view.outcome} />
    </div>
  );
}

function statusNotice(status: HudStatus, view: HudViewModel | null): string {
  if (status.kind === 'error') {
    return status.message;
  }
  if (status.kind === 'starting') {
    return 'Starting renderer…';
  }
  return view === null ? 'Combat state unavailable.' : 'Combat state is invalid.';
}

const noticeStyle: CSSProperties = {
  pointerEvents: 'auto',
  position: 'absolute',
  top: 12,
  left: 12,
  padding: '8px 12px',
  borderRadius: 6,
  border: '1px solid #263441',
  background: 'rgba(14, 20, 27, 0.92)',
  fontSize: 12,
};

const shellStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: 8,
  padding: 12,
  pointerEvents: 'none',
};

const topRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const bottomRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: 12,
};

const roundPanelStyle: CSSProperties = {
  pointerEvents: 'auto',
  padding: '8px 12px',
  borderRadius: 6,
  border: '1px solid #263441',
  background: 'rgba(14, 20, 27, 0.92)',
  fontSize: 12,
};

function endTurnStyle(disabled: boolean): CSSProperties {
  return {
    alignSelf: 'flex-start',
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #2c3d4d',
    background: '#141c25',
    color: disabled ? '#5c6c7d' : '#e8eef5',
    fontSize: 12,
    cursor: disabled ? 'not-allowed' : 'pointer',
  };
}

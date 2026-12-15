import type { CSSProperties, ReactElement } from 'react';
import type { HudCombatant } from './view-model';

export type CombatantPanelProps = {
  readonly combatant: HudCombatant;
};

const baseStyle: CSSProperties = {
  pointerEvents: 'auto',
  minWidth: 132,
  padding: 8,
  borderRadius: 6,
  border: '1px solid #263441',
  background: 'rgba(14, 20, 27, 0.92)',
  fontSize: 12,
  lineHeight: 1.5,
};

/** Name, HP bar with `hp/maxHp`, AP, MP, active/defeated styling. */
export function CombatantPanel({ combatant }: CombatantPanelProps): ReactElement {
  const ratio = combatant.maxHp > 0 ? Math.min(1, Math.max(0, combatant.hp / combatant.maxHp)) : 0;

  const style: CSSProperties = {
    ...baseStyle,
    opacity: combatant.defeated ? 0.55 : 1,
    borderColor: combatant.isActive ? '#f2d64b' : '#263441',
  };

  return (
    <div data-active={combatant.isActive} data-defeated={combatant.defeated} style={style}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <strong>{combatant.name}</strong>
        <span style={{ color: '#8fa3b8' }}>
          {combatant.defeated ? 'Defeated' : combatant.isActive ? 'Active' : ''}
        </span>
      </div>
      <div
        style={{
          height: 8,
          margin: '6px 0',
          borderRadius: 4,
          background: '#0b1118',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${Math.round(ratio * 100)}%`,
            height: '100%',
            background: combatant.isPlayer ? '#3f8ddd' : '#c9524a',
          }}
        />
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <span>
          HP {combatant.hp}/{combatant.maxHp}
        </span>
        <span>AP {combatant.ap}</span>
        <span>MP {combatant.mp}</span>
      </div>
    </div>
  );
}

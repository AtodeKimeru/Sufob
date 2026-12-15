import type { CSSProperties, ReactElement } from 'react';
import type { HudSpell } from './view-model';

export type SpellBarProps = {
  readonly spells: readonly HudSpell[];
  readonly selectedSpellId: string | null;
  readonly disabled: boolean;
  readonly onSelectSpell: (spellId: string) => void;
};

const barStyle: CSSProperties = {
  pointerEvents: 'auto',
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
};

function buttonStyle(selected: boolean, disabled: boolean): CSSProperties {
  return {
    padding: '6px 10px',
    borderRadius: 6,
    border: `1px solid ${selected ? '#f2d64b' : '#2c3d4d'}`,
    background: selected ? '#26313d' : '#141c25',
    color: disabled ? '#5c6c7d' : '#e8eef5',
    fontSize: 12,
    cursor: disabled ? 'not-allowed' : 'pointer',
  };
}

/**
 * One button per known spell of the active combatant. A spell is disabled when it
 * costs more AP than the active combatant has, or when commands are not allowed.
 */
export function SpellBar({
  spells,
  selectedSpellId,
  disabled,
  onSelectSpell,
}: SpellBarProps): ReactElement {
  return (
    <div style={barStyle}>
      {spells.map((spell) => {
        const buttonDisabled = disabled || !spell.castable;
        return (
          <button
            key={spell.id}
            type="button"
            aria-pressed={spell.id === selectedSpellId}
            disabled={buttonDisabled}
            onClick={() => onSelectSpell(spell.id)}
            style={buttonStyle(spell.id === selectedSpellId, buttonDisabled)}
          >
            {spell.icon} {spell.name} · {spell.apCost} AP
          </button>
        );
      })}
    </div>
  );
}

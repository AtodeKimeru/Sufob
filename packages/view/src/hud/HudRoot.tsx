import type { ReactElement } from 'react';

export function HudRoot(): ReactElement | null {
  // Coarse HUD snapshot rendering arrives with the playback/HUD slices (ADR-001 F3+).
  // This shell consumes coarse HUD view models (AP, MP, HP, spell bar, combat log).
  return null;
}

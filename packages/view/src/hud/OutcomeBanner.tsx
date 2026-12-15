import type { CSSProperties, ReactElement } from 'react';
import type { GameOutcome } from '../game/game-loop';

export type OutcomeBannerProps = {
  readonly outcome: GameOutcome;
};

const bannerStyle: CSSProperties = {
  pointerEvents: 'auto',
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  padding: '18px 36px',
  borderRadius: 10,
  border: '1px solid #263441',
  background: 'rgba(11, 14, 17, 0.92)',
  fontSize: 28,
  letterSpacing: 2,
  textTransform: 'uppercase',
};

/** `Victory` / `Defeat`; renders nothing while the fight is ongoing. */
export function OutcomeBanner({ outcome }: OutcomeBannerProps): ReactElement | null {
  if (outcome === 'ongoing') {
    return null;
  }

  const won = outcome === 'player-win';

  return (
    <div style={{ ...bannerStyle, color: won ? '#7fe0a0' : '#ff7b7b' }}>
      {won ? 'Victory' : 'Defeat'}
    </div>
  );
}

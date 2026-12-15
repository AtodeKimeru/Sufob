import type { ReactElement } from 'react';

export type RoundIndicatorProps = {
  readonly round: number;
  readonly activeName: string;
  readonly isPlayerTurn: boolean;
};

/** `Round {n}` plus whose turn it is. Presentation only. */
export function RoundIndicator({
  round,
  activeName,
  isPlayerTurn,
}: RoundIndicatorProps): ReactElement {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
      <strong style={{ fontSize: 15 }}>Round {round}</strong>
      <span style={{ color: isPlayerTurn ? '#7fe0a0' : '#f2a0a0' }}>
        {isPlayerTurn ? 'Your turn' : `${activeName}'s turn`}
      </span>
    </div>
  );
}

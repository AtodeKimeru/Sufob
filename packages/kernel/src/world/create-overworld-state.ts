/**
 * Create initial overworld state — ADR-002 §5 F8 / OpenSpec change `suf-10-see-monster-groups-map`
 *
 * Creates an initial OverworldState from map rules, player character, and monster templates.
 * Constructs MonsterGroup.enemies from each anchor's monsterTemplateIds via
 * instantiateMonsterCharacter using the injected monsterTemplates catalog.
 * Returns error envelope if any templateId is not found in monsterTemplates.
 */

import type { MapRules } from '../map/types';
import type { Character } from '../character/character';
import type { OverworldState } from './events/types';
import type { MonsterGroup } from './types';
import type { MonsterTemplate } from '../monsters/templates';
import { instantiateMonsterCharacter } from '../monsters/templates';

/**
 * Creates an initial OverworldState from map rules, player character, and monster templates.
 * Constructs MonsterGroup.enemies from each anchor's monsterTemplateIds via
 * instantiateMonsterCharacter, using the injected monsterTemplates catalog.
 * Anchors are processed in (y, x) ascending order regardless of parse-time ordering.
 * Returns error envelope if any templateId is not found in monsterTemplates.
 */
export function createOverworldState(
  mapRules: MapRules,
  player: Character,
  monsterTemplates: Map<string, MonsterTemplate>
): { ok: true; value: OverworldState } | { ok: false; error: 'unknown-monster-template' } {
  const monsterGroups: MonsterGroup[] = [];
  const respawnTimers: Record<string, number> = {};

  const sortedAnchors = [...mapRules.mobGroupAnchors].sort(
    (a, b) => a.cell.y - b.cell.y || a.cell.x - b.cell.x
  );

  for (const anchor of sortedAnchors) {
    const enemies: Character[] = [];
    let index = 0;
    for (const templateId of anchor.monsterTemplateIds) {
      const template = monsterTemplates.get(templateId);
      if (!template) {
        return { ok: false, error: 'unknown-monster-template' };
      }
      enemies.push(instantiateMonsterCharacter(template, `${anchor.groupId}-${index}`));
      index++;
    }
    monsterGroups.push({
      id: anchor.groupId,
      cell: anchor.cell,
      enemies: Object.freeze(enemies),
    });
    respawnTimers[anchor.groupId] = 0;
  }

  return {
    ok: true,
    value: Object.freeze({
      player,
      currentMapId: mapRules.mapId,
      monsterGroups: Object.freeze(monsterGroups),
      respawnTimers: Object.freeze(respawnTimers),
    }),
  };
}

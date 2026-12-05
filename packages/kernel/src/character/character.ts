/**
 * Character state and result types for the simulation kernel.
 *
 * All fields are readonly: characters are immutable values produced by
 * {@link createCharacter} and transformed by command handlers that return new
 * instances.
 */

export type CharacterName = string & { readonly __brand: unique symbol };

export type SpellId = string;

export interface Character {
  readonly id: string;
  readonly name: CharacterName;
  readonly level: number;
  readonly experience: number;
  readonly attack: number;
  readonly defense: number;
  readonly speed: number;
  readonly vitality: number;
  readonly maxHp: number;
  readonly currentHp: number;
  readonly maxMp: number;
  readonly currentMp: number;
  readonly availableStatPoints: number;
  readonly spells: readonly SpellId[];
  readonly equipment: Record<string, unknown>;
}

export type CharacterResult = { ok: true; value: Character } | { ok: false; error: string };

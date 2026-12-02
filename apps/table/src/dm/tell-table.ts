import type { Campaign } from '../data.ts';
import { relayAvailable, sendTable } from '../remote/relay.ts';
import { tableRoom } from '../remote/room.ts';
import { level } from '../sheet.ts';

/**
 * The table's level and the heroes' names from the DM's book to the players' cards (offline Stage
 * 1490, ADR 0091): once when the book opens (it opens again after the DM changes the level, the
 * party or a name), and again a moment after a card says it is there, so a phone opened later
 * follows too. One small message for the whole table; only the web version has the relay.
 */
let timer = 0;

export function tellTable(campaign: Campaign, soon = 400): void {
  const first = campaign.heroes[0];
  if (!relayAvailable() || !first) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    void sendTable(tableRoom(campaign.id), {
      v: 1,
      campaign: campaign.id,
      level: level(first.sheet),
      heroes: campaign.heroes.map((hero) => ({ hero: hero.key, name: hero.name })),
    });
  }, soon);
}

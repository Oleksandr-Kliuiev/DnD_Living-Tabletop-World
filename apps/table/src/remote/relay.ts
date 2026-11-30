import type { PublicRoll } from '../link.ts';
import { readRemoteRoll, type RemoteRoll } from './message.ts';

/**
 * The table's side of the relay (ADR 0077): the DM's book listens to its room, a player's card posts
 * a roll. Only the web version at an http(s) address uses it (the native apps load from their own
 * schemes); everything works without it, and nothing waits on it.
 */
function base(): string | null {
  // LTW Player on Android serves the table from this address inside the app: no relay there.
  if (!/^https?:$/.test(location.protocol) || location.hostname === 'appassets.androidplatform.net')
    return null;
  return `${location.origin}/relay/v1/rooms/`;
}

export const relayAvailable = (): boolean => base() !== null;

/**
 * The book listens while it is open; the browser reconnects by itself after a drop. Each roll that
 * reads back correctly goes to `onRoll`. Returns the function that stops listening.
 */
export function listenRoom(
  room: string,
  campaign: string,
  onRoll: (roll: PublicRoll) => void,
): () => void {
  const at = base();
  if (!at || typeof EventSource === 'undefined') return () => undefined;
  const source = new EventSource(`${at}${room}/events`);
  source.addEventListener('roll', (event: MessageEvent<string>) => {
    try {
      const roll = readRemoteRoll(JSON.parse(event.data), campaign);
      if (roll) onRoll(roll);
    } catch {
      // Not a roll: ignored.
    }
  });
  return () => {
    source.close();
  };
}

/** What became of a sent roll: how many books heard it, or null when it did not get through. */
export async function sendRoll(room: string, roll: RemoteRoll): Promise<number | null> {
  const at = base();
  if (!at || !navigator.onLine) return null;
  try {
    const response = await fetch(`${at}${room}/rolls`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(roll),
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const answer = (await response.json()) as { heard?: unknown };
    return typeof answer.heard === 'number' ? answer.heard : null;
  } catch {
    return null;
  }
}

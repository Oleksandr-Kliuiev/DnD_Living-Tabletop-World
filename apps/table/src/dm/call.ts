import { current, show, type TvView } from '../link.ts';
import { callTitle } from './evening-extras.ts';

/**
 * «Позвать к броску на ТВ»: the call laid over what the TV shows now, named by the pressed
 * button's own data (a skill, an ability, a saving throw). False when the button names no roll.
 */
export function callOnTv(campaign: string, data: DOMStringMap): boolean {
  const title = callTitle(data);
  if (!title) return false;
  const now = current();
  const view: TvView = now?.campaign === campaign ? now.view : { kind: 'cover' };
  show(campaign, view, { title, detail: 'Бросают те, кого назовёт мастер' });
  return true;
}

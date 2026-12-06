import type { Campaign, Step } from '../data.ts';
import { h, icon, raw, type Html } from '../html.ts';
import { castButton, dmText } from './cards.ts';
import { marksOf } from './path.ts';

/**
 * A scene as a script (owner 2026-12-06, ADR 0110): numbered steps in the order the DM plays them.
 * The read-aloud opens the list; each person comes in with how they look (read aloud), how they
 * speak and their first line; a talk says what they answer and what they keep back; the last step
 * says when the scene is over and what to read on the way to the next one.
 */
const LABEL: Record<Step['kind'] | 'aloud', string> = {
  aloud: 'Прочтите вслух',
  do: 'Сделайте',
  enter: 'Входит',
  talk: 'Разговор',
  clue: 'Находка',
  roll: 'Бросок',
  end: 'Конец сцены',
};

const ICON: Record<Step['kind'] | 'aloud', Parameters<typeof icon>[0]> = {
  aloud: 'sound',
  do: 'flag',
  enter: 'people',
  talk: 'people',
  clue: 'search',
  roll: 'dice',
  end: 'next',
};

/** Words said by a person of the story, set as speech; the «» come from the text itself. */
const speech = (line: string): Html => h`<p class="say">${line}</p>`;

/** Words for the table, the same frame as the page's read-aloud but smaller. */
const aloud = (text: string, title: string): Html =>
  h`<div class="aloud is-step"><span class="aloud-label">${icon('sound')}${title}</span>${dmText(text, [])}</div>`;

function who(campaign: Campaign, step: Step): Html {
  const name = step.name ?? campaign.people.find((p) => p.key === step.person)?.name ?? '';
  if (!name) return raw('');
  return step.person && campaign.people.some((p) => p.key === step.person)
    ? h`<button type="button" class="ref person" data-act="person" data-key="${step.person}">${name}</button>`
    : h`<b>${name}</b>`;
}

function personStep(campaign: Campaign, step: Step): Html {
  const card = campaign.people.find((p) => p.key === step.person);
  const voice = step.voice ?? card?.voice;
  return h`
    ${step.look ? aloud(step.look, 'Как выглядит — вслух') : ''}
    ${voice ? h`<p class="voice"><span class="hint-label">Голос</span>${voice}</p>` : ''}
    ${step.line ? speech(step.line) : ''}
    ${step.text ? dmText(step.text) : ''}
    ${
      step.topics?.length
        ? h`<p class="topics-label"><span class="hint-label">Если спросят</span></p><dl class="topics">${step.topics.map(
            (t) => h`<div><dt>${t.ask}</dt><dd>${speech(t.say)}</dd></div>`,
          )}</dl>`
        : ''
    }
    ${step.keep ? h`<p class="keep"><span class="hint-label">Не скажет</span>${step.keep}</p>` : ''}`;
}

function clueStep(campaign: Campaign, step: Step): Html {
  const clue = step.clue ? campaign.clues.find((c) => c.key === step.clue) : undefined;
  const handout = step.handout ? campaign.handouts.find((x) => x.key === step.handout) : undefined;
  const found = clue ? marksOf(campaign).found.includes(clue.key) : false;
  return h`
    ${clue?.appearance ? aloud(clue.appearance, 'Когда осмотрят — вслух') : ''}
    ${clue?.statement ? h`<p class="meaning"><span class="hint-label">Что это значит</span>${clue.statement}</p>` : ''}
    ${step.text ? dmText(step.text) : ''}
    <div class="step-actions">
      ${clue ? h`<button type="button" class="tag${found ? ' is-found' : ''}" data-act="clue" data-key="${clue.key}">${found ? icon('check') : icon('search')}${clue.name}</button>` : ''}
      ${handout ? h`<span class="line-button is-static">${icon('scroll')}<span>${handout.title}</span>${castButton({ kind: 'handout', handout: handout.key }, '', 'is-small')}</span>` : ''}
    </div>`;
}

function endStep(step: Step, next: string | undefined): Html {
  return h`
    ${step.bridge ? aloud(step.bridge, 'Переход — вслух') : ''}
    ${step.text ? dmText(step.text) : ''}
    ${next ? h`<button type="button" class="cast is-wide is-quiet step-next" data-act="step-next">${icon('next')}<span>Дальше: ${next}</span></button>` : ''}`;
}

function body(campaign: Campaign, step: Step, next: string | undefined): Html {
  switch (step.kind) {
    case 'enter':
    case 'talk':
      return personStep(campaign, step);
    case 'clue':
      return clueStep(campaign, step);
    case 'end':
      return endStep(step, next);
    default:
      return step.text ? dmText(step.text) : raw('');
  }
}

function item(
  campaign: Campaign,
  kind: Step['kind'] | 'aloud',
  content: Html,
  step?: Step,
  next?: string,
  endLabel = LABEL.end,
): Html {
  const name = step && (kind === 'enter' || kind === 'talk') ? who(campaign, step) : raw('');
  return h`<li class="step is-${kind}">
    <div class="step-head"><span class="step-kind">${icon(ICON[kind])}${kind === 'end' ? endLabel : LABEL[kind]}</span>${name}</div>
    ${step?.when ? h`<p class="when">${step.when}</p>` : ''}
    ${content}${step ? body(campaign, step, next) : ''}
  </li>`;
}

/**
 * The script of a page: its read-aloud as the first step (when given), then its steps.
 * `next` names what the last step's button turns to.
 */
export function script(
  campaign: Campaign,
  steps: readonly Step[],
  opening: string | undefined,
  next: string | undefined,
  endLabel = LABEL.end,
): Html {
  return h`<ol class="script">
    ${opening ? item(campaign, 'aloud', h`<div class="aloud is-step">${dmText(opening, [])}</div>`) : ''}
    ${steps.map((step) => item(campaign, step.kind, raw(''), step, next, endLabel))}
  </ol>`;
}

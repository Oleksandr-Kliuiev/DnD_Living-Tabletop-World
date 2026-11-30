import { describe, expect, it } from 'vitest';

import { familyOf } from './families.ts';

describe("the library's families", () => {
  it.each([
    ['Детективный нуар о судебной ошибке', 'noir'],
    ['Политический шпионский триллер', 'noir'],
    ['Готический хоррор', 'dark'],
    ['Дарк-фэнтези: нисхождение в мир мёртвых', 'dark'],
    ['Научная фантастика', 'scifi'],
    ['Соларпанк и первый контакт', 'scifi'],
    ['Семейное путешествие между островами', 'light'],
    ['Комическое фэнтези', 'light'],
    ['Эпическое военное фэнтези', 'fantasy'],
    ['', 'fantasy'],
  ])('%s → %s', (genre, family) => {
    expect(familyOf(genre)).toBe(family);
  });
});

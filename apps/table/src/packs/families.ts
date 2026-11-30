/**
 * The library's filter (offline Stage 1330): the campaigns' genres are written freely (52 ways for
 * 53 books), so the shelf groups them into five families by their words, darkest first.
 */
export const FAMILIES = [
  { id: 'noir', name: 'Детективы и нуар', test: /нуар|детектив|триллер|шпион|расследован/i },
  { id: 'dark', name: 'Тёмное и готика', test: /тёмн|темн|дарк|готич|хоррор|мёртв/i },
  {
    id: 'scifi',
    name: 'Фантастика',
    test: /научн|космич|соларпанк|планетар|времени|фантастик/i,
  },
  {
    id: 'light',
    name: 'Лёгкие и семейные',
    test: /семейн|сказоч|уютн|комед|комическ|романтич|ремесл|гостеприим|созидат|спортивн/i,
  },
  { id: 'fantasy', name: 'Фэнтези и приключения', test: /./ },
] as const;

export type Family = (typeof FAMILIES)[number]['id'];

export function familyOf(genre: string): Family {
  return (FAMILIES.find((family) => family.test.test(genre)) ?? FAMILIES[4]).id;
}

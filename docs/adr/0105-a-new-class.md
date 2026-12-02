# 0105. A new class: how a class beyond the four comes into the books, and the Barbarian first

- Status: **Accepted** 2026-12-02 by the owner's answers on queue 3
  (`reviews/OWNER_TABLE_QUEUE_3_2026-12-02.json`: «Добавить новые классы», «Во все 53 книги», «Все
  восемь»). Every detail below is the session's (S) and stays the owner's to overrule.
- Amends: ADR 0085 (a class's subclass on the card), ADR 0102 (a hero's build), ADR 0104 (the
  count of a fight).
- Context: the library's 392 heroes were Fighters, Rogues, Clerics and Wizards, about two of each
  in a book. The owner asked for the other eight classes of the rules, in every book — the 29
  without arms too, where a class is the rules under the book's own look.

## Decision

1. **A class is added whole, a stage each**, in this order: Barbarian, Monk, Paladin, Ranger,
   Bard, Druid, Sorcerer, Warlock. A stage gives the class:
   - its features on the card for levels 1 to 20, from the SRD 5.2.1 class table, and its one
     subclass there (`apps/table/src/player/classes/<class>.ts`);
   - three builds (`scripts/table-packs/hero-builds.ts`) and what the class gives whatever the
     build — hit die, saving throws, whether it casts (`CLASS`);
   - its place in the count of a fight (`fight-balance.ts` `heroDamage`);
   - its heroes: one in each book that can give one.
2. **A hero takes a new class from a class the book has two of** (`ORIGIN`; a Barbarian from a
   Fighter), so a book keeps a hero of each class it had. Not a hero of the book's smallest party:
   the heroes a table of three or four is offered first stay the four trades, and a new class is
   picked in «Кто играет» or comes with a larger table. Among the others the hero whose
   description calls for the class most, the later in the book's order among equals
   (`convert`; `node scripts/hero-builds/cli.ts --class <id>`). The choice is written beside the
   editions and is the place to say otherwise.
3. **The build makes the class**: a build of another class changes the sheet's class, saving
   throws and hit points, and takes the spells where the new class has none. The edition's own
   sheet is not rewritten.
4. **A book without arms names a class's features in its own tone** (`sheet.plain`, set by the
   builder): the rules are the same, the words are not — a Barbarian's «Ярость» is «Напор» there,
   «Бешенство» is «Разгон». The class and subclass keep their names: they are the rules'.
5. **The Barbarian** (this stage): Rage with its uses and damage by the table, Danger Sense,
   Reckless Attack, Primal Knowledge, Feral Instinct, Instinctive Pounce, Brutal Strike with its
   later effects, Relentless Rage, Persistent Rage, Indomitable Might; the Path of the Berserker's
   Frenzy, Mindless Rage, Retaliation and Intimidating Presence. Unarmored Defense is in the
   build's armour class (10 + Dexterity + Constitution, a shield on top), the Extra Attack and
   Fast Movement in the sheet at the fifth level. A d12 for hit points.

## Consequences

- 40 books have a Barbarian. Thirteen do not: three have four heroes and the others one Fighter,
  or all of them in the smallest party.
- A hero's portrait and description were written for a Fighter; a Barbarian without armour may
  not look it. The file beside the editions is where a hero is given back.
- A table that played a hero as a Fighter finds a Barbarian after the new pack: its card keeps
  its hit points and marks, and gets the new sheet and features.
- The class's Weapon Mastery and its choice of skills at the third level are left out, as the
  first four classes' choices are.

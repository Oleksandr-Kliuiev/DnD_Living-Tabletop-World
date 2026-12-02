# Authored campaign packs

Read the selected campaign's README and AGENTS only. These are original shipped content, not
runtime AI responses or historical test fixtures. Keep player-safe material separate from DM
secrets. Read JSON datasets by field/key; do not load whole generated packages or raster assets.
CampaignPackage references use private local keys; canonical IDs come from the existing server
allocator. No future situation is an executed fact. Art provenance and hashes belong to the pack.

`assets/table-editions/heroes.json` (offline Stage 1630) says of each hero what the table needs
and no edition says — first its `gender` (`m`/`f`), read from the hero's name, description and
portrait. A new hero gets an entry; `scripts/table-packs/books.test.ts` fails without one.

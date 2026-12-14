# Sector Workshop — Character Creator Beta

**Start at the tool hub:** Extract the ZIP and open `site/index.html`.
Open `index.html` at the archive root for the standalone creator.

A standalone level-one generator. Open **index.html** in Edge, Chrome, Firefox, or Safari.
The single HTML file includes the interface and rules engine, so it can run offline. Compatible with Stars Without Number: Revised Edition.
Design, Audit, and Character Sheet are views on the same page, not separate pages. Each section has an i button with a concise rules guide and printed page numbers.

- **Design:** Expand each section or use Open All / Close All. The Physical dice setting
  lets you enter every face or all six ordered attribute totals; Digital dice rolls locally. Audit distinguishes entered totals from recorded dice. The Learning checklist tracks the two picks and preserves existing choices. Each attribute has a compact i button for typical skill pairings; the GM still chooses the stat for each check. Starting gear is either a package
  or a starting-credit roll with purchases.
- **Audit:** Open each numbered event to inspect the exact roll or change, timestamp, rules
  source, and resulting stats. The current calculation table shows how each derived result
  was produced. Replacing a roll or selection preserves its previous values in history.
- **Background rolls:** Each Growth or Learning roll shows its die, resulting
  skill and rank or attribute increase, and any remaining choice. Saved rolls
  show these results without needing to be rolled again.
- **Character Sheet:** Open it from the top tab or the button below the last Design section. Click an attribute or its value for typical skill pairings. Click a skill, focus, or gear name for its in-app description and printed page reference. No rules links open a site or document. Print or save to PDF. Export JSON carries the character, raw event
  history, calculations, and validation. Import creates a separate local draft. Browser
  storage is local to the browser/profile/file origin; export JSON for a portable backup.
  Close older beta tabs when upgrading. Changes to different drafts in updated
  tabs save independently; conflicting edits to the same draft are kept as
  separate copies in the Local character menu. The older save is not erased.

## Source layout

- `src/index.html`, `src/style.css`, `src/app.js`: front end, view controls and local storage.
- `src/engine.js`: standalone deterministic rules engine. Inputs include entered or rolled
  dice. It applies actions, derives current stats and validation, and records the audit.
- `src/data.js`: the separately editable rule tables and source page references.
- `src/help.js`: local summaries for skills, focuses, and equipment.
- `node build.mjs`: rebuild the self-contained `dist/index.html` and the static site in `dist/hub/`.
- `src/hub/`: independent home page, change log, resources, and usage notice. Open `dist/hub/index.html` to preview the front page. The creator stays offline-capable; outbound resources are confined to the separate Resources/Usage pages.
- `src/storage.js`: local draft revisions and conflict handling.
- `node --test tests/*.test.cjs`: exercise the engine and cross-tab storage with reproducible cases.

No Traveller assets, data, accounts or code. No server, API key, external library,
tracking, or network request is required for local use.

## Coverage and rulings

Canonical reference: Kevin Crawford, *Stars Without Number: Revised Edition*,
Deluxe Edition, Lightweight PDF (January 14, 2018 file), printed pp. 3–25,
29–43, 46–48, 61, 64–70 and 90. The rulebook itself isn't included in this package.
The Lightweight and earlier PDFs have the same character-creation rules.
The creator follows the corrected Punch reference to Unarmed Combatant (p. 23)
and Tinker's corrected gear modification reference (p. 90). Printed page 90
is the PDF viewer's page 94. There is no ruleset toggle.
Interaction reference: SWN Freebooter. This is an independent interface and rules engine, not a fork.

This builds standard level-one characters. The 20 backgrounds, custom background,
three full classes and all mixed Adventurer pairs, standard human foci, entry-level
psionics, all ten starting kits, and a personal gear catalog are included. Optional
Deluxe campaign modes (True AI, heroic advancement, space magic, transhuman packages)
and GM-defined origin bonuses are not automated. This is not a level-up tool.

For HP, this version uses the final-touches sequence on p. 24: floor the ordinary
d6 + CON total to 1, then apply Warrior and Die Hard bonuses. Class-specific wording
on p. 18 groups the Warrior +2 with the roll before specifying a 1 HP floor; use your
GM's ruling if that ordering differs at your table. The audit shows the adopted formula.

Optional random class uses one uniform d6 across all six choices. The class bonus focus
filters use conventional combat/non-combat classifications; p. 19 leaves uncertain
cases to the GM. Shield AC assumes the shield is effective against the attack. Inventory
encumbrance is item-based; Stowed small goods use bundle estimates where appropriate
(pp. 61, 70). For bullets, the final total depends on magazine size and actual packing.
Situational combat abilities, custom focus effects and encounter modifiers are noted or
resolved at the table; they are not permanent sheet bonuses.

This is an unofficial personal-play aid. No publisher art, book excerpts or full PDF
are bundled.

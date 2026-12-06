# Unified study model: migration plan

## What exists today
- Each study has exactly one **type** (card sort, survey, tree test, first click) stored on `studies.type`, with that type's settings in `studies.config`.
- Card sort cards and categories, and tree test menus, live in their own tables (`cards`, `categories`, `tree_nodes`) linked to the study.
- Four separate builders, four participant screens and four results screens, chosen by the study's type.
- One participant link per study (`/s/:slug`). Every answer is one row in `responses`, linked to the study and session.
- Live data right now: 10 studies (6 card sort, 3 survey, 1 tree test), 11 sessions, **0 responses**, no cards/categories/menu items, and no study has a participant link yet.

## The new shape
```text
Study ── title, description, one participant link
  └── Blocks (ordered)
        ├── Question   (single choice, multiple choice, rating scale, open text)
        ├── Card sort  (open or closed)
        ├── Tree test
        └── First click
```
- A new `study_blocks` table: study, position, kind, settings, plus an empty `rules` field reserved for future branching (e.g. "skip to block X if…"). Nothing reads it yet.
- `cards`, `categories` and `tree_nodes` gain an optional block link, so a study can hold several card sorts or tree tests.
- `responses` gains an optional block link: one response per block per session. Old responses without a block are treated as belonging to the study's first block.
- Nothing is dropped or renamed. `studies.type` and `studies.config` are kept but marked as retired.

## Migration steps (each step keeps the app working)
1. **Add** the new table and the optional links (additive only).
2. **Convert** every existing study into one block: a survey becomes one Question block per question, other types become one block of the same kind. Cards, categories and menu items are linked to their new block. Links (slugs) are untouched.
3. **Switch the app** to read blocks:
   - Participant: steps through blocks in order, reusing today's participant screens for each block; the link stays the same.
   - Preview: the same participant flow, nothing saved.
   - Responses: one section per block, reusing today's results screens; CSV export includes a block column.
   - Build: a document-style page with the title and description at the top, then blocks one after another, with a "+" between blocks to add one, and actions on each block to move it up or down, duplicate it or delete it. Each block's editing area reuses today's builder fields.
4. **Retire** the old per-type reading code once everything is on blocks.

## UI changes in the same pass
- Studies: the example drawings are replaced by a short list of example names; the Type column is removed.
- New study: one button that creates an empty "Untitled" study and opens it.
- The example studies are converted to blocks the same way, so they keep rendering through the real screens.

## Not in this pass
Branching logic, new research methods, AI features, any visual branding changes.

## Risk notes
- There are no responses yet, so the risk to existing data is low; the conversion still runs with checks so it can be repeated safely.
- The study builder gets rebuilt as part of this; you said earlier "don't change the study builder yet", and this request supersedes that.

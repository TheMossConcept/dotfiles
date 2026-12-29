---
name: penpot-website-design
description: Design a website in Penpot through the Penpot MCP — creates a new Penpot project and file, then builds desktop and mobile page designs inspired by (never copied from) example websites and following the user's design guidelines. Use when the user asks to design, mock up or prototype a website or landing page in Penpot. Needs three inputs — project name, example websites, design guidelines — and asks for any that are missing.
---

# Penpot website design

Builds a complete website design in a **new Penpot project**, driven entirely through the Penpot MCP.

## 1. Preconditions — stop if they fail

1. **Penpot MCP must be available.** Look for the tools `mcp__penpot__execute_code`,
   `mcp__penpot__export_shape`, `mcp__penpot__high_level_overview` (they may be deferred — load
   them with ToolSearch first). If they do not exist, **do not continue and do not fall back to
   another tool.** Tell the user: the Penpot MCP server is not set up; they need to add the Penpot
   MCP server to Claude Code and connect the Penpot MCP plugin from inside an open Penpot file,
   then run the skill again.
2. **The plugin must be connected.** Call `high_level_overview` (once per session), then run
   `return { mgmt: !!penpotMgmt, file: penpot.currentFile?.name }` with `execute_code`. If the call
   errors, ask the user to open Penpot and connect the MCP plugin.
3. **Project creation must be possible.** If `penpotMgmt` is `null`, file management is
   unavailable: stop and tell the user (they can enable it, or create the project and file
   themselves and open the file — then continue from step 3.2).

## 2. Inputs — ask for what is missing

| Input | Required | If missing |
| --- | --- | --- |
| Project name | yes | ask |
| Example websites (URLs, 2–6) | yes | ask — do not invent or pick your own |
| General design guidelines (audience, tone, purpose, must-have pages or features, text policy) | yes | ask — do not proceed on defaults |

Ask with AskUserQuestion or a plain question, and wait. Only continue once all three are known.
Optional extras the user may give: logo file, real copy, photos, brand colours.

## 3. Workflow

### 3.1 Research the examples (inspiration, not source)
Fetch each example site and note **patterns only**: navigation items, order of homepage sections,
how products/ordering/contact are presented, trust signals. Then write down, for yourself, 3–5
things the new design will do *differently* (layout, palette, typography, section order).
**Never copy** a site's layout 1:1, its copy, its images, its logo or its exact colour scheme.

### 3.2 Create the project and file
```js
const team = (await penpotMgmt.listTeams())[0]          // ask which team if there are several
const project = await team.createProject({ name: PROJECT_NAME })
const file = await project.createFile({ name: PROJECT_NAME + ' – design' })
await file.open()
```
If a project with that name already exists, ask before reusing it. After `open()`, re-acquire
`penpot.currentPage` etc. Rename the first page to `Website`. Do not rename, move or delete any
other project or file.

### 3.3 Decide the design system first
From the guidelines pick: a palette of ~8 named colours (background, surface, ink, primary,
accent, soft tint, line, muted), a heading font and a body font (check both exist with
`penpot.fonts.findByName` and list their weights), a radius scale and a spacing rhythm. Save the
palette as library colours. State the choice to the user in two lines; do not wait for approval.

### 3.4 Load the helper library
Set `storage.C`, `storage.headingFont`, `storage.bodyFont`, then run
`references/penpot-helpers.js` in one `execute_code` call. It provides `L.T` (text), `L.Box`
(flex board), `L.Rect`, `L.Img`, `L.Icon`, `L.Btn`, `L.Page`, `L.abs`, `L.cleanOrphans`.

### 3.5 Images
- Public URLs: `storage.img[key] = await penpot.uploadMediaUrl(key, url)`.
- Stock photos: Unsplash API with the key in `pass show personal_projects/travel_planner/unsplash-access-key`
  (`Authorization: Client-ID …`). Preview candidates before using them (build a temporary
  contact-sheet board, export it, delete it). Tell the user they are stand-ins.
- Local files (e.g. a logo): the plugin's `fetch` only exposes `.text()`/`.json()`. Downscale the
  file (ffmpeg), write it as base64 text, serve the folder on `127.0.0.1` with CORS **and**
  preflight headers (`Access-Control-Allow-Origin/-Methods/-Headers/-Private-Network`), then
  `atob` → `Uint8Array` → `penpot.uploadMediaData(name, bytes, 'image/png')`. Stop the server after.
- Blend modes do not show reliably in exports. For artwork on a coloured background, make a
  transparent PNG instead of using `multiply`.

### 3.6 Build the pages
One board per page, laid out left to right with a 200 px gap:
- Desktop, 1440 wide: home, plus every page the guidelines call for (for a shop: listing,
  product detail, basket/checkout).
- Mobile, 390 wide: at least the home page.
- Header and footer as **library components**; instance them on every page.

Build each page as a flex column of sections; build each section from nested `L.Box`es so the
structure is clean and everything has a semantic name. Build one page per one or two
`execute_code` calls — not everything in one.

**Text policy:** follow the guidelines. If they say nothing, use lorem ipsum for headlines and
body copy and real wording for interface labels (navigation, buttons, prices, form fields), and
say so in the summary.

### 3.7 Check every board
After each page: `export_shape` the board and look at it. Fix what you see, then continue.
- An export can time out — retry once. An export taken right after an edit can be stale — retry
  before debugging.
- Look for: empty or 100×100 boxes (children were never passed), reversed order, clipped text,
  unequal card heights (`alignItems = 'stretch'` + child `verticalSizing = 'fill'`), numbers that
  do not add up (totals, counts that should agree across pages).
- Finish each building call with `L.cleanOrphans()`.

### 3.8 Changes after the first version
- When asked to remove something the user might want back, set `hidden = true` instead of deleting
  and say so. Apply a change to the mobile board too when it mirrors the desktop one.
- Editing a component's main copy updates all its instances.

## 4. Finish
Report: the link (`penpot.location.href`), the boards built, the design system in one line, what
is placeholder (text, photos, names, numbers), which checks were and were not done, and anything
the guidelines asked for that was not built. Keep `storage` state in mind: if the
`penpot-website-to-railway` skill runs next, the design it needs is the file now open.

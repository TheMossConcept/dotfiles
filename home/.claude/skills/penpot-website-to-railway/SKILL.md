---
name: penpot-website-to-railway
description: Turn a Penpot website design into a working React prototype and deploy it to Railway as a static site (Docker image on Docker Hub, served by nginx). Use when the user asks to implement, build, ship or deploy a Penpot website design as a prototype, or right after the penpot-website-design skill when they want it live. Takes a Penpot design (explicitly, or implicitly the file open in the Penpot MCP) and derives the Railway project name from the Penpot project name.
---

# Penpot design → React prototype → Railway

Implements a Penpot website design as a statically served React frontend (no backend) and
deploys it to Railway. Infrastructure always comes from the files in `templates/`.

## 1. Inputs and preconditions

**The design.** One of:
- a Penpot link or file/project name the user gives → open it with
  `penpotMgmt.openFile(fileId)` (find it via `penpotMgmt.listProjects()` → `project.listFiles()`);
- nothing given, but the `penpot-website-design` skill just ran in this conversation, or a design
  file is already open in the Penpot MCP → use that file. Say which file you are using.
- none of the above → ask the user which design to use.

**The name.** `PROJECT_NAME` = the Penpot **project** name, lower-cased, every run of
non-alphanumeric characters replaced by one `-`, trimmed of `-`
(`The wee dairy - website` → `the-wee-dairy-website`). It names the Railway project, the Railway
service, the Docker image, the docker-compose network and the `pass` folder. Tell the user the
derived name before creating anything on Railway.

**Tools — check all before starting; stop and tell the user what is missing:**
- Penpot MCP connected (`mcp__penpot__execute_code` works). Needed to read the design.
- `docker info` works and the user is logged in to Docker Hub. `DOCKER_HUB_USER` = the logged-in
  user (default `niklasmoss`).
- `railway whoami` succeeds. If not, ask the user to run `! railway login` — you cannot log in
  for them.
- `pass` works (`pass ls` exits 0).
- Target repo: the current working directory. If it already contains an app, ask before overwriting.

## 2. Read the design

1. `penpotUtils.shapeStructure(penpot.root, 3)` → list the top-level boards (pages, desktop and
   mobile) and component mains.
2. `export_shape` every board and look at each one. These images are the specification.
3. Pull exact values rather than estimating: library colours (`penpot.library.local.colors`),
   fonts and sizes of text shapes, paddings/gaps of flex boards (`board.flex`), radii.
   `penpot.generateStyle(shapes, { type: 'css', withChildren: true })` helps for single sections.
4. Images: if the original sources are known from this conversation (URLs, local files),
   download those at sensible sizes (WebP, ≤ 1920 px wide). Otherwise `export_shape` with
   `mode: 'fill'` on each image shape and copy the saved file. Put them in `frontend/public/images/`.
5. Stick to the design. Do not invent colours, sections or copy that are not in it.

## 3. Implement the React app

Stack: **Vite + React + TypeScript**, `react-router` in declarative mode (`BrowserRouter`,
`Routes`), **CSS Modules** with design tokens as CSS variables. No UI framework, no backend.
Look up current docs (Context7) before using a library API.

```
frontend/
  index.html                 fonts, favicon, title
  public/images/             photos, logo
  src/
    main.tsx, App.tsx        providers and routes
    styles/tokens.css        colours, fonts, radii, spacing from the Penpot library
    styles/global.css        reset + shared type classes (.h1, .h2, .eyebrow, .lead, .container)
    data/                    placeholder content as typed data (products, people, lorem…)
    components/layout/       Header, Footer, layouts, ScrollManager
    components/ui/           Button, Icon, cards and other shared pieces
    pages/<page>/            one folder per Penpot board; one component per section
```

Rules:
- One route per desktop board. Links that exist in the design but have no board go to a single
  "coming soon" placeholder page — never to a dead link.
- Make it responsive with fluid sizes (`clamp`) and breakpoints so the 390 px layout matches the
  mobile board. Check there is no horizontal overflow.
- Interactions the design implies must work client-side (filters, option pickers, quantity,
  basket in `localStorage`, tabs, accordions). Anything needing a server (payment, sending a
  form) shows a short notice instead of pretending to succeed.
- Keep components between roughly 15 and 200 lines, one responsibility each; reuse before adding.
  Keep pure logic (totals, reducers, date helpers) out of components and cover it with a few
  Vitest unit tests.
- Format with Prettier (4 spaces, no semicolons, single quotes) and keep `npm run lint` clean.
- `frontend/package.json` needs the scripts `dev`, `build` (`tsc -b && vite build`), `lint` and
  `test` (`vitest run`) — `deploy.sh` and the Dockerfiles call them.

## 4. Infrastructure — copy the templates

Copy everything in `templates/` into the repo root, keeping paths:

| Template | Purpose |
| --- | --- |
| `Dockerfile` | production image: build with node, serve `dist/` with nginx on `$PORT` (default 80) |
| `nginx/default.conf.template` | nginx config with SPA fallback to `index.html` |
| `frontend/Dockerfile` | development image running the Vite dev server |
| `docker-compose.yml` | `frontend` dev service (5173, `docker compose watch`) and `website` production service (8080, profile `production`) |
| `deploy.sh` | lint + test, build and push the image, `railway redeploy` |
| `.dockerignore` | keeps the build context small |

Then replace **every** placeholder in the copied files and confirm none is left:

- `##PROJECT_NAME##` → the derived name
- `##DOCKER_HUB_USER##` → the Docker Hub user

```sh
grep -rnE '##[A-Z_]+##' Dockerfile docker-compose.yml deploy.sh nginx frontend/Dockerfile   # must print nothing
chmod +x deploy.sh
```
Do not change the templates' structure per project; if a project truly needs something different,
change the copy and tell the user why. Also add a `.gitignore` (`node_modules/`, `dist/`, `.env*`)
and a short `README.md` with the dev, local-production and deploy commands.

## 5. Verify locally before deploying

1. In `frontend/`: `npm install`, `npm run build`, `npm run lint`, `npm test` — all must pass.
2. `docker compose --profile production up --build -d website`, then check with curl that `/`,
   one deep route and one image return 200 (a deep route proves the SPA fallback).
3. Open each route in a browser tool at 1440 px and 390 px, scroll the page once so lazy images
   load, take a full-page screenshot and compare it with the Penpot export of the same board.
   Fix differences. Exercise the main interaction once (e.g. add to basket → basket page).
4. `docker compose --profile production down`.

## 6. Deploy to Railway

Creating a Railway project, pushing a public image and saving a token are outward-facing. State
the plan (project name, image name, pass entry) and get the user's go-ahead once, unless they
already asked for the deployment in this conversation.

```sh
# 1. Image first — the service is created from it
docker build --platform linux/amd64 -t ##DOCKER_HUB_USER##/##PROJECT_NAME##:latest .
docker push ##DOCKER_HUB_USER##/##PROJECT_NAME##:latest

# 2. Project (links the current directory), service and public domain
railway init --name ##PROJECT_NAME##
railway add --service ##PROJECT_NAME## --image ##DOCKER_HUB_USER##/##PROJECT_NAME##:latest --variables "PORT=80"
railway domain --service ##PROJECT_NAME## --port 80
```
A first push creates a public Docker Hub repository. If the user's account makes it private,
Railway cannot pull it until registry credentials are added to the service — tell the user.
If a Railway project with this name already exists, ask whether to reuse it (`railway link`)
rather than creating a second one.

### Project token → pass
`deploy.sh` authenticates with a **project token** read from `pass`.

1. Get the token. The CLI has no command for it. Either
   - ask the user to create one in the Railway dashboard (Project → Settings → Tokens, production
     environment) and paste it, **or**
   - if an account token is available in `RAILWAY_API_TOKEN`, try the public API
     (`POST https://backboard.railway.com/graphql/v2`, `Authorization: Bearer …`) with the
     `projectTokenCreate` mutation (`input: { projectId, environmentId, name }`; ids from
     `railway status --json`). This mutation is not confirmed in the docs — if it errors, fall
     back to asking the user.
2. Save it exactly like this (never echo the token anywhere else, never write it to a file in the repo):
   ```sh
   echo "##TOKEN##" | pass insert -e ##PROJECT_NAME##/RAILWAY_TOKEN
   ```
3. Check it: `pass show ##PROJECT_NAME##/RAILWAY_TOKEN` is non-empty, and
   ```sh
   curl -s https://backboard.railway.com/graphql/v2 -H "Project-Access-Token: $(pass show ##PROJECT_NAME##/RAILWAY_TOKEN)" \
     -H 'Content-Type: application/json' --data '{"query":"query { projectToken { projectId environmentId } }"}'
   ```
   returns a project id.

### Prove the pipeline
Run `./deploy.sh` once. It must finish with a successful `railway redeploy`. Then request the
generated domain until `/` and one deep route return 200 (allow a minute or two), and open it
once in a browser tool.

## 7. Finish
Report: the live URL, the Railway project/service name, the Docker image, the pass entry, the
routes built, what is placeholder or not wired up (payment, forms), which checks passed, and
anything that could not be verified. If any step failed or was skipped (token not created,
deploy not run), say so plainly and leave the exact command the user needs to run.

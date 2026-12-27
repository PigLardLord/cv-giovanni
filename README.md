# Giovanni Trovato — CV

The source of Giovanni Trovato's CV: a static web page in three layouts, the PDFs sent with applications, and the
audits that check both. The CV itself is at **https://piglardlord.github.io/cv-giovanni/** — nothing about the
candidate is restated here, so nothing here can go stale.

The code is open under the ISC licence, and the CV is not: [LICENSE](LICENSE) says which is which.

## What is here

A CV is `profile × locale × layout`.

- **The content** is one JSON file, `profiles/general/en.json`, and it is the single source of truth: every surface
  the CV has is generated from it. `config/cv-manifest.json` declares which profiles, locales and layouts exist.
- **The page** is HTML, CSS and ES modules with no build step. `index.html` loads `script.js`, which renders the
  profile through `renderers/` into one of two layouts: Technical Profile (`technical`), the CV's one layout and the
  one it opens in, and Nerd Mode (`nerd`), a screen-only view of the same CV (#231).
- **The PDF** is the page, printed. `npm run build:pdf` serves the site to a headless Chrome and prints Technical
  Profile, the one layout `config/cv-manifest.json` names as `pdf`, through `print.css` into `generated/`, where
  the Download PDF link of every layout finds it through `generated/manifest.json` (#231). Nothing there is
  committed: CI builds, audits and publishes its own. A cover letter is a page too: `letter.html`, printed beside
  the CV when a tailored profile carries one.

The page and the PDF share one DOM, one design and one set of words. The audits measure the printed file on paper
and as a stranger's parser reads it, and the page on screen.

## One source, every copy

Change `profiles/general/en.json`, and nothing else by hand:

| Copy         | How it follows                                                                              |
| ------------ | ------------------------------------------------------------------------------------------- |
| The web page | Published when a pull request merges                                                        |
| The PDF      | Printed from the page in the same run                                                       |
| LinkedIn     | `npm run linkedin` writes the fields that changed, ready to paste; `-- --done` remembers it |
| PrestoCV     | Import the PDF in the app                                                                   |

LinkedIn's terms forbid tools that write to it, so that copy is pasted by hand. `copies/linkedin.json` remembers what
was pasted, and every run of the gates says in its summary what is left.

LinkedIn has room the printed CV does not. `copies/linkedin-longer.json` holds the texts written for it, by field;
`null` keeps a field off LinkedIn. When the CV changes under one of them, `npm run linkedin` lists the field for
review: read the longer text against the CV, correct it if it needs it, then `-- --done "<field>"`.

## Running it

```bash
npm install
npm run serve
```

Then open the address it prints, with `/index.html` after it. `npm run serve` sends `no-store`, so the page is what
is on disk. Do not preview with `python -m http.server`: it sends no caching headers, and its heuristic caching has
shown this project a stale page more than once.

The server answers only this machine. `npm run serve -- --network` opens it to another device on the network,
and even then `applications/` is served to this machine alone — and only to a browser that has opened the second
address the server prints, the one ending in `?key=`. The key is new every run and never written to disk, so a proxy
or a tunnel in front of the port reaches the public CV and nothing tailored.

The URL chooses the CV:

| Parameter | Values                                                                                   |
| --------- | ---------------------------------------------------------------------------------------- |
| `layout`  | `technical` (the default), `nerd`; any other opens `technical`                           |
| `profile` | a profile the manifest declares — an unknown one fails visibly, rather than falling back |
| `lang`    | a locale the profile has; `en` today                                                     |

## Commands

| Command                  | What it does                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `npm test`               | Jest with JSDOM: the renderers, the domain, the rules the audits apply, and the repository's own rules |
| `npm run build:pdf`      | Prints Technical Profile from the page in headless Chrome, into the PDF every layout offers            |
| `npm run verify:pdf`     | Prints them, then runs `npm run audit:print` and `npm run audit:ats` on what it printed                |
| `npm run audit:print`    | Checks the printed PDFs on paper: the text layer and the pixels                                        |
| `npm run audit:ats`      | Parses the PDF the way a stranger's parser would, and reports what it recovers                         |
| `npm run audit:ats:base` | Reads the base branch's print and this one with the base branch's parser, when a change touches both   |
| `npm run audit:screen`   | Opens each layout in headless Chrome and checks what a reader copies off the page                      |
| `npm run format`         | Formats the tree with Prettier; `npm run format:check` only checks it                                  |

## How it is built

Ports and adapters:

- `domain/` — the CV model and the lexicons for dates, places and section names. No framework, no I/O.
- `core/` — application services: loading and resolving the profile, the locale and the layout, naming the PDFs,
  the cover letter's words, parsing and scoring what an ATS recovers. No markup, typography or colour, which
  `tests/CoreHasNoUI.test.js` enforces.
- `interfaces/` — the port the renderers implement.
- `renderers/` — the page's DOM renderers, each extending `renderers/BaseRenderer.js`.
- `adapters/` — Nerd Mode's Swift source layout, the local app's API routes, files, scripts and inference backends,
  and the writer the build saves its PDFs through.
- `scripts/` — generation, the audits and the development server.
- `locales/` — labels and interface strings for i18next. `vendor/` — i18next and the fonts, checked in so the page
  runs straight off the file tree.

`AGENTS.md` holds the product rules and the decisions already settled; `CLAUDE.md` is the map for coding agents.

## The audits

The PDF a recruiter downloads is the page, printed by Chrome, so the page is measured twice: on paper and on screen.
Printing needs Chrome — `CHROME_PATH` overrides where `npm run build:pdf` looks — and without one the build exits 2
and writes nothing, because a run that did not happen must never read as a pass. Nothing it writes is committed:
CI builds, audits and publishes its own.

- `npm run audit:print` reads the PDFs the build printed, from the text layer and the pixels on the paper: format,
  page count, the text an ATS looks for, reading order in both of the orders parsers read, contrast word by word,
  margins, the typefaces actually used, no Type 3 font and no image, no line of prose past 80 characters,
  Nerd Mode's dates inside their column, and reports each page's room left, warning when a last page has less than
  one line free. It exits 2 when a PDF was never built.
  Report: `docs/PRINT_AUDIT.md`.
- `npm run audit:ats` parses the generated PDF with no knowledge of the profile and diffs what it recovered against
  what was written. It reports Recoverability, never a pass mark. Report: `docs/ATS_AUDIT.md`.
- `npm run audit:ats:base` asks what `audit:ats` cannot: whether a change to both the CV and the parser passes
  because the grader moved. When the change touches both, it builds the base branch's print in a temporary worktree
  and fails on a field the base branch's parser recovered from that print and loses from this one, unless the pull
  request carries the label `ats-trade-accepted`. CI runs it on every pull request; it writes no report file.
- `npm run audit:screen` selects the CV in headless Chrome, at a desktop, a tablet and two phone widths, and checks
  what a reader copies: the CV whole, no two words welded together, every skill under its own category, every
  language with its level, and nothing the data did not write. It reads the lines the CV is laid on, too: none starts
  or ends with a separator, and no period is split across two, but for a period wider than its line, which may break
  after its dash. No text, nor the syntax Nerd Mode's editor draws, runs more than half a pixel past its column or out
  of the viewport, and the page does not scroll sideways, since text held together cannot wrap. No row the editor
  wraps a line onto opens with syntax that closes the row above it, such as a lone `",`. It checks that the
  first screen holds still while it loads, and that the Download PDF link, the page's one download control, does its
  job: hidden when there is no PDF, on the first screen, shown once, tall enough to tap on a phone, its label on one
  line, and a focus ring a keyboard user can see. Like the build it needs Chrome, and it exits 2 when it finds none,
  or when `npm run build:pdf` has not written the manifest that offers the download.
  Report: `docs/SCREEN_AUDIT.md`.

## Every published CV

What is published is what `config/cv-manifest.json` lists: every profile and locale in it. With no `--profile`,
`npm run build:pdf` prints each of them in Technical Profile into `generated/`, writes one `generated/manifest.json`
naming all their files — which is what lets the page offer a download in each language — and the three audits
score each of them, failing the run if any fails. The public CV keeps its reports' names in `docs/`; every other
published CV writes its own beside them, with its profile and locale in the name. A profile
under `profiles/` that the manifest does not list is refused with a sentence saying so: the page loads no such
profile, so there would be nothing to print. Building one published CV by name rewrites the download list with that
CV's files alone, so the page offers only it until the next run with no `--profile`.

## Applications

A CV tailored to a named employer lives in `applications/`, which git ignores: this repository is public, and a
committed application would publish where the candidate applied. `npm run build:pdf -- --profile=<path>` builds
from that profile into a folder beside it, the audits take the same `--profile`, `--layout <name>` is accepted only
for the layout every CV is printed in, and a `letter` in the profile
adds a cover letter, printed from `letter.html` and checked by `npm run audit:print` too. CI never prints one, since
the published profile has none, and the site leaves `letter.html` out: published, it could only say there is no
letter. A tailored CV leaves the machine only as an attached PDF.

## The local app

`npm run serve` also answers the local app's API, the first step away from driving the pipeline from a shell. Each
endpoint hands its request to one service in `core/` and answers with what that service returns, so the browser and
the command line run the same code. [`docs/LOCAL_API.md`](docs/LOCAL_API.md) is the reference: every request, answer
and status code, the files a job writes, how it is built, and what to do when it fails.

| Endpoint                                 | What it does                                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /api/profile`                       | Reads `profiles/general/en.json`                                                               |
| `PUT /api/profile`                       | Writes it, refusing a profile without the shape the renderers read, with every problem         |
| `GET /api/inference`                     | Says which backend a run would use, and how it is charged, before any run                      |
| `POST /api/applications`                 | Creates an application: the advert, and a copy of the general profile to tailor                |
| `POST /api/applications/<name>/match`    | Runs `npm run audit:ats` with the application's profile and advert                             |
| `POST /api/applications/<name>/build`    | Runs `npm run build:pdf` with the application's profile                                        |
| `POST /api/tailorings`                   | Queues a tailoring of the CV to an advert, and answers 202 at once with its id and an estimate |
| `GET /api/tailorings/<id>`               | Answers the job's state — queued, running, ready or failed — and the seconds left              |
| `GET /api/tailorings/<id>/cv`, `/letter` | A ready job's CV or letter, as a PDF named for a recruiter; 409 before, 404 if it failed       |

It answers only this machine: its browser holding the run's key, as `applications/` does, or a program sending
`Authorization: Bearer` with the token the server keeps in `~/.config/mycv/api-token` and names on start. Either
way, only requests made directly from this machine and from the page the server serves.

A tailoring takes minutes, so it is a job. Jobs run one at a time, in order of arrival, and each lives in
`applications/<id>/` — the advert, the options and the job's state — so it survives the server stopping; a job that
was running when it stopped is marked failed, as interrupted. One server on a checkout runs the queue, and says so
in `applications/.queue-lock.json`: a second one started on the same tree answers the jobs' state from disk, refuses
new ones naming the process that runs them, and takes the queue over once that process has stopped — or died, since a
lock whose process is gone is taken over. A request takes `advert` and, optionally, `cv`, `letter`,
`language`, `model`, `effort`, `layout`, `auditRetries` and `auditGate`; anything else is refused, naming what is
accepted. The estimate is the median of the last ten jobs like it that ended ready, or a seed until there are ten,
and the answer says which.

A job asks the model, with the job's model and effort, to tailor the CV it starts from to the advert — choosing,
ordering and rewording, never adding — and to name, for every role, achievement and career highlight, the item of
that CV it comes from. `core/ProvenanceCheck.js` then holds the answer to its sources before anything else happens: a
figure, a date, a name or a technology its source item does not state, a role whose employer, title or period
changed, an identity field rewritten, a skill the CV does not list — each fails, and goes back to the model with what
failed, at most twice. A job still failing after that ends failed, with every failure. What the advert requires and
the CV does not evidence comes back as a question, for the full CV, never as a line of the tailored one. A ready job
writes `applications/<id>/tailored.json`, the CV with its cover letter: the model writes the letter from the same
evidence, addressed as the advert addresses its contact — a form of address only when the advert writes one — and
stating only the salary and the start the defaults give; the job dates and signs it. A job in `de` is translated from
the English full CV, and the check reads it as a translation: German capitalises its nouns, so it holds the full CV's
names, the technologies and the figures rather than capitals. What the advert asks the letter for and nothing gave —
a salary expectation, a start date — comes back as a question. The system prompt is `prompts/tailor-cv.md`, sent byte
for byte. The check holds the tailored CV, never the report or the questions: those are the model's own words, shown
to the owner on this machine, and are read as such.

Then the job prints the CV and the letter from `applications/<id>/<language>.json`, in its one layout, and gates them:
`audit:ats`'s floors, `audit:print`, and the pages — the CV on two A4 pages, the letter on one. A document past its
pages goes back to the model, up to `auditRetries` times; a layout defect the copy cannot fix does not. When the last
print still fails, `auditGate` decides: on, the job fails with the results and nothing to download; off, it is ready
and its gate lists every failed check. An audit that did not run is never a pass. A ready job's documents download
from `GET /api/tailorings/<id>/cv` and `/letter`, named for a recruiter as the public CV's download is — the
candidate, the role and the document, the letter in the job's language: Ada-Lovelace-Senior-iOS-Engineer-CV.pdf,
Ada-Lovelace-Senior-iOS-Engineer-Cover-Letter.pdf, …-Anschreiben.pdf. A build that printed nothing fails the job
whatever the gate.

A tailoring subtracts from a CV that lists everything, so a job starts from the **full CV** its owner keeps in
`~/.config/mycv/full-cv/en.json` (or under `$XDG_CONFIG_HOME`), in the profile's shape; with none there, from the
published one. Beside it, `~/.config/mycv/full-cv/letter.json` holds what every letter is told — `salaryExpectation`, `startDate`
(`YYYY-MM` or `YYYY-MM-DD`) and `note` — and a request's `letter` overrides it field by field. A request's `cv` replaces
both CVs for that job. Both files stay outside the project and readable only by you: one other users can read is
refused, and a job keeps a copy of the CV it started from in `applications/<id>/source.json`.

`adapters/LocalApi.js` holds the routes, and `tests/LocalApi.test.js` fails when a route does more than pass its
request through.

The app asks a model through the claude CLI when this machine has it, on whatever the CLI is signed in to, which
for a Claude subscription means no charge per run. Otherwise it uses an API key, paid per run: put the key in
`~/.config/mycv/anthropic-api-key`, or under `$XDG_CONFIG_HOME`, readable only by you. A key file other users can
read is refused, and the key is sent to the Anthropic API and nowhere else. The CLI runs with no tools, no MCP
servers and no saved session, in an empty directory of its own.

To edit the general CV without touching its JSON, open the editor address `npm run serve` prints, which carries the
run's key. `editor.html` shows the profile as a form built from the shape in `core/ProfileShape.js`, beside the CV as
the site renders it, in any of the three layouts. Saving checks the profile first and marks each problem beside its
field; a save that is written updates `profiles/general/en.json` and the preview. The editor is not published with
the site, because it can only work where the local API does.

## Working on it

Work is tracked in GitHub issues and lands through pull requests. Every push and pull request runs the gates in GitHub Actions,
`.github/workflows/gates.yml`: formatting, the tests, the PDFs printed from the page, and the print, ATS and screen audits. A red audit fails the build, and a merge to `main` is published to GitHub Pages only after every gate on it has passed. A commit references its ticket with `Refs #N` and
never closes it — a person closes a ticket after the work has been audited, and `tests/TicketsCloseByHand.test.js`
fails on a closing keyword.

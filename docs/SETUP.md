# Setting up a computer from scratch

Use this when starting on a new computer, or when something is missing. An AI agent should run
the checks itself and **ask the owner before installing anything**.

## What is needed and why

| Tool | Why | Needed for |
|---|---|---|
| **Node.js 22+ (LTS)** | Runs the build tools and tests locally, so changes can be checked before they go online | Development only. Not needed to *use* the site |
| **Git** | Keeps the code in sync with GitHub | Development |
| **GitHub CLI (`gh`)**, signed in | Creating the repo, pushing, checking CI | Development and deploy |
| Python 3 + `ezdxf` *(optional)* | Runs the reference DXF validator locally (CI always runs it) | Optional |

Nothing needs to be installed to **use** the tool. It is a website. An AI that works directly on GitHub
(in the cloud) does not need any of this on your computer either; see [CONTINUING.md](CONTINUING.md).

## Windows (the main development machine)

Open PowerShell and check what is already there:

```powershell
node --version
git --version
gh --version
```

Install whatever is missing with winget (built into Windows 10/11):

```powershell
winget install --id OpenJS.NodeJS.LTS --exact
```

```powershell
winget install --id Git.Git --exact
```

```powershell
winget install --id GitHub.cli --exact
```

Then **close and reopen the terminal**, so the new programs are on PATH.

Sign in to GitHub. The project lives under the **plainworklabs-dev** account:

```powershell
gh auth login --hostname github.com --git-protocol https --web
```

It shows a one-time code and opens github.com. Make sure the browser is signed in as the right
account before entering the code. `gh auth status` shows which account is active, and
`gh auth switch` changes it. The owner's PC has two accounts signed in; **plainworklabs-dev** must be
the active one when pushing to this project.

## Get the code and run it

```powershell
cd $HOME\Documents
gh repo clone plainworklabs-dev/engrave-text
cd engrave-text
npm ci
npm run check
npm run dev
```

`npm run check` must end without errors. `npm run dev` prints a local address (http://localhost:5173)
to open in a browser.

Set the commit identity **for this repository only**. The repository is public, so commits must not carry
the owner's personal name or e-mail address; use the GitHub account's private "noreply" address instead:

```powershell
git config user.name "plainworklabs-dev"
```

```powershell
git config user.email "33841703+plainworklabs-dev@users.noreply.github.com"
```

(Run these inside the `engrave-text` folder. Without `--global` they do not change other projects.
`33841703` is the id of the plainworklabs-dev account: `gh api user --jq .id`.)

In the Claude desktop app, `.claude/launch.json` defines two servers for the browser pane:
`engrave-text-dev` (dev server) and `engrave-text-prod-preview` (serves the production build after `npm run build`).

## macOS / Linux

Same steps, with Node.js from https://nodejs.org (or `brew install node`), plus `brew install gh git`.

## Optional: validate DXF files locally with ezdxf

```powershell
winget install --id Python.Python.3.12 --exact
```

```powershell
pip install "ezdxf>=1.4,<2"
```

```powershell
npm run kit
```

```powershell
python scripts/validate_dxf.py magicart-kit tests/golden
```

## Troubleshooting

- **`node` not found right after installing:** open a new terminal. Old terminals keep the old PATH.
- **`npm warn install-scripts ... esbuild`:** harmless. npm 11 asks before running install scripts. esbuild
  (used by `tsx`) works without its postinstall step on Windows.
- **Tests fail right after `npm ci` on a fresh clone:** check that `.gitattributes` kept `tests/golden/*`
  byte-exact (no CRLF/LF conversion). `git config core.autocrlf` should not rewrite them; the attributes file marks them `-text`.
- **`Module "module" has been externalized for browser compatibility` during `npm run build`:** harmless.
  harfbuzzjs mentions a Node-only module that the browser build never uses. PowerShell shows it in red
  as an error, but the build continues and ends with `built in …`.
- **The page is blank in the browser:** open the developer console. The WASM file must be served next to the JS
  (Vite does this; do not move files in `dist/assets/`).

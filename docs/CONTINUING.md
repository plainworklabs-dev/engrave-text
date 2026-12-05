# Continuing the project (new computer, new AI session, someone else)

Written for the owner, in plain language. Technical setup steps are in [SETUP.md](SETUP.md).

## Where the project lives

- **GitHub is the master copy:** https://github.com/plainworklabs-dev/engrave-text. It holds all the code,
  the fonts with their licences, the tests, these docs, and the full history of every change. The live
  site is built from it automatically.
- **The owner's PC** has a complete copy too (the `engrave-text` folder, with the full history).
- **Not in GitHub, and that is fine:**
  - `node_modules/`, `dist/`, `magicart-kit/`: rebuilt by `npm ci`, `npm run build` and `npm run kit`.
  - **Chats with an AI.** A new session does not see old chats, so anything decided or learned
    (MagicART test results, font requests, why something was done) must be written into the docs:
    [MAGICART.md](MAGICART.md), [DECISIONS.md](DECISIONS.md), [ROADMAP.md](ROADMAP.md).
  - **Fonts added under "My fonts"** on the shop PC. They live only in that browser on that computer.
    If the browser's data is cleared, or on another computer, add them again.

Checked on 2026-12-06: a fresh copy from GitHub in an empty folder passed `npm ci` and `npm run check`
(171 tests, build, test kit byte-identical). Nothing needed lives only on the owner's PC.

## Three ways to continue

1. **An AI on a computer** (the Claude desktop app's Code tab, or another coding AI). Follow
   [SETUP.md](SETUP.md) once: install Node.js, Git and the GitHub CLI, then copy the project from GitHub.
   Claude reads [CLAUDE.md](../CLAUDE.md) by itself. Other AI tools read [AGENTS.md](../AGENTS.md), which
   points to the same file.
2. **An AI that works directly on GitHub** (for example Claude Code on the web, or another coding agent
   connected to the repository). Nothing needs to be installed on your computer: the agent's own machine
   runs `npm ci` and `npm run check`. Give it access to this repository only.
3. **Small text edits on github.com** (the pencil icon on a file). Fine for the docs. The checks still run.

To start a new AI session, a message like this is enough:

> This is the Engrave Text project (github.com/plainworklabs-dev/engrave-text).
> Read CLAUDE.md first and follow it. Then: *(what you want)*.

## Why a bad change cannot break the live site

- Every push to GitHub runs the checks: typecheck, all tests, the build and the DXF validation. The site
  is updated **only if everything passes**. If something fails, the live site stays on the last good
  version and GitHub e-mails the account about the failed run.
- Tests do not catch everything (for example a button in the wrong place). That is why the definition of
  done in [CLAUDE.md](../CLAUDE.md) asks the AI to look at the page in a browser, on desktop and phone widths.
- To look at a change before it goes live, ask the AI to **open a pull request** instead of pushing to
  `main`. The checks run on the pull request without changing the site; merging it publishes it.

## Undoing a change

Every change is saved as a commit, so nothing is lost. To undo one, ask the AI:
"revert the last change and push" (`git revert <commit>`, then `git push`). This adds a new commit that
undoes it, and the site goes back about a minute later.

Never rewrite the history of `main` (`git push --force`); see the branch protection below.

## Keeping it safe

- **The GitHub account plainworklabs-dev is the key.** Turn on two-factor authentication (GitHub →
  Settings → Password and authentication) and keep the recovery codes somewhere safe, printed or in a
  password manager. If the account were lost, only the copy on the PC would remain.
- **Branch protection (recommended):** GitHub → the repository → Settings → Rules → Rulesets →
  New branch ruleset. Target: the default branch. Turn on "Restrict deletions" and "Block force pushes",
  set it to Active and save. Normal pushes keep working; nobody (and no AI) can delete `main` or rewrite
  its history. Free for public repositories.
- **An extra backup (optional):** a full copy with all history, to keep on a USB stick or cloud drive:
  ```powershell
  git clone --mirror https://github.com/plainworklabs-dev/engrave-text.git engrave-text-backup.git
  ```
  (Files only, without history: on the GitHub page, Code → Download ZIP.)

## If the checks fail although nobody changed the code

`package-lock.json` pins the exact version of every library, so libraries never change by themselves.
What can change is the outside world: GitHub's checks use the current Node.js LTS version (`lts/*` in
`.github/workflows/ci.yml`) and current GitHub Actions. If a new version ever breaks the checks, the live
site keeps working on the last good version. Ask an AI: "The GitHub checks fail. Look at
`gh run view --log-failed` and fix it."

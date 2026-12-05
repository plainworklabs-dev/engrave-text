# Deployment (GitHub + GitHub Pages)

- **Repository:** `plainworklabs-dev/engrave-text` (public; free GitHub Pages needs a public repo)
- **Live URL:** https://plainworklabs-dev.github.io/engrave-text/
- **How it deploys:** every push to `main` runs `.github/workflows/ci.yml`. If typecheck, tests, build
  and DXF validation all pass, `dist/` is published to GitHub Pages. Pull requests run the checks without deploying.

## One-time setup

These steps were done once, on 2026-12-05 (the first run, with tests, build, ezdxf validation and deploy,
took about 30 seconds). Repeat them only for a new repository. Before the first push, set the
repository-only commit identity from [SETUP.md](SETUP.md), because the repository is public.

1. Create the repository (public) and push `main`:
   ```powershell
   gh repo create plainworklabs-dev/engrave-text --public --source . --remote origin --push
   ```
2. Turn on Pages with GitHub Actions as the source (Settings → Pages → Build and deployment → Source:
   **GitHub Actions**), or from the command line:
   ```powershell
   gh api repos/plainworklabs-dev/engrave-text/pages -X POST -f build_type=workflow
   ```
3. Re-run the workflow if the first run happened before Pages was enabled:
   ```powershell
   gh workflow run ci.yml
   ```

## Checking a deploy

```powershell
gh run list --limit 5
```

```powershell
gh run view --log-failed
```

The site updates a minute or two after a green run on `main`.

## Notes

- `vite.config.ts` uses `base: './'`, so the build works under `/engrave-text/` and would also work on a
  custom domain without changes.
- Hosting is free: GitHub Pages serves the static files and the browser does all the processing.
- A custom domain can be added later in Settings → Pages (and a `public/CNAME` file).

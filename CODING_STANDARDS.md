# Coding Standards

Code-level standards and architectural invariants for **`ricardobizerra/templates`**. This is the review-time source of truth for judgement calls.

## Repository Layout & Terms

- Use canonical terms from [GLOSSARY.md](GLOSSARY.md): **Harness**, **Stack**, **Overlay**, **Module**, **Composition**.
- Every ADR in `docs/adr/` uses the timestamped filename format `YYYY-MM-DD-HH-mm-ss-<slug>.md` and is indexed in [docs/README.md](docs/README.md).

## CLI Assembler (`cli/`)

- Keep `cli/` zero-dependency (Bun/Node standard library only) so `bunx github:ricardobizerra/templates init <dir>` stays fast and self-contained.
- Validate all CLI inputs strictly before touching the filesystem:
  - `--slug` must match `^[a-z][a-z0-9-]{1,62}$`
  - `--owner` must match `^[a-zA-Z0-9-]+$`
  - Every relative path in `overlay.json` must resolve inside the destination root without `..` traversal or symlink escapes.
- Drive prompts and validation from declarative stack/overlay metadata rather than repeating switch cascades across CLI modules.
- `cli/cleanup.ts` must verify `.template-repo-root` exists before removing anything and delete only the explicit static allowlist of template paths.

## Stacks, Overlays & Modules

- Keep `stacks/*/base/` directly runnable, lintable, and typecheckable inside this repo using valid sentinel tokens (`app-template`, `__APP_SLUG__`, etc.).
- Overlays declare changes through `overlay.json` (`files`, `jsonMerge`, `yamlMerge`, `slots`) using explicit `@template-slot:<name>` markers.
- Generated backend/web auth baselines preserve default-closed guards, HTTP-only JWT cookies, atomic refresh-token rotation with differentiated reuse outcomes (`REFRESH_TOKEN_REUSE_BENIGN` vs `REFRESH_TOKEN_REUSE_TERMINAL`), CSRF header verification (`x-requested-with: XmlHttpRequest`), and redirect sanitization.
- Keep `core/`, `stacks/`, `modules/`, and `compositions/` completely free of `financial-tracker`-specific domain wording.

## Public-Repo CI Security

- Never use `pull_request_target` with checkout of PR head commits.
- Guard workflows that access `LINEAR_API_KEY` or `FACTORY_APP_*` secrets to same-repo runs (`github.event.pull_request.head.repo.full_name == github.repository`), `push`, `schedule`, or `workflow_dispatch`.
- Always expose the synthetic fan-in check `Build, Gate Checks & E2E` with `if: ${{ !cancelled() }}`.

## Testing

- Use `bun test` for `cli/` and JS/TS checks, RSpec for `stacks/rails`, and Playwright (`retries: 0`) for browser E2E smoke tests.
- Enforce zero flakiness workarounds (zero skips, zero retries, zero arbitrary sleeps) and prove new checks fail when broken ("Check the Check").

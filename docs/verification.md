# Verification report — 0.2.0

Local verification, 24 December 2026:

- `npm install` successfully resolved the optional PDF.js dependency.
- `npm test`: **10 passed, 0 failed, 0 skipped**, including a generated real PDF, Unicode Uzbek text, question provenance, page limits, root redirect and resource paths, and answer-key export.
- CLI generated five source-grounded questions from the self-written engineering example.
- `npm audit --omit=dev`: no known vulnerabilities reported in the installed dependency set at the time of the check. This is not a security guarantee.
- The one-file browser build was generated and its JavaScript syntax checked.
- Browser-level interactive verification was not completed during local review because the remote browser could not connect to the local test server; the HTTP routes were tested programmatically.

No private DONO AI data was used in the validation. No star, download, user, school or adoption statistics are claimed. This is an early-stage open-source component; feedback from real learners and educators is the next priority.

## Follow-up review — 0.2.1

- Local regression suite: **11 passed, 0 failed, 0 skipped**, including a simulated UI state test covering stale test removal, file-read racing, and oversized TXT input.
- Dependency audit again reported zero known vulnerabilities.
- Standalone HTML regenerated. The installed headless browser executable was unavailable, so the UI test uses a simulated DOM, not a real-browser session.

## Public web deployment verification — 24 December 2026

- GitHub Actions Quiz tests workflow [run 2](https://github.com/gofurovbarkamoljon-ai/dono-quiz-uz/actions/runs/51634201785) completed successfully.
- Public GitHub Pages URL: https://gofurovbarkamoljon-ai.github.io/dono-quiz-uz/.
- A real browser generated five questions from the bundled engineering lesson. Selecting all correct answers gave 5/5 (100%); changing one to an incorrect answer gave 4/5 (80%) and showed the correct answer and source. This is functional verification, not independent adoption or a user count.

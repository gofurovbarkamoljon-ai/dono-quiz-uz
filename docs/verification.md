# Verification report — 0.2.0

Local verification, 24 December 2026:

- `npm install` successfully resolved the optional PDF.js dependency.
- `npm test`: **10 passed, 0 failed, 0 skipped**, including a generated real PDF, Unicode Uzbek text, question provenance, page limits, root redirect and resource paths, and answer-key export.
- CLI generated five source-grounded questions from the self-written engineering example.
- `npm audit --omit=dev`: no known vulnerabilities reported in the installed dependency set at the time of the check. This is not a security guarantee.
- The one-file browser build was generated and its JavaScript syntax checked.
- Browser-level interactive verification was not completed during local review because the remote browser could not connect to the local test server; the HTTP routes were tested programmatically.

No private DONO AI data was used in the validation. No star, download, user, school or adoption statistics are claimed. This is an early-stage open-source component; feedback from real learners and educators is the next priority.

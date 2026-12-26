# Security / Xavfsizlik

This standalone tool processes local text and PDF data. It does not require an account or transmit lesson content. Install dependencies from their official packages and use trusted PDFs. The PDF adapter disables evaluation support and applies explicit size and extraction limits.

Please report suspected security vulnerabilities privately through the repository's GitHub security reporting feature, if enabled, or contact the maintainer using a private GitHub channel. Avoid public disclosure of exploitable details or real private documents.

The hosted DONO AI backend, credentials, production data and account system are outside this project's scope.

Optional spaced-review progress is stored only after an explicit save in the browser's localStorage. The record contains the exact quiz SHA-256 fingerprint, question numbers, counts and review timestamps, not lesson text or names. The hash is not encryption; avoid saving on shared devices. A student can explicitly clear a single record or all DONO Quiz review records, without touching unrelated browser storage. No synchronization or telemetry is included.

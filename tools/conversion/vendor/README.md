# PDF.js vendor files

These are the unmodified files `package/build/pdf.min.mjs` and
`package/build/pdf.worker.min.mjs` from the official Mozilla PDF.js
`pdfjs-dist@4.10.38` npm package, already pinned as an optional dependency in
DONO Quiz Uz. They allow the public static page to read PDF bytes locally
without a CDN or file upload. License: Apache-2.0, see LICENSE.pdfjs.
Source: https://github.com/mozilla/pdf.js/tree/v4.10.38
Package: https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-4.10.38.tgz

Verified npm tarball integrity matches the repository package-lock exactly:
`sha512-/Y3fcFrXEAsMjJXeL9J8+ZG9U01LbuWaYypvDW2ycW1jL269L3js3DVBjDJ0Up9Np1uqDXsDrRihHANhZOlwdQ==`

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| pdf.min.mjs | 352645 | 27fc2a057a00f92a4334ad06e17dbd7259912954e9fb7f76400bcca5fd190a9c |
| pdf.worker.min.mjs | 1375838 | 1baa1844c89c80a5b2797c916e75ab29254be46d8e9cb53cb6364d7aad84be36 |
| LICENSE.pdfjs | 10174 | 0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594 |

The optional font/CMap assets are not bundled, so PDFs relying on uncommon
unembedded fonts/encoding may fail to extract correctly. This is a text-only
converter, not a full PDF viewer, renderer or OCR product.

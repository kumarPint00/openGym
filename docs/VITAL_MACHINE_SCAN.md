# Gym machine label scan

In **Explore → Scan a machine**, frame a close, straight-on photo of the printed machine name, or pick an existing photo. Wait for suggested matches, confirm the machine and then choose the matching exercise. Review its guidance or add it through the ordinary routine flow. Nothing is saved without the ordinary routine confirmation. No account, backend, subscription, external inference or analytics is required for scanning.

This reads English text with a local Tesseract WebAssembly worker, not the machine’s shape. It maps explicit supported words to 23 reviewed station types in the catalogue. Similar machines can have different seats, handles or motion paths; choose only the entry that fits. Missing/illegible labels, logos alone, unsupported terms, non-English text and some unsupported camera file formats can fall back to manual selection. Photos are not uploaded, synced, or incorporated in workout history. The operating system may manage its own camera captures/temporary files. The app reads up to 18 MB and scales the working image to a 1,600px longest edge.

The native package includes the assets. On the web, the PWA caches the four static files as best effort on initial install; offline use requires the app shell and these assets on-device. Nothing requests an OCR CDN at runtime. Assets add about 6.7 MiB. On other self-hosts with custom CSP, allow only same-origin worker and assets, with WebAssembly compilation scoped to the OCR worker response; the default nginx template already supplies this narrower policy.

## Third-party source and exact binaries

- `tesseract.js@6.0.1` npm tarball, `dist/tesseract.esm.min.js` and `dist/worker.min.js`, Apache-2.0: [upstream source](https://github.com/naptha/tesseract.js/tree/v6.0.1).
- `tesseract.js-core@6.0.0` npm tarball, `tesseract-core-lstm.wasm.js` (portable, non-SIMD embedded WebAssembly), Apache-2.0: [upstream source](https://github.com/naptha/tesseract.js-core).
- `@tesseract.js-data/eng@1.0.0` npm tarball, `4.0.0_best_int/eng.traineddata.gz`. The packaging declares MIT; language training data is derived from Apache-2.0 Tesseract data: [distribution source](https://github.com/naptha/tessdata), [training data source](https://github.com/tesseract-ocr/tessdata_best). License copies ship with assets. Files are unmodified. Replace the versioned asset directory and update both the service worker and OCR asset paths if upgrading.

Verification: `cd frontend && npx vitest run src/lib/vital-machine-scan.test.js`. Browser harness `scripts/qa/vital-machine-scan.cjs` expects an HTTPS production guest-mode preview and Chromium, uses generated brushed-metal JPEGs and disables browser networking before scanning. Use `VITAL_QA_URL`, `PLAYWRIGHT_MODULE`, `CHROME_BIN`; optionally `OCR_QA_FIXTURES` saves those synthetic fixtures for native-gallery testing. Nothing in this QA workflow needs a real account or image.

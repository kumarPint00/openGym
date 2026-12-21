# VITAL portability verification

## Which backup to use

- **Settings → Data & backup → Export with photos & videos (.zip)**: training profile and referenced media from this browser/device. Restore the original ZIP using **Import backup**; do not extract and repackage it. It is not encrypted. The import now reports when referenced media is missing or failed validation or storage, instead of reporting an unqualified success. Preserve your original files until you have reopened and checked the restored profile.
- **Export training + wellness**: separate local JSON with the training profile and wellness journal, but not the original media bytes. For a single file containing all three, choose **Export training + wellness + media (ZIP)** when this local profile has media. Restore with **Restore training + wellness**; the original combined JSON is still accepted.

## Verification and limits

- Browser acceptance in `scripts/qa/vital-media-recovery.cjs` runs against a loopback-only hosted-mode build. It uses a synthetic image plus a repository clip and two fresh guest browser profiles. It exercises the actual exercise editor and Settings export/import controls, then reopens a tab and compares all re-exported media bytes.
- It also passes a damaged original ZIP fixture that retains the archive structure but has a changed media payload. The affected file is skipped and VITAL reports a partial restore.
- [Lyfta's official export instructions](https://support.lyfta.app/en/article/export-data) describe a workout CSV through **You → Settings → Export Data**. They do not publish a column schema or actual sample. VITAL verifies the known Title/Date layout with synthetic fixtures (not a transfer from a real Lyfta account). Compare one recent session's date, weight/unit, and set count after importing a real export; unlabeled weights are taken in the VITAL profile's unit. A redacted real export is still needed to establish compatibility for actual current app output.
- Chromium coverage is not verification of Android's native file picker/share sheet, iOS, Health Connect, Apple Health, or watch hardware. No real health records, Lyfta account or cloud data were accessed.

Run the script against `VITE_VITAL_HOSTED=1 npm run build` from the frontend. Start a local Vite preview bound to `127.0.0.1`, then set `BASE_URL` (defaults to port 4453) and make Playwright available on `NODE_PATH`. Optionally set `CHROME_EXECUTABLE` for an installed Chromium.

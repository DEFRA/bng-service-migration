# CDP Uploader spike (2026-11-26)

Throwaway trial: the land journey's local land charge upload page uses CDP Uploader instead of
receiving the file itself. Not for merging. Results are written up in the team's migration notes.

Code changed (webapp): `utils/cdp-uploader.js` (new shared helper), `routes/land/upload-local-land-charge.js`,
`routes/land/check-local-land-charge-file.js`, `utils/shared-application.js`, `plugins/on-post-handler.js`,
`views/multipart-form-layout.html`.

## Running it
1. Start BNG's local stack as usual (redis, postgis, azurite, functions, webapp).
2. In this folder: `docker compose up -d` (Floci + CDP Uploader on port 7337; `init/01-setup.sh` creates
   the quarantine bucket, the `bng-uploads` bucket and the uploader's queues).
3. Webapp settings: `CDP_UPLOADER_URL` (default `http://localhost:7337`), `CDP_UPLOADER_BUCKET`
   (default `bng-uploads`), `CDP_UPLOADER_SEND_MIME_TYPES=true` to pass `mimeTypes` to `/initiate`.
4. Drive the pages:
   - `node drive.mjs [clean|virus|empty|wrongtype|nofile|toolarge|all]` (plain HTTP, mock `/signin`),
   - `node browser.mjs <chrome-debug-port> <file>...` (headless Chrome started with `--remote-debugging-port`),
   - `node ne-file.mjs <session.json> <worktree>/packages/webapp/src` (prints the NE `files` entry from a saved session).
   Test files are in `test-files/` (the mock scanner rejects any file with "virus" in its name).

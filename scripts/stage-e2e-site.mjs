#!/usr/bin/env node
// Stages the exact GitHub Pages /app/ and /portal/ dual-PWA layout into .e2e-dist/
// by delegating to scripts/sync-canonical-assets.mjs (shared with sync-pages.yml).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT, stagePagesSite } from './sync-canonical-assets.mjs';

export { REPO_ROOT };
export const DIST_DIR = path.join(REPO_ROOT, '.e2e-dist');

export function stageSite(targetDir = DIST_DIR) {
    return stagePagesSite(targetDir, { repoRoot: REPO_ROOT, cleanTarget: true });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const out = stageSite();
    console.log(`Staged dual-PWA site into ${out}`);
}

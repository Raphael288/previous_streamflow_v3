import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');
const VIDEOS_DIR = path.join(ROOT, 'public', 'videos');
const THUMBNAILS_DIR = path.join(ROOT, 'public', 'thumbnails');

// Extensions de vidéos et images acceptées
const videoExts = ['.mp4', '.m4v', '.mov', '.webm', '.mkv', '.avi'];
const imageExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const exts = [...videoExts, ...imageExts];

import { ensureThumbnail } from './thumbnails.js';

// Helper to recursively list all files in a directory
async function listAllFiles(dir) {
    let results = [];
    let entries;
    try {
        entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch (e) {
        return []; // Dir might not exist or empty
    }

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...(await listAllFiles(fullPath)));
        } else {
            results.push(fullPath);
        }
    }
    return results;
}

// Async walkDir for Videos (returns structured objects)
async function walkDirAsync(dir, relBase = "") {
    const results = [];
    let entries;
    try {
        entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch (e) {
        console.error(`Failed to read directory ${dir}:`, e);
        return [];
    }

    // Process entries in parallel
    const promises = entries.map(async (entry) => {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.join(relBase, entry.name);

        if (entry.isDirectory()) {
            const children = await walkDirAsync(fullPath, relPath);
            results.push(...children);
        } else {
            const ext = path.extname(entry.name).toLowerCase();
            if (exts.includes(ext)) {
                const mediaType = imageExts.includes(ext) ? 'image' : 'video';

                // relUrl: category/filename.ext
                const relUrl = relPath.split(path.sep).join("/");
                const videoUrl = `/videos/${relUrl}`;

                // ID: category_filename_ext (sanitized)
                const id = relUrl.replace(/[^a-z0-9]/gi, "_").toLowerCase();
                const title = path.parse(entry.name).name;
                const category = relUrl.split("/")[0];

                results.push({
                    id,
                    title,
                    category,
                    videoUrl,
                    fullPath,
                    relPath,
                    mediaType,
                    ext
                });
            }
        }
    });

    await Promise.all(promises);
    return results;
}

export const syncLibrary = async (db) => {
    console.log("Starting full media library sync...");

    // 1. Scan Filesystem for Videos
    const fsVideos = await walkDirAsync(VIDEOS_DIR);
    console.log(`FS Scan: Found ${fsVideos.length} media files.`);

    // 2. Fetch All DB Videos
    const dbVideos = await new Promise((resolve, reject) => {
        db.all("SELECT id, videoUrl, thumbnailUrl FROM videos", (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
        });
    });
    console.log(`DB Scan: Found ${dbVideos.length} records.`);

    const fsIds = new Set(fsVideos.map(v => v.id));
    const dbIds = new Set(dbVideos.map(v => v.id));
    const dbRef = new Map(dbVideos.map(v => [v.id, v]));

    let addedCount = 0;
    let deletedCount = 0;
    let updatedCount = 0;
    let orphansCleaned = 0;

    // 3. Process ADDITIONS & UPDATE THUMBNAILS
    const toAdd = [];
    const toUpdate = []; // { id, thumbnailUrl }

    await Promise.all(fsVideos.map(async (v) => {
        // Guarantee thumbnail existence and correct path
        const generatedThumbUrl = await ensureThumbnail(v.fullPath, v.relPath);

        // Normalized path
        const finalThumbUrl = generatedThumbUrl || v.videoUrl.replace('/videos/', '/thumbnails/').replace(/\.[^/.]+$/, ".jpg");
        v.thumbnailUrl = finalThumbUrl; // Update object state

        if (!dbIds.has(v.id)) {
            // New Video
            v.duration = 0;
            v.views = 0;
            v.uploadedAt = new Date().toISOString();
            toAdd.push(v);
        } else {
            // Existing Video - Check if thumbnail path needs update (e.g. normalization fix)
            const dbRecord = dbRef.get(v.id);
            if (dbRecord && dbRecord.thumbnailUrl !== finalThumbUrl) {
                // Path mismatch! Update DB to match disk/normalized path
                toUpdate.push({ id: v.id, thumbnailUrl: finalThumbUrl });
            }
        }
    }));

    console.log(`Sync: ${toAdd.length} new, ${toUpdate.length} updates needed.`);

    // Execute Inserts
    if (toAdd.length > 0) {
        await new Promise((resolve, reject) => {
            db.serialize(() => {
                const stmt = db.prepare(`
                    INSERT INTO videos (id, title, category, videoUrl, thumbnailUrl, duration, views, uploadedAt, mediaType)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `);
                let completed = 0;
                toAdd.forEach(v => {
                    stmt.run(v.id, v.title, v.category, v.videoUrl, v.thumbnailUrl, 0, 0, v.uploadedAt, v.mediaType, (err) => {
                        if (!err) addedCount++;
                        completed++;
                        if (completed === toAdd.length) { stmt.finalize(); resolve(); }
                    });
                });
                if (toAdd.length === 0) resolve();
            });
        });
    }

    // Execute Updates
    if (toUpdate.length > 0) {
        await new Promise((resolve, reject) => {
            db.serialize(() => {
                const stmt = db.prepare("UPDATE videos SET thumbnailUrl = ? WHERE id = ?");
                let completed = 0;
                toUpdate.forEach(u => {
                    stmt.run(u.thumbnailUrl, u.id, (err) => {
                        if (!err) updatedCount++;
                        completed++;
                        if (completed === toUpdate.length) { stmt.finalize(); resolve(); }
                    });
                });
            });
        });
    }

    // 4. Process DELETIONS
    const toDelete = dbVideos.filter(v => !fsIds.has(v.id));
    if (toDelete.length > 0) {
        await new Promise((resolve, reject) => {
            db.serialize(() => {
                const stmt = db.prepare("DELETE FROM videos WHERE id = ?");
                let completed = 0;
                toDelete.forEach(v => {
                    // Delete thumbnail file
                    const thumbRelPath = v.thumbnailUrl;
                    if (thumbRelPath && thumbRelPath.startsWith('/thumbnails/')) {
                        const thumbFsPath = path.join(ROOT, 'public', thumbRelPath);
                        fs.promises.unlink(thumbFsPath).catch(() => { });
                    }
                    stmt.run(v.id, (err) => {
                        if (!err) deletedCount++;
                        completed++;
                        if (completed === toDelete.length) { stmt.finalize(); resolve(); }
                    });
                });
            });
        });
    }

    // 5. Cleanup Orphans
    // Re-fetch all valid thumbnails from DB (critical: includes updates)
    const allValidThumbs = new Set(
        (await new Promise(r => db.all("SELECT thumbnailUrl FROM videos", (e, rows) => r(rows || []))))
            .map(row => row.thumbnailUrl)
    );

    const allThumbFiles = await listAllFiles(THUMBNAILS_DIR);

    for (const fileAbsPath of allThumbFiles) {
        const relFromPublic = path.relative(path.join(ROOT, 'public'), fileAbsPath);
        const urlPath = '/' + relFromPublic.split(path.sep).join('/');

        if (!allValidThumbs.has(urlPath)) {
            try {
                await fs.promises.unlink(fileAbsPath);
                orphansCleaned++;
                if (orphansCleaned <= 5) {
                    console.log(`Cleaning orphan: ${fileAbsPath} (DB doesn't have ${urlPath})`);
                }
            } catch (e) { }
        }
    }

    console.log(`Sync Complete. Added: ${addedCount}, Updated: ${updatedCount}, Deleted: ${deletedCount}, Orphans Cleaned: ${orphansCleaned}`);

    return { added: addedCount, updated: updatedCount, deleted: deletedCount, orphans: orphansCleaned };
};

import fs from 'fs';
import path from 'path';
import util from 'util';
import { exec } from 'child_process';
const execPromise = util.promisify(exec);

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');
const THUMBNAILS_DIR = path.join(ROOT, 'public', 'thumbnails');

const imageExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

export async function ensureThumbnail(fullVideoPath, relativeVideoPath) {
    try {
        let relDir = path.dirname(relativeVideoPath);
        const name = path.parse(relativeVideoPath).name;
        const ext = path.extname(fullVideoPath).toLowerCase();

        // Normalize relDir: remove leading/trailing slashes, resolve '.'
        if (relDir === '.') relDir = '';

        // Output path: public/thumbnails/category/filename.jpg
        const outputDir = path.join(THUMBNAILS_DIR, relDir);
        const outputPath = path.join(outputDir, `${name}.jpg`);

        // URL path: /thumbnails/category/filename.jpg
        // Ensure strictly POSIX style for URL, no backslashes, no double slashes, no dots
        const relUrlParts = relDir.split(path.sep).filter(p => p && p !== '.');
        const relUrlDir = relUrlParts.join('/');

        // Construct URL: /thumbnails/ + dir + / + name.jpg
        // Handles empty dir correctly
        const thumbnailUrl = `/thumbnails/${relUrlDir ? relUrlDir + '/' : ''}${name}.jpg`;

        if (fs.existsSync(outputPath)) {
            const stats = fs.statSync(outputPath);
            if (stats.size > 0) return thumbnailUrl;
        }

        ensureDir(outputDir);

        console.log(`Generating thumbnail for ${relativeVideoPath}...`);

        if (imageExts.includes(ext)) {
            // IMAGE HANDLING
            await execPromise(`ffmpeg -i "${fullVideoPath}" -q:v 2 -y "${outputPath}"`);
            return thumbnailUrl;
        } else {
            // VIDEO HANDLING
            try {
                // 1. Try seek
                await execPromise(`ffmpeg -ss 5 -i "${fullVideoPath}" -frames:v 1 -q:v 2 -y "${outputPath}"`);

                // Validate
                let success = false;
                try {
                    if (fs.existsSync(outputPath)) {
                        const stats = await fs.promises.stat(outputPath);
                        if (stats.size > 0) success = true;
                    }
                } catch (e) { }

                if (!success) {
                    throw new Error("FFmpeg output missing/empty");
                }
                return thumbnailUrl;
            } catch (err) {
                // 2. Fallback
                console.warn(`Thumbnail seek failed for ${relativeVideoPath}, trying first frame...`);
                try {
                    await execPromise(`ffmpeg -i "${fullVideoPath}" -frames:v 1 -q:v 2 -y "${outputPath}"`);
                    if (fs.existsSync(outputPath)) {
                        const stats = await fs.promises.stat(outputPath);
                        if (stats.size > 0) return thumbnailUrl;
                    }
                    console.error(`Fallback failed for ${relativeVideoPath}`);
                    return null;
                } catch (fallbackErr) {
                    console.error(`Fallback error for ${relativeVideoPath}: ${fallbackErr.message}`);
                    return null;
                }
            }
        }
    } catch (e) {
        console.error(`Failed to generate thumbnail for ${relativeVideoPath}:`, e.message);
        return null;
    }
}

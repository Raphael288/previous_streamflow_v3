import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.join(__dirname, '..');
const VIDEOS_DIR = path.join(ROOT, 'public', 'videos');
const THUMBNAILS_DIR = path.join(ROOT, 'public', 'thumbnails');

// Extensions de vidéos acceptées
// Extensions de vidéos acceptées (skip images)
const exts = ['.mp4', '.m4v', '.mov', '.webm'];

function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

function walkDir(dir, relBase = '') {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.join(relBase, entry.name);

        if (entry.isDirectory()) {
            walkDir(fullPath, relPath);
        } else {
            const ext = path.extname(entry.name).toLowerCase();
            if (!exts.includes(ext)) continue;

            const relDir = path.dirname(relPath);
            const name = path.parse(entry.name).name;

            // Output path: public/thumbnails/category/filename.jpg
            const outputDir = path.join(THUMBNAILS_DIR, relDir);
            const outputPath = path.join(outputDir, `${name}.jpg`);

            ensureDir(outputDir);

            if (fs.existsSync(outputPath)) {
                // Skip if already exists
                continue;
            }

            console.log(`Generating thumbnail for ${relPath}...`);

            try {
                // ffmpeg -ss 5 -i input -frames:v 1 -q:v 2 output
                // -y to overwrite (though we check exists above)
                // -v error to silence output
                execSync(`ffmpeg -i "${fullPath}" -frames:v 1 -q:v 2 -y "${outputPath}"`, { stdio: 'inherit' });
            } catch (e) {
                console.error(`Failed to generate thumbnail for ${relPath}:`, e.message);
            }
        }
    }
}

console.log('Starting thumbnail generation...');
ensureDir(THUMBNAILS_DIR);
walkDir(VIDEOS_DIR);
console.log('Thumbnail generation complete.');

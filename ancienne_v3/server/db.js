import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { generatedVideos } from '../services/generatedVideos.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, 'streamflow.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Error opening database', err);
    } else {
        console.log('Connected to SQLite database');
    }
});

export const dbReady = new Promise((resolve, reject) => {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE,
            password TEXT,
            role TEXT,
            avatarUrl TEXT,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            lastSeenAt DATETIME,
            bannedUntil INTEGER, -- Epoch timestamp allowed/ban expiration
            banReason TEXT,
            tokenVersion INTEGER DEFAULT 0
        )`);

        // Videos Table (Original Schema)
        db.run(`CREATE TABLE IF NOT EXISTS videos (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            thumbnailUrl TEXT NOT NULL,
            videoUrl TEXT NOT NULL,
            duration INTEGER NOT NULL,
            views INTEGER DEFAULT 0,
            uploadedAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Playlists Table
        db.run(`CREATE TABLE IF NOT EXISTS playlists (
            id TEXT PRIMARY KEY,
            userId TEXT,
            name TEXT,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(userId) REFERENCES users(id)
        )`);

        // Playlist Items Table
        db.run(`CREATE TABLE IF NOT EXISTS playlist_items (
            id TEXT PRIMARY KEY,
            playlistId TEXT,
            videoId TEXT,
            addedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(playlistId) REFERENCES playlists(id),
            FOREIGN KEY(videoId) REFERENCES videos(id)
        )`);

        // View Events Table (for stats)
        db.run(`CREATE TABLE IF NOT EXISTS view_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId TEXT,
            videoId TEXT,
            secondsWatched INTEGER DEFAULT 0,
            watchedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(userId) REFERENCES users(id),
            FOREIGN KEY(videoId) REFERENCES videos(id)
        )`);

        // Messages Table
        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            senderId TEXT NOT NULL,
            recipientId TEXT NOT NULL,
            content TEXT DEFAULT NULL,
            imageUrl TEXT DEFAULT NULL,
            createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            isRead INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(senderId) REFERENCES users(id),
            FOREIGN KEY(recipientId) REFERENCES users(id)
        )`);

        // Bug Reports Table
        db.run(`CREATE TABLE IF NOT EXISTS bug_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId TEXT,
            title TEXT,
            description TEXT NOT NULL,
            clientInfo TEXT,
            status TEXT DEFAULT 'open',
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(userId) REFERENCES users(id)
        )`);

        // Shorts Likes Table
        db.run(`CREATE TABLE IF NOT EXISTS short_likes (
            userId TEXT,
            mediaId TEXT,
            PRIMARY KEY (userId, mediaId),
            FOREIGN KEY(userId) REFERENCES users(id),
            FOREIGN KEY(mediaId) REFERENCES videos(id)
        )`);

        // Shorts Comments Table
        db.run(`CREATE TABLE IF NOT EXISTS short_comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId TEXT,
            mediaId TEXT,
            content TEXT NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(userId) REFERENCES users(id),
            FOREIGN KEY(mediaId) REFERENCES videos(id)
        )`);

        // Migrations
        // 1. Ensure lastSeenAt exists in users
        db.run("ALTER TABLE users ADD COLUMN lastSeenAt DATETIME", (err) => {
            // Ignore error if column already exists
        });

        // 1b. Ensure chatBackgroundType/Value exists in users
        db.all("PRAGMA table_info(users)", (err, columns) => {
            if (err) return;
            const hasBgType = columns.some(c => c.name === 'chatBackgroundType');
            if (!hasBgType) {
                db.run("ALTER TABLE users ADD COLUMN chatBackgroundType TEXT DEFAULT 'preset' NOT NULL");
            }
            const hasBgValue = columns.some(c => c.name === 'chatBackgroundValue');
            if (!hasBgValue) {
                db.run("ALTER TABLE users ADD COLUMN chatBackgroundValue TEXT DEFAULT NULL");
            }
        });

        // 2. Ensure secondsWatched exists in view_events
        db.run("ALTER TABLE view_events ADD COLUMN secondsWatched INTEGER DEFAULT 0", (err) => {
            // Ignore error if column already exists
        });

        // 4. Ensure isRead exists in messages
        db.all("PRAGMA table_info(messages)", (err, columns) => {
            if (err) {
                console.error("Schema check failed:", err);
                return;
            }

            const hasIsRead = columns.some(c => c.name === 'isRead');
            if (!hasIsRead) {
                console.log("Migrating messages table: adding isRead column...");
                db.run("ALTER TABLE messages ADD COLUMN isRead INTEGER NOT NULL DEFAULT 0", (err) => {
                    if (err) console.error("Migration failed:", err);
                    else console.log("Migration successful: isRead column added.");
                });
            }

            // 5. Ensure readAt exists in messages
            const hasReadAt = columns.some(c => c.name === 'readAt');
            if (!hasReadAt) {
                db.run("ALTER TABLE messages ADD COLUMN readAt DATETIME NULL", (err) => {
                    // silent fail if exists
                });
            }

            // 7. Ensure sharedMediaId/Type exists in messages
            const hasSharedMediaId = columns.some(c => c.name === 'sharedMediaId');
            if (!hasSharedMediaId) {
                db.run("ALTER TABLE messages ADD COLUMN sharedMediaId TEXT NULL", (err) => { if (err) console.error(err); });
                db.run("ALTER TABLE messages ADD COLUMN sharedMediaType TEXT NULL", (err) => { if (err) console.error(err); });
            }
        });

        // 8. Ensure bannedUntil, banReason, tokenVersion exist in users
        db.all("PRAGMA table_info(users)", (err, columns) => {
            if (err) return;
            const hasBannedUntil = columns.some(c => c.name === 'bannedUntil');
            if (!hasBannedUntil) {
                db.run("ALTER TABLE users ADD COLUMN bannedUntil INTEGER DEFAULT NULL");
            }
            const hasBanReason = columns.some(c => c.name === 'banReason');
            if (!hasBanReason) {
                db.run("ALTER TABLE users ADD COLUMN banReason TEXT DEFAULT NULL");
            }
            const hasTokenVersion = columns.some(c => c.name === 'tokenVersion');
            if (!hasTokenVersion) {
                db.run("ALTER TABLE users ADD COLUMN tokenVersion INTEGER DEFAULT 0");
            }
        });

        // Typing Status Table
        db.run(`CREATE TABLE IF NOT EXISTS typing_status (
            userId TEXT PRIMARY KEY,
            isTyping INTEGER NOT NULL DEFAULT 0,
            updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`);

        // Conversation Themes Table
        db.run(`CREATE TABLE IF NOT EXISTS conversation_themes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userA TEXT NOT NULL,
            userB TEXT NOT NULL,
            backgroundId TEXT NOT NULL,
            updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(userA, userB),
            FOREIGN KEY(userA) REFERENCES users(id),
            FOREIGN KEY(userB) REFERENCES users(id)
        )`);

        // 3. Ensure mediaType exists in videos (Safe Migration)
        db.all("PRAGMA table_info(videos)", (err, columns) => {
            if (err) {
                console.error("Schema check failed:", err);
                return reject(err);
            }

            const hasMediaType = columns.some(c => c.name === 'mediaType');
            if (!hasMediaType) {
                console.log("Migrating videos table: adding mediaType column...");
                db.run("ALTER TABLE videos ADD COLUMN mediaType TEXT DEFAULT 'video'", (err) => {
                    if (err) {
                        console.error("Migration failed:", err);
                        reject(err);
                    } else {
                        console.log("Migration successful: mediaType column added.");
                        seedData();
                        resolve();
                    }
                });
            } else {
                seedData();
                resolve();
            }
        });
    });
});

function seedData() {
    // Seed Users
    // Seed Users - Ensure default users exist
    console.log("Seeding users...");
    const stmt = db.prepare("INSERT OR REPLACE INTO users (id, username, password, role, avatarUrl) VALUES (?, ?, ?, ?, ?)");

    // Raphael (Admin)
    stmt.run("u1", "raphael", "3revucar", "admin", "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix");

    // Wilson (User)
    stmt.run("u2", "wilson", "szuag2025", "user", "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka");

    stmt.finalize();

    // Seed Videos
    db.get("SELECT count(*) as count FROM videos", (err, row) => {
        if (!err && row && row.count === 0) {
            console.log("Seeding videos...");
            const stmt = db.prepare("INSERT INTO videos (id, title, category, videoUrl, thumbnailUrl, duration, views, uploadedAt, mediaType) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            generatedVideos.forEach(v => {
                stmt.run(v.id, v.title, v.category, v.videoUrl, v.thumbnailUrl, v.duration, v.views, v.uploadedAt, v.mediaType || 'video');
            });
            stmt.finalize();
            console.log(`Seeded ${generatedVideos.length} videos.`);
        }
    });
}

export default db;

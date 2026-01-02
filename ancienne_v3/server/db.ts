import sqlite3 from 'sqlite3';
import { Video, Playlist, User, UserRole, UserStats, DailyActivity } from '../types';

const db = new sqlite3.Database('./streamflow.db');

// Initialize Database
export const initDb = () => {
    db.serialize(() => {
        // Users Table
        db.run("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE, password TEXT, role TEXT, avatarUrl TEXT)");
        
        // Videos Table
        db.run("CREATE TABLE IF NOT EXISTS videos (id TEXT PRIMARY KEY, title TEXT, channel TEXT, thumbnailUrl TEXT, videoUrl TEXT, duration INTEGER, views INTEGER, uploadedAt TEXT)");
        
        // Playlists Table
        db.run("CREATE TABLE IF NOT EXISTS playlists (id TEXT PRIMARY KEY, name TEXT, userId TEXT)");
        
        // Playlist Videos Relation
        db.run("CREATE TABLE IF NOT EXISTS playlist_videos (playlistId TEXT, videoId TEXT, position INTEGER)");

        // User Activity Table (New)
        db.run("CREATE TABLE IF NOT EXISTS user_activity (user_id TEXT, date TEXT, minutes INTEGER, PRIMARY KEY (user_id, date))");

        // Seed Users if empty
        db.get("SELECT count(*) as count FROM users", (err, row: any) => {
            if (row && row.count === 0) {
                console.log("Seeding users...");
                const stmt = db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?)");
                // Admin: raphael / 3revucar
                stmt.run('1', 'raphael', '3revucar', UserRole.ADMIN, 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix');
                // User: wilson / szuag2025
                stmt.run('2', 'wilson', 'szuag2025', UserRole.STANDARD, 'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka');
                stmt.finalize();
            }
        });

        // Seed Videos if empty
        db.get("SELECT count(*) as count FROM videos", (err, row: any) => {
            if (row && row.count === 0) {
                console.log("Seeding videos...");
                const stmt = db.prepare("INSERT INTO videos VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
                // We will rely on the first POST /videos/init call from the server index to populate this 
                // effectively, or we can assume it's empty initially.
                // For simplicity, we assume the Mock Data is sent to the server on startup or we rely on the API.
            }
        });
    });
};

// --- Helper Functions ---

export const getVideos = (): Promise<Video[]> => {
    return new Promise((resolve, reject) => {
        db.all("SELECT * FROM videos", (err, rows) => {
            if (err) reject(err);
            else resolve(rows as Video[]);
        });
    });
};

export const getVideo = (id: string): Promise<Video | undefined> => {
    return new Promise((resolve, reject) => {
        db.get("SELECT * FROM videos WHERE id = ?", [id], (err, row) => {
            if (err) reject(err);
            else resolve(row as Video);
        });
    });
};

export const incrementVideoView = (id: string): Promise<number> => {
    return new Promise((resolve, reject) => {
        db.run("UPDATE videos SET views = views + 1 WHERE id = ?", [id], function(err) {
            if (err) {
                reject(err);
                return;
            }
            db.get("SELECT views FROM videos WHERE id = ?", [id], (err, row: any) => {
                if (err) reject(err);
                else resolve(row?.views || 0);
            });
        });
    });
};

export const upsertVideo = (video: Video): Promise<void> => {
    return new Promise((resolve, reject) => {
        const stmt = db.prepare("INSERT OR REPLACE INTO videos VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
        stmt.run(video.id, video.title, video.channel, video.thumbnailUrl, video.videoUrl, video.duration, video.views, video.uploadedAt, (err) => {
            if (err) reject(err);
            else resolve();
        });
        stmt.finalize();
    });
};

export const updateUserAvatar = (userId: string, avatarUrl: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        db.run("UPDATE users SET avatarUrl = ? WHERE id = ?", [avatarUrl, userId], (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
};

export const logUserHeartbeat = (userId: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        // Upsert logic for SQLite
        const sql = `
            INSERT INTO user_activity (user_id, date, minutes) 
            VALUES (?, ?, 1) 
            ON CONFLICT(user_id, date) 
            DO UPDATE SET minutes = minutes + 1
        `;
        db.run(sql, [userId, today], (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
};

export const getUserStats = (userId: string, username: string): Promise<UserStats> => {
    return new Promise((resolve, reject) => {
        db.all(
            "SELECT date, minutes FROM user_activity WHERE user_id = ? ORDER BY date DESC LIMIT 30", 
            [userId], 
            (err, rows: any[]) => {
                if (err) {
                    reject(err);
                    return;
                }

                const daily: DailyActivity[] = rows.map(r => ({ date: r.date, minutes: r.minutes }));
                const totalMinutes = daily.reduce((acc, curr) => acc + curr.minutes, 0);
                const averageMinutesPerDay = daily.length > 0 ? Math.round(totalMinutes / daily.length) : 0;
                
                let mostActiveDay: DailyActivity | null = null;
                if (daily.length > 0) {
                    mostActiveDay = daily.reduce((prev, current) => (prev.minutes > current.minutes) ? prev : current);
                }

                const stats: UserStats = {
                    userId,
                    username,
                    totalMinutes,
                    daily: daily.reverse(), // Sort by date ascending for charts
                    averageMinutesPerDay,
                    mostActiveDay
                };
                resolve(stats);
            }
        );
    });
};

export const getMetrics = (): Promise<any> => {
    return new Promise((resolve, reject) => {
        const metrics: any = {};
        
        db.get("SELECT count(*) as count, sum(views) as totalViews FROM videos", (err, row: any) => {
            if (err) { reject(err); return; }
            metrics.totalVideos = row.count;
            metrics.totalViews = row.totalViews || 0;

            db.all("SELECT * FROM videos ORDER BY views DESC LIMIT 5", (err, rows) => {
                if (err) { reject(err); return; }
                metrics.topVideos = rows;
                
                db.get("SELECT count(*) as count FROM playlists", (err, row: any) => {
                    metrics.totalPlaylists = row?.count || 0;
                    resolve(metrics);
                });
            });
        });
    });
};
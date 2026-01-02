import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db, { dbReady } from './db.js';
import { syncLibrary } from './sync.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'super-secret-key-change-in-prod'; // In a real app, use ENV

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

app.use(cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(bodyParser.json());

// --- Middleware ---

// Update lastSeenAt for authenticated requests
// Serve Static Files
app.use('/avatars', express.static(path.join(__dirname, '../public/avatars')));
app.use('/videos', express.static(path.join(__dirname, '../public/videos')));
app.use('/thumbnails', express.static(path.join(__dirname, '../public/thumbnails')));
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));
app.use('/chat-backgrounds', express.static(path.join(__dirname, '../public/chat-backgrounds')));



const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    // Legacy support: if token is just "u1" or "u2" (simple string without dots), treat as userId
    if (!token.includes('.')) {
        db.get("SELECT id, username, role, avatarUrl, bannedUntil, banReason FROM users WHERE id = ?", [token], (err, dbUser) => {
            if (err || !dbUser) return res.sendStatus(401);

            if (dbUser.bannedUntil && dbUser.bannedUntil > Date.now()) {
                return res.status(403).json({
                    error: 'User is banned',
                    code: 'BANNED',
                    reason: dbUser.banReason,
                    bannedUntil: dbUser.bannedUntil
                });
            }

            req.user = dbUser;
            db.run("UPDATE users SET lastSeenAt = CURRENT_TIMESTAMP WHERE id = ?", [token]);
            next();
        });
        return;
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);

        // Fetch fresh user data to check ban status and token version
        db.get("SELECT id, username, role, avatarUrl, bannedUntil, banReason, tokenVersion FROM users WHERE id = ?", [user.id], (err, dbUser) => {
            if (err || !dbUser) return res.sendStatus(403);

            // Check Ban
            if (dbUser.bannedUntil && dbUser.bannedUntil > Date.now()) {
                return res.status(403).json({
                    error: 'User is banned',
                    code: 'BANNED',
                    reason: dbUser.banReason,
                    bannedUntil: dbUser.bannedUntil
                });
            }

            // Check Token Version (for invalidation)
            if (user.tokenVersion !== undefined && dbUser.tokenVersion !== user.tokenVersion) {
                return res.status(401).json({ error: 'Session expired' });
            }

            req.user = dbUser;
            // Update lastSeenAt
            db.run("UPDATE users SET lastSeenAt = CURRENT_TIMESTAMP WHERE id = ?", [dbUser.id]);
            next();
        });
    });
};



// Configure Multer (Must be before routes that use it like uploadAvatar or upload)
const normalizePair = (id1, id2) => {
    return id1 < id2 ? [id1, id2] : [id2, id1];
};

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, '../public/uploads/messages');
if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Configure Multer for Messages
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, UPLOADS_DIR);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// Configure Multer for Avatars
const AVATARS_DIR = path.join(__dirname, '../public/avatars');
if (!fs.existsSync(AVATARS_DIR)) {
    fs.mkdirSync(AVATARS_DIR, { recursive: true });
}

const avatarStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, AVATARS_DIR);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `avatar-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const uploadAvatar = multer({
    storage: avatarStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG and WebP are allowed.'));
        }
    }
});

// Configure Multer for Chat Backgrounds
const CHAT_BG_DIR = path.join(__dirname, '../public/chat-backgrounds');
if (!fs.existsSync(CHAT_BG_DIR)) {
    fs.mkdirSync(CHAT_BG_DIR, { recursive: true });
}

const chatBgStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, CHAT_BG_DIR);
    },
    filename: function (req, file, cb) {
        const token = req.headers.authorization?.split(' ')[1] || 'unknown';
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `${token}-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const uploadChatBg = multer({
    storage: chatBgStorage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG and WebP are allowed.'));
        }
    }
});

// --- Auth Routes ---

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    console.log(`[LOGIN] Attempt for: ${username}`);

    db.get("SELECT * FROM users WHERE username = ?", [username], (err, row) => {
        if (err) {
            console.error("[LOGIN] Database error:", err);
            return res.status(500).json({ error: err.message });
        }

        if (!row) {
            console.log("[LOGIN] User not found:", username);
            return res.status(401).json({ error: "Invalid credentials" });
        }

        if (row.password !== password) {
            console.log("[LOGIN] Password mismatch for:", username);
            return res.status(401).json({ error: "Invalid credentials" });
        }

        if (row.bannedUntil && row.bannedUntil > Date.now()) {
            console.log("[LOGIN] User is banned:", username);
            return res.status(403).json({
                error: 'User is banned',
                code: 'BANNED',
                reason: row.banReason,
                bannedUntil: row.bannedUntil
            });
        }

        console.log("[LOGIN] Success for:", username);

        // Update lastSeenAt on login
        db.run("UPDATE users SET lastSeenAt = CURRENT_TIMESTAMP WHERE id = ?", [row.id]);

        // Simple token (just userId for now)
        res.json({
            token: row.id,
            user: {
                id: row.id,
                username: row.username,
                role: row.role,
                avatarUrl: row.avatarUrl
            }
        });
    });
});

app.get('/api/me', authenticateToken, (req, res) => {
    // req.user is populated by authenticateToken which also checks bans
    res.json({
        id: req.user.id,
        username: req.user.username,
        role: req.user.role,
        avatarUrl: req.user.avatarUrl
    });
});

// Get chat theme for conversation (persisted)
app.get('/api/conversations/:id/theme', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    // History Endpoint
    app.get('/api/history', (req, res) => {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) return res.status(401).json({ error: "No token" });

        const limit = parseInt(req.query.limit) || 30;

        const query = `
        SELECT 
            v.id, v.title, v.category, v.thumbnailUrl, v.videoUrl, v.duration, v.views, v.uploadedAt, v.mediaType,
            MAX(ve.watchedAt) as lastViewedAt
        FROM view_events ve
        JOIN videos v ON ve.videoId = v.id
        WHERE ve.userId = ?
        GROUP BY ve.videoId
        ORDER BY lastViewedAt DESC
        LIMIT ?
    `;

        db.all(query, [token, limit], (err, rows) => {
            if (err) {
                console.error("History fetch error:", err);
                return res.status(500).json({ error: "Failed to fetch history" });
            }
            res.json(rows);
        });
    });

    // :id in this context is the other user's ID, as conversations are defined by the pair of users
    const otherUserId = req.params.id;
    const [userA, userB] = normalizePair(token, otherUserId);

    db.get(
        "SELECT backgroundId FROM conversation_themes WHERE userA = ? AND userB = ?",
        [userA, userB],
        (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            // Return shape { theme: string | null }
            res.json({ theme: row ? row.backgroundId : null });
        }
    );
});

// Set chat theme for conversation
app.post('/api/conversations/:id/theme', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const otherUserId = req.params.id;
    const { theme } = req.body; // Expecting { theme: "..." }
    const [userA, userB] = normalizePair(token, otherUserId);

    db.run(
        `INSERT INTO conversation_themes (userA, userB, backgroundId, updatedAt) 
         VALUES (?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(userA, userB) DO UPDATE SET backgroundId = ?, updatedAt = CURRENT_TIMESTAMP`,
        [userA, userB, theme, theme],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, theme });
        }
    );
});

// Upload chat background (returns URL)
app.post('/api/chat-backgrounds/upload', uploadChatBg.single('background'), (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const url = `/chat-backgrounds/${req.file.filename}`;
    res.json({ url });
});

// ... existing endpoints ...

app.post('/api/users/me/avatar', uploadAvatar.single('avatar'), (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    // Construct public URL
    const avatarUrl = `/avatars/${req.file.filename}`;

    db.run("UPDATE users SET avatarUrl = ? WHERE id = ?", [avatarUrl, token], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ avatarUrl });
    });
});

app.put('/api/users/me/avatar', (req, res) => {
    const { userId, avatarUrl } = req.body;
    db.run("UPDATE users SET avatarUrl = ? WHERE id = ?", [avatarUrl, userId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.post('/api/users/me/heartbeat', authenticateToken, (req, res) => {
    // Middleware already updates lastSeenAt and checks bans
    res.json({ success: true });
});

app.post('/api/activity/heartbeat', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { videoId, secondsDelta } = req.body;
    if (!videoId || !secondsDelta || secondsDelta <= 0) {
        return res.json({ success: true }); // Ignore invalid
    }

    db.run(
        "INSERT INTO view_events (userId, videoId, secondsWatched) VALUES (?, ?, ?)",
        [token, videoId, secondsDelta],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

app.get('/api/stats/user/:userId', (req, res) => {
    const { userId } = req.params;

    // Calculate stats for last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateStr = thirtyDaysAgo.toISOString();

    const query = `
        SELECT 
            date(watchedAt) as day, 
            sum(secondsWatched) as totalSeconds 
        FROM view_events 
        WHERE userId = ? AND watchedAt >= ?
        GROUP BY date(watchedAt)
    `;

    db.all(query, [userId, dateStr], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        let totalSeconds = 0;
        let maxSeconds = 0;
        let mostActiveDay = null;
        const dailyMap = {};

        rows.forEach(r => {
            totalSeconds += r.totalSeconds;
            dailyMap[r.day] = r.totalSeconds;
            if (r.totalSeconds > maxSeconds) {
                maxSeconds = r.totalSeconds;
                mostActiveDay = r.day;
            }
        });

        // Fill in missing days for the last 30 days
        const dailySeries = [];
        for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dayStr = d.toISOString().split('T')[0];
            dailySeries.push({
                date: dayStr,
                seconds: dailyMap[dayStr] || 0
            });
        }

        const activeDays = rows.length;
        const dailyAverageSeconds = activeDays > 0 ? Math.round(totalSeconds / activeDays) : 0;

        res.json({
            totalSeconds,
            dailySeries,
            mostActiveDay,
            dailyAverageSeconds
        });
    });
});

app.get('/api/me/stats', authenticateToken, (req, res) => {
    const user = req.user;

    // 2. Get current user stats
    const userStatsQuery = `
        SELECT 
            COUNT(DISTINCT videoId) as totalVideosViewed,
            SUM(secondsWatched) as totalWatchTimeSeconds
        FROM view_events 
        WHERE userId = ?
    `;

    // 3. Get weekday activity (0 = Sunday, 6 = Saturday in SQLite strftime('%w'))
    const weekdayQuery = `
        SELECT 
            strftime('%w', watchedAt) as weekday,
            SUM(secondsWatched) as seconds
        FROM view_events
        WHERE userId = ?
        GROUP BY weekday
    `;

    db.get(userStatsQuery, [user.id], (err, stats) => {
        if (err) return res.status(500).json({ error: err.message });

        db.all(weekdayQuery, [user.id], (err, weekdayRows) => {
            if (err) return res.status(500).json({ error: err.message });

            // Format weekday data (ensure all days 0-6 exist)
            const activityByWeekday = Array(7).fill(0).map((_, i) => ({ weekday: i, totalWatchTimeSeconds: 0 }));
            weekdayRows.forEach(row => {
                const idx = parseInt(row.weekday);
                if (!isNaN(idx) && activityByWeekday[idx]) {
                    activityByWeekday[idx].totalWatchTimeSeconds = row.seconds;
                }
            });

            // 4. Get COMPARED user stats (The "other" user)
            // We assume only 2 main users: raphael and wilson. We pick the one that is NOT me.
            db.get("SELECT id, username FROM users WHERE id != ? LIMIT 1", [user.id], (err, otherUser) => {
                if (err || !otherUser) {
                    // If no other user, just return my stats
                    return res.json({
                        user: {
                            ...user,
                            totalVideosViewed: stats.totalVideosViewed || 0,
                            totalWatchTimeSeconds: stats.totalWatchTimeSeconds || 0,
                            activityByWeekday
                        },
                        compareWithOtherUser: null
                    });
                }

                // Get other user's aggregates
                db.get(userStatsQuery, [otherUser.id], (err, otherStats) => {
                    res.json({
                        user: {
                            ...user,
                            totalVideosViewed: stats.totalVideosViewed || 0,
                            totalWatchTimeSeconds: stats.totalWatchTimeSeconds || 0,
                            activityByWeekday
                        },
                        compareWithOtherUser: {
                            username: otherUser.username,
                            totalVideosViewed: otherStats?.totalVideosViewed || 0,
                            totalWatchTimeSeconds: otherStats?.totalWatchTimeSeconds || 0
                        }
                    });
                });
            });
        });
    });
});

// --- Video Routes ---

// --- Video Routes ---

app.get('/api/categories', (req, res) => {
    db.all("SELECT DISTINCT category FROM videos ORDER BY category", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(r => r.category));
    });
});

app.get('/api/videos/home', (req, res) => {
    const limit = parseInt(req.query.limit) || 20;

    // Simple random selection from all videos
    const query = "SELECT * FROM videos ORDER BY RANDOM() LIMIT ?";

    db.all(query, [limit], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/videos', (req, res) => {
    const { category, limit, offset, excludeCategory, orderBy } = req.query;

    let query = "SELECT * FROM videos";
    const params = [];
    const conditions = [];

    if (category) {
        conditions.push("category = ?");
        params.push(category);
    }

    if (excludeCategory) {
        conditions.push("category != ?");
        params.push(excludeCategory);
    }

    if (conditions.length > 0) {
        query += " WHERE " + conditions.join(" AND ");
    }

    // Ordering
    if (orderBy === 'random') {
        query += " ORDER BY RANDOM()";
    } else {
        // Default order
        query += " ORDER BY uploadedAt DESC";
    }

    // Default limit/offset if not provided, or use provided values
    if (limit) {
        query += " LIMIT ?";
        params.push(parseInt(limit));

        if (offset) {
            query += " OFFSET ?";
            params.push(parseInt(offset));
        }
    }

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/videos/:id/view', (req, res) => {
    const videoId = req.params.id;
    // Increment view count
    db.run("UPDATE videos SET views = views + 1 WHERE id = ?", [videoId], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        // Log view event (if user is logged in, we could grab userId from header, but for now optional)
        // const userId = req.headers['x-user-id']; 
        // if (userId) db.run("INSERT INTO view_events (userId, videoId) VALUES (?, ?)", [userId, videoId]);

        // Return new view count
        db.get("SELECT views FROM videos WHERE id = ?", [videoId], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ views: row.views });
        });
    });
});

// --- Shorts Routes ---

app.get('/api/shorts', (req, res) => {
    const authHeader = req.headers.authorization;
    let userId = null;
    if (authHeader) {
        const token = authHeader.split(' ')[1];
        if (token && token.includes('.')) {
            try {
                const decoded = jwt.verify(token, JWT_SECRET);
                userId = decoded.id;
            } catch (e) { }
        } else {
            userId = token; // Legacy
        }
    }

    const limit = parseInt(req.query.limit) || 20;
    const cursor = parseInt(req.query.cursor) || 0;

    // Logic: Prefer videos in "shorts" folder, or duration <= 90s
    // Also include like status if user is logged in

    // Pagination: Using OFFSET (cursor) for now. Infinite scroll requires stable ordering,
    // but we use RANDOM()... if we want consistent pages with random, we need a seed or just "more random stuff".
    // The requirement says "restart or re-randomize". So standard random is fine, but duplication might occur.
    // Better strategy for "cursor": 
    // If we want to support "next page", standard random offset is weird. 
    // Let's just return random batches. The frontend asks for cursor=ignored, just "give me more".
    // Or we could use a deterministic shuffle seed per session?
    // Let's stick to simple random batch for now as requested "nextCursor" might just be offset+limit.

    // However, if we simply use Random, fetching page 2 might show items from page 1.
    // To solve this properly without complex session seeds:
    // Just fetch X random items. Frontend handles deduplication if needed?
    // The prompt says "GET /api/shorts?cursor=... returning {items, nextCursor}".
    // Let's implement OFFSET based on query param.
    // Since ORDER BY RANDOM(), OFFSET isn't stable.
    // But for a mock app, this is acceptable. 
    // Ideally we'd persist a "feed session".

    // Let's prioritize "not seen" if possible? No view history for shorts yet.
    // Let's just return random items. 

    const query = `
        SELECT 
            v.*,
            v.category as channel,
            (SELECT COUNT(*) FROM short_likes WHERE mediaId = v.id) as likeCount,
            CASE WHEN ? IS NOT NULL THEN (SELECT COUNT(*) FROM short_likes WHERE mediaId = v.id AND userId = ?) ELSE 0 END as isLiked
        FROM videos v
        WHERE v.videoUrl LIKE '%/shorts/%' OR v.duration <= 90
        ORDER BY RANDOM()
        LIMIT ?
    `;

    db.all(query, [userId, userId, limit], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        // Return { items, nextCursor }
        // For random feed, cursor is just incrementing offset to simulate progress
        res.json({
            items: rows,
            nextCursor: rows.length === limit ? cursor + limit : null
        });
    });
});

app.post('/api/shorts/:mediaId/like', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "No token" });
    const token = authHeader.split(' ')[1];

    let userId = token;
    if (token.includes('.')) {
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            userId = decoded.id;
        } catch (e) { return res.status(403).json({ error: "Invalid token" }); }
    }

    const { mediaId } = req.params;

    // Check if already liked
    db.get("SELECT * FROM short_likes WHERE userId = ? AND mediaId = ?", [userId, mediaId], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        if (row) {
            // Unlike
            db.run("DELETE FROM short_likes WHERE userId = ? AND mediaId = ?", [userId, mediaId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                // Get new count
                db.get("SELECT COUNT(*) as count FROM short_likes WHERE mediaId = ?", [mediaId], (err, row) => {
                    res.json({ liked: false, likeCount: row?.count || 0 });
                });
            });
        } else {
            // Like
            db.run("INSERT INTO short_likes (userId, mediaId) VALUES (?, ?)", [userId, mediaId], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                // Get new count
                db.get("SELECT COUNT(*) as count FROM short_likes WHERE mediaId = ?", [mediaId], (err, row) => {
                    res.json({ liked: true, likeCount: row?.count || 0 });
                });
            });
        }
    });
});

app.get('/api/shorts/:mediaId/comments', (req, res) => {
    const { mediaId } = req.params;
    db.all(`
        SELECT c.*, u.username, u.avatarUrl
        FROM short_comments c
        LEFT JOIN users u ON c.userId = u.id
        WHERE c.mediaId = ?
        ORDER BY c.createdAt DESC
    `, [mediaId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/shorts/:mediaId/comments', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { mediaId } = req.params;
    const { content } = req.body;

    if (!content) return res.status(400).json({ error: "Content required" });

    db.run("INSERT INTO short_comments (userId, mediaId, content) VALUES (?, ?, ?)", [token, mediaId, content], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        const newId = this.lastID;
        // Return full comment object
        db.get(`
            SELECT c.*, u.username, u.avatarUrl
            FROM short_comments c
            LEFT JOIN users u ON c.userId = u.id
            WHERE c.id = ?
        `, [newId], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(row);
        });
    });
});

// --- Playlist Routes ---

app.get('/api/playlists', (req, res) => {
    const userId = req.query.userId;
    if (!userId) return res.status(400).json({ error: "UserId required" });

    db.all("SELECT * FROM playlists WHERE userId = ?", [userId], async (err, playlists) => {
        if (err) return res.status(500).json({ error: err.message });

        // For each playlist, get videoIds
        const result = await Promise.all(playlists.map(async (p) => {
            return new Promise((resolve, reject) => {
                db.all("SELECT videoId FROM playlist_items WHERE playlistId = ?", [p.id], (err, items) => {
                    if (err) reject(err);
                    else resolve({ ...p, videoIds: items.map(i => i.videoId) });
                });
            });
        }));
        res.json(result);
    });
});

app.post('/api/playlists', (req, res) => {
    const { name, userId } = req.body;
    const id = `p_${Date.now()}`;
    db.run("INSERT INTO playlists (id, userId, name) VALUES (?, ?, ?)", [id, userId, name], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id, name, userId, videoIds: [] });
    });
});

app.post('/api/playlists/:id/items', (req, res) => {
    const playlistId = req.params.id;
    const { videoId } = req.body;
    const id = `pi_${Date.now()}`;
    db.run("INSERT INTO playlist_items (id, playlistId, videoId) VALUES (?, ?, ?)", [id, playlistId, videoId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.delete('/api/playlists/:id/items/:videoId', (req, res) => {
    const { id, videoId } = req.params;
    db.run("DELETE FROM playlist_items WHERE playlistId = ? AND videoId = ?", [id, videoId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.delete('/api/playlists/:id', (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM playlist_items WHERE playlistId = ?", [id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        db.run("DELETE FROM playlists WHERE id = ?", [id], (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});



// --- Admin Routes ---

app.get('/api/admin/metrics', (req, res) => {
    db.get("SELECT count(*) as totalVideos, sum(views) as totalViews FROM videos", (err, videoStats) => {
        if (err) return res.status(500).json({ error: err.message });

        db.get("SELECT count(*) as totalPlaylists FROM playlists", (err, plStats) => {
            if (err) return res.status(500).json({ error: err.message });

            db.all("SELECT * FROM videos ORDER BY views DESC LIMIT 5", (err, topVideos) => {
                if (err) return res.status(500).json({ error: err.message });

                // Get online users (active in last 5 minutes)
                db.all("SELECT id, username, avatarUrl, lastSeenAt FROM users", (err, users) => {
                    if (err) return res.status(500).json({ error: err.message });

                    const now = new Date();
                    const activeUsers = users.map(u => {
                        const lastSeen = u.lastSeenAt ? new Date(u.lastSeenAt) : null;
                        // Online if seen in last 60 seconds
                        const isOnline = lastSeen && (now.getTime() - lastSeen.getTime() < 60 * 1000);
                        return {
                            ...u,
                            isOnline,
                            // Mock "watching" status for now, or could query recent view_events
                            currentVideoId: null
                        };
                    });

                    res.json({
                        totalVideos: videoStats.totalVideos,
                        totalViews: videoStats.totalViews,
                        totalPlaylists: plStats.totalPlaylists,
                        topVideos: topVideos.map(v => ({ ...v, channel: v.category })),
                        activeUsers
                    });
                });
            });
        });
    });
});

app.post('/api/admin/resync-library', async (req, res) => {
    try {
        const result = await syncLibrary(db);
        res.json({ success: true, ...result });
    } catch (e) {
        console.error("Sync failed:", e);
        res.status(500).json({ error: e.message });
    }
});

// Admin: Get All Users
app.get('/api/admin/users', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    db.all("SELECT id, username, role, avatarUrl, bannedUntil, banReason, createdAt, lastSeenAt FROM users", (err, users) => {
        if (err) {
            console.error("[Admin Users] Database error:", err);
            return res.status(500).json({ error: err.message });
        }
        res.json(users);
    });
});

// Admin: Ban User
app.post('/api/admin/users/:id/ban', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const { id } = req.params;
    const { durationMinutes, reason } = req.body;

    // Default 1 hour if not specified? Or forever?
    // Let's say if durationMinutes is null -> permanent (e.g. 100 years)
    const duration = durationMinutes ? durationMinutes * 60 * 1000 : 100 * 365 * 24 * 60 * 60 * 1000;
    const bannedUntil = Date.now() + duration;

    db.run("UPDATE users SET bannedUntil = ?, banReason = ? WHERE id = ?", [bannedUntil, reason, id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, bannedUntil });
    });
});

// Admin: Reset Password
app.post('/api/admin/users/:id/reset-password', authenticateToken, async (req, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const { id } = req.params;
    // Reset to generic password "123456" for simplicity, or generate random.
    // Requirement says "Reset a user password". Let's set it to "password123" and force change?
    // Or simpler: generate one.
    const newPassword = 'password123';
    const hashed = await bcrypt.hash(newPassword, 10);

    // Invalidate sessions
    db.run("UPDATE users SET password = ?, tokenVersion = tokenVersion + 1 WHERE id = ?", [hashed, id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, newPassword });
    });
});

// Admin: Unban (Optional but useful)
app.post('/api/admin/users/:id/unban', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const { id } = req.params;
    db.run("UPDATE users SET bannedUntil = NULL, banReason = NULL WHERE id = ?", [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// --- Bug Reporting Routes ---

app.post('/api/bugs', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { title, description, clientInfo } = req.body;
    if (!description) return res.status(400).json({ error: "Description required" });

    db.run(
        "INSERT INTO bug_reports (userId, title, description, clientInfo) VALUES (?, ?, ?, ?)",
        [token, title, description, clientInfo],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        }
    );
});

app.get('/api/bugs', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    // Verify admin
    db.get("SELECT role FROM users WHERE id = ?", [token], (err, user) => {
        if (err || !user || user.role !== 'admin') {
            return res.status(403).json({ error: "Admin only" });
        }

        db.all(
            `SELECT b.*, u.username, u.avatarUrl
             FROM bug_reports b
             LEFT JOIN users u ON b.userId = u.id
             ORDER BY b.createdAt DESC`,
            (err, rows) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json(rows);
            }
        );
    });
});

app.patch('/api/bugs/:id', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { id } = req.params;
    const { status } = req.body;

    // Verify admin
    db.get("SELECT role FROM users WHERE id = ?", [token], (err, user) => {
        if (err || !user || user.role !== 'admin') {
            return res.status(403).json({ error: "Admin only" });
        }

        db.run("UPDATE bug_reports SET status = ? WHERE id = ?", [status, id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
    });
});

// --- Messaging Routes ---

// Mark messages as read
// Get all users (for search/share)
app.get('/api/users', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    db.all("SELECT id, username, avatarUrl, lastSeenAt FROM users WHERE id != ?", [token], (err, users) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(users);
    });
});

app.post('/api/messages/mark-read', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { otherUserId } = req.body;
    if (!otherUserId) return res.status(400).json({ error: "Missing otherUserId" });

    const now = new Date().toISOString();
    db.run(
        `UPDATE messages
         SET isRead = 1, readAt = ?
         WHERE senderId = ? AND recipientId = ? AND isRead = 0`,
        [now, otherUserId, token],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, updated: this.changes });
        }
    );
});

// Update typing status
app.post('/api/messages/typing', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { isTyping } = req.body;
    const now = new Date().toISOString();

    db.run(
        `INSERT OR REPLACE INTO typing_status (userId, isTyping, updatedAt) VALUES (?, ?, ?)`,
        [token, isTyping ? 1 : 0, now],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// Get other user's typing status
app.get('/api/messages/typing', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { otherUserId } = req.query;
    if (!otherUserId) return res.status(400).json({ error: "Missing otherUserId" });

    db.get(
        `SELECT isTyping, updatedAt FROM typing_status WHERE userId = ?`,
        [otherUserId],
        (err, row) => {
            if (err) return res.status(500).json({ error: err.message });

            let isTyping = false;
            if (row && row.isTyping) {
                // Check if last update was recent (< 5 seconds)
                const lastUpdate = new Date(row.updatedAt).getTime();
                if (Date.now() - lastUpdate < 5000) {
                    isTyping = true;
                }
            }
            res.json({ isTyping });
        }
    );
});

// Get conversations (users we've chatted with)
app.get('/api/messages/conversations', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    // Find all users except self
    db.all("SELECT id, username, avatarUrl, lastSeenAt FROM users WHERE id != ?", [token], (err, users) => {
        if (err) return res.status(500).json({ error: err.message });

        // For each user, find last message and unread count
        const promises = users.map(u => {
            return new Promise((resolve) => {
                db.get(
                    `SELECT * FROM messages
                     WHERE (senderId = ? AND recipientId = ?) OR (senderId = ? AND recipientId = ?)
                     ORDER BY id DESC LIMIT 1`,
                    [token, u.id, u.id, token],
                    (err, lastMsg) => {
                        if (err) return resolve({ ...u, lastMessage: null, unreadCount: 0 });

                        db.get(
                            `SELECT count(*) as count FROM messages WHERE senderId = ? AND recipientId = ? AND isRead = 0`,
                            [u.id, token],
                            (err, countRow) => {
                                resolve({
                                    ...u,
                                    lastMessage: lastMsg,
                                    unreadCount: countRow ? countRow.count : 0,
                                    isOnline: (() => {
                                        const lastSeen = u.lastSeenAt ? new Date(u.lastSeenAt) : null;
                                        return !!(lastSeen && (new Date().getTime() - lastSeen.getTime() < 60 * 1000));
                                    })()
                                });
                            }
                        );
                    }
                );
            });
        });

        Promise.all(promises).then(conversations => {
            // Sort by last message date
            conversations.sort((a, b) => {
                const dateA = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
                const dateB = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
                return dateB - dateA;
            });
            res.json(conversations);
        });
    });
});

// Get thread with a user (Alias for /with/:userId)
app.get(['/api/messages/thread/:otherUserId', '/api/messages/with/:otherUserId'], (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });
    const { otherUserId } = req.params;

    // Fetch messages
    db.all(
        `SELECT messages.*, videos.title as sharedMediaTitle, videos.thumbnailUrl as sharedMediaThumbnail
         FROM messages
         LEFT JOIN videos ON messages.sharedMediaId = videos.id
         WHERE (senderId = ? AND recipientId = ?) OR (senderId = ? AND recipientId = ?)
         ORDER BY messages.id ASC`,
        [token, otherUserId, otherUserId, token],
        (err, messages) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(messages);
        }
    );
});

// Get unread message count
app.get('/api/messages/unread-count', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    db.get(
        "SELECT count(*) as count FROM messages WHERE recipientId = ? AND isRead = 0",
        [token],
        (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ count: row ? row.count : 0 });
        }
    );
});

// Mark messages as read
app.post('/api/messages/mark-read', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { senderId } = req.body; // The user whose messages we are reading (senderId = senderId, recipientId = me)
    if (!senderId) return res.status(400).json({ error: "Missing senderId" });

    db.run(
        "UPDATE messages SET isRead = 1 WHERE senderId = ? AND recipientId = ?",
        [senderId, token],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// Mark messages as read (Legacy endpoint, keeping for compatibility if needed, but new one is better)
app.post('/api/messages/read', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { userId } = req.body;

    db.run(
        "UPDATE messages SET isRead = 1 WHERE senderId = ? AND recipientId = ?",
        [userId, token],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// Send message
app.post('/api/messages/send', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { recipientId, content, imageUrl } = req.body;
    if (!content && !imageUrl) return res.status(400).json({ error: "Empty message" });

    db.run(
        "INSERT INTO messages (senderId, recipientId, content, imageUrl) VALUES (?, ?, ?, ?)",
        [token, recipientId, content || null, imageUrl || null],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            // Return the created message
            db.get("SELECT * FROM messages WHERE id = ?", [this.lastID], (err, row) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json(row);
            });
        }
    );
});

// Upload image
app.post('/api/messages/share', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });

    const { recipientId, mediaId, optionalText } = req.body;
    if (!recipientId || !mediaId) return res.status(400).json({ error: "Missing required fields" });

    db.get("SELECT * FROM videos WHERE id = ?", [mediaId], (err, media) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!media) return res.status(404).json({ error: "Media not found" });

        const now = new Date().toISOString();
        db.run(
            `INSERT INTO messages 
             (senderId, recipientId, content, imageUrl, sharedMediaId, sharedMediaType, createdAt, isRead)
             VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
            [token, recipientId, optionalText || null, media.thumbnailUrl, mediaId, media.mediaType || 'video', now],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });

                const msgId = this.lastID;
                res.json({
                    id: msgId,
                    senderId: token,
                    recipientId,
                    content: optionalText || null,
                    imageUrl: media.thumbnailUrl,
                    sharedMediaId: mediaId,
                    sharedMediaType: media.mediaType || 'video',
                    createdAt: now,
                    isRead: 0,
                    sharedMediaTitle: media.title,
                    readAt: null
                });
            }
        );
    });
});

app.post('/api/messages/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file" });

    // Return path relative to public
    // We stored in public/uploads/messages, so URL is /uploads/messages/filename
    const imageUrl = `/uploads/messages/${req.file.filename}`;
    res.json({ imageUrl });
});



// Get chat theme
app.get('/api/chat-theme/:otherUserId', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });
    const { otherUserId } = req.params;

    const [userA, userB] = normalizePair(token, otherUserId);

    db.get(
        "SELECT backgroundId FROM conversation_themes WHERE userA = ? AND userB = ?",
        [userA, userB],
        (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ backgroundId: row ? row.backgroundId : null });
        }
    );
});

// Set chat theme
app.post('/api/chat-theme/:otherUserId', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: "No token" });
    const { otherUserId } = req.params;
    const { backgroundId } = req.body;

    if (!backgroundId) return res.status(400).json({ error: "Missing backgroundId" });

    const [userA, userB] = normalizePair(token, otherUserId);

    db.run(
        `INSERT INTO conversation_themes (userA, userB, backgroundId)
         VALUES (?, ?, ?)
         ON CONFLICT(userA, userB)
         DO UPDATE SET backgroundId = excluded.backgroundId,
                       updatedAt = CURRENT_TIMESTAMP`,
        [userA, userB, backgroundId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, backgroundId });
        }
    );
});


app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    // Run sync on startup after DB is ready
    dbReady.then(() => {
        syncLibrary(db).catch(err => console.error("Startup sync failed:", err));
    }).catch(err => {
        console.error("Database initialization failed:", err);
    });
});

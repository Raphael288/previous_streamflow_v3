import express from 'express';
import cors from 'cors';
import { initDb, getVideos, upsertVideo, incrementVideoView, getMetrics, updateUserAvatar, logUserHeartbeat, getUserStats } from './db';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Initialize DB
initDb();

// Routes

// Get all videos
app.get('/api/videos', async (req, res) => {
    try {
        const videos = await getVideos();
        res.json(videos);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch videos' });
    }
});

// Initialize/Seed videos (called by frontend if needed, or we can just rely on the DB seed)
app.post('/api/videos/init', async (req, res) => {
    try {
        const videos = req.body; // Expecting array of videos
        if (Array.isArray(videos)) {
            for (const v of videos) {
                await upsertVideo(v);
            }
        }
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to seed videos' });
    }
});

// Increment View Count
app.post('/api/videos/:id/view', async (req, res) => {
    try {
        const views = await incrementVideoView(req.params.id);
        res.json({ views });
    } catch (e) {
        res.status(500).json({ error: 'Failed to increment view' });
    }
});

// Admin Metrics
app.get('/api/admin/metrics', async (req, res) => {
    try {
        const metrics = await getMetrics();
        res.json(metrics);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch metrics' });
    }
});

// Update Avatar
app.put('/api/users/me/avatar', async (req, res) => {
    const { userId, avatarUrl } = req.body;
    if (!userId || !avatarUrl) {
        res.status(400).json({ error: 'Missing userId or avatarUrl' });
        return;
    }
    try {
        await updateUserAvatar(userId, avatarUrl);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to update avatar' });
    }
});

// Heartbeat (Time Tracking)
app.post('/api/users/me/heartbeat', async (req, res) => {
    const { userId } = req.body;
    if (!userId) {
        res.status(400).json({ error: 'Missing userId' });
        return;
    }
    try {
        await logUserHeartbeat(userId);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to log heartbeat' });
    }
});

// Get User Stats
app.get('/api/users/:username/stats', async (req, res) => {
    const { username } = req.params;
    // In a real app we'd look up ID by username, but here we'll pass ID in query or handle simple mapping
    // For simplicity in this demo, the frontend will pass the userId as a query param `id`
    // or we assume known mapping. Let's use the query param `userId` for robustness.
    const userId = req.query.userId as string;
    
    if (!userId) {
        res.status(400).json({ error: 'Missing userId query param' });
        return;
    }

    try {
        const stats = await getUserStats(userId, username);
        res.json(stats);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
import { Video, UserStats, Playlist, User, Short, ShortComment } from '../types';

export const API_BASE_URL = `${window.location.protocol}//${window.location.hostname}:3001`;
const API_URL = `${API_BASE_URL}/api`;

const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
};

export const ApiService = {
    // Auth
    login: async (credentials: any): Promise<any> => {
        try {
            const res = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(credentials)
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                // Throw object with all details
                throw {
                    message: errorData.error || 'Login failed',
                    code: errorData.code,
                    reason: errorData.reason,
                    bannedUntil: errorData.bannedUntil
                };
            }
            return await res.json();
        } catch (e: any) {
            // Re-throw if it's already our structured error
            if (e.code || e.message) throw e;
            throw { message: e.message || 'Network error' };
        }
    },

    getMe: async (token?: string | null): Promise<User | null> => {
        const authToken = token || localStorage.getItem('token');
        if (!authToken) return null;
        try {
            const res = await fetch(`${API_URL}/me`, {
                headers: { 'Authorization': `Bearer ${authToken}` }
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                if (res.status === 403 && err.code === 'BANNED') {
                    throw { status: 403, code: 'BANNED', ...err };
                }
                return null;
            }
            return await res.json();
        } catch (e: any) {
            if (e.code === 'BANNED') throw e;
            return null;
        }
    },

    getUsers: async (): Promise<User[]> => {
        const token = localStorage.getItem('token');
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/users`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    // Videos
    getCategories: async (): Promise<string[]> => {
        try {
            const res = await fetch(`${API_URL}/categories`);
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    getVideos: async (category?: string, limit?: number, offset?: number, excludeCategory?: string, orderBy?: string): Promise<Video[]> => {
        try {
            const params = new URLSearchParams();
            if (category) params.append('category', category);
            if (limit) params.append('limit', limit.toString());
            if (offset) params.append('offset', offset.toString());
            if (excludeCategory) params.append('excludeCategory', excludeCategory);
            if (orderBy) params.append('orderBy', orderBy);

            const res = await fetch(`${API_URL}/videos?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to fetch videos');
            return await res.json();
        } catch (e) {
            console.error("Backend unavailable", e);
            return [];
        }
    },

    getHomeVideos: async (limit: number = 20): Promise<Video[]> => {
        try {
            const res = await fetch(`${API_URL}/videos/home?limit=${limit}`);
            if (!res.ok) throw new Error('Failed to fetch home videos');
            return await res.json();
        } catch (e) {
            console.error("Backend unavailable", e);
            return [];
        }
    },

    initVideos: async (videos: Video[]) => {
        // No-op, handled by server seeding
    },

    incrementView: async (id: string): Promise<number | null> => {
        try {
            const res = await fetch(`${API_URL}/videos/${id}/view`, { method: 'POST' });
            if (!res.ok) return null;
            const data = await res.json();
            return data.views;
        } catch (e) {
            return null;
        }
    },

    getAdminMetrics: async () => {
        try {
            const res = await fetch(`${API_URL}/admin/metrics`);
            if (!res.ok) throw new Error('Failed');
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    getAdminUsers: async (): Promise<User[]> => {
        const token = localStorage.getItem('token');
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/admin/users`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) {
                console.error('[Admin] Failed to fetch users:', res.status, res.statusText);
                return [];
            }
            return await res.json();
        } catch (e) {
            console.error('[Admin] Error fetching users:', e);
            return [];
        }
    },

    adminBanUser: async (userId: string, durationMinutes: number | null, reason: string) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/admin/users/${userId}/ban`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ durationMinutes, reason })
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    adminUnbanUser: async (userId: string) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/admin/users/${userId}/unban`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    adminResetPassword: async (userId: string) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/admin/users/${userId}/reset-password`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return null;
            return await res.json(); // { success: true, newPassword: '...' }
        } catch (e) {
            return null;
        }
    },

    resyncLibrary: async () => {
        try {
            const res = await fetch(`${API_URL}/admin/resync-library`, { method: 'POST' });
            if (!res.ok) throw new Error('Failed');
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    sendVideoHeartbeat: async (videoId: string, secondsDelta: number) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            await fetch(`${API_URL}/activity/heartbeat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ videoId, secondsDelta })
            });
        } catch (e) {
            // ignore
        }
    },

    getUserStats: async (userId: string) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/stats/user/${userId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Failed');
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    getHistory: async (limit: number = 30): Promise<(Video & { lastViewedAt: string })[]> => {
        const token = localStorage.getItem('token');
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/history?limit=${limit}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },


    // Shorts
    getShorts: async (limit: number = 30, cursor: number = 0): Promise<{ items: Short[], nextCursor: number | null }> => {
        const token = localStorage.getItem('token');
        try {
            const res = await fetch(`${API_URL}/shorts?limit=${limit}&cursor=${cursor}`, {
                headers: token ? { 'Authorization': `Bearer ${token}` } : {}
            });
            if (!res.ok) return { items: [], nextCursor: null };
            return await res.json();
            // Backend now returns { items, nextCursor }
            // If backend returned array (old), handle fallback?
            // But we updated backend.
        } catch (e) {
            return { items: [], nextCursor: null };
        }
    },

    toggleShortLike: async (mediaId: string): Promise<{ liked: boolean, likeCount: number } | null> => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/shorts/${mediaId}/like`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    getShortComments: async (mediaId: string): Promise<ShortComment[]> => {
        try {
            const res = await fetch(`${API_URL}/shorts/${mediaId}/comments`);
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    postShortComment: async (mediaId: string, content: string): Promise<ShortComment | null> => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/shorts/${mediaId}/comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ content })
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    // Playlists
    getPlaylists: async (userId: string): Promise<Playlist[]> => {
        try {
            const res = await fetch(`${API_URL}/playlists?userId=${userId}`);
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    createPlaylist: async (userId: string, name: string): Promise<Playlist | null> => {
        try {
            const res = await fetch(`${API_URL}/playlists`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, name })
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    addToPlaylist: async (playlistId: string, videoId: string): Promise<boolean> => {
        try {
            const res = await fetch(`${API_URL}/playlists/${playlistId}/items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ videoId })
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    removeFromPlaylist: async (playlistId: string, videoId: string): Promise<boolean> => {
        try {
            const res = await fetch(`${API_URL}/playlists/${playlistId}/items/${videoId}`, {
                method: 'DELETE'
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    deletePlaylist: async (playlistId: string): Promise<boolean> => {
        try {
            const res = await fetch(`${API_URL}/playlists/${playlistId}`, {
                method: 'DELETE'
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    // User Profile & Stats
    uploadAvatar: async (file: File): Promise<string | null> => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        const formData = new FormData();
        formData.append('avatar', file);

        try {
            const res = await fetch(`${API_URL}/users/me/avatar`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });
            if (!res.ok) return null;
            const data = await res.json();
            return data.avatarUrl;
        } catch (e) {
            return null;
        }
    },

    updateAvatar: async (userId: string, avatarUrl: string): Promise<boolean> => {
        try {
            const res = await fetch(`${API_URL}/users/me/avatar`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, avatarUrl })
            });
            return res.ok;
        } catch (e) {
            return false;
        }
    },

    sendUserHeartbeat: async (userId: string) => {
        try {
            await fetch(`${API_URL}/users/me/heartbeat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId })
            });
        } catch (e) {
            // silent fail
        }
    },

    // Chat Theme
    getChatTheme: async (otherUserId: string) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            // New endpoint: /api/conversations/:id/theme
            const res = await fetch(`${API_URL}/conversations/${otherUserId}/theme`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return null;
            // Response is { theme: string | null }
            const data = await res.json();
            return { backgroundId: data.theme }; // Mapping back to backgroundId for frontend compatibility if needed, or I should update frontend usage. 
            // Actually MessagesPage uses `backgroundId` property. Let's keep it consistent for now or refactor.
            // Expected return by MessagesPage: { backgroundId: string | null } (implied by usage `theme.backgroundId`)
        } catch (e) {
            return null;
        }
    },

    setChatTheme: async (otherUserId: string, theme: string) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/conversations/${otherUserId}/theme`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ theme })
            });
            if (!res.ok) return null;
            const data = await res.json();
            return { success: true, backgroundId: data.theme };
        } catch (e) {
            return null;
        }
    },

    uploadChatBackground: async (file: File) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        const formData = new FormData();
        formData.append('background', file);

        try {
            const res = await fetch(`${API_URL}/chat-backgrounds/upload`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });
            if (!res.ok) return null;
            return await res.json(); // returns { url: string }
        } catch (e) {
            return null;
        }
    },

    shareMedia: async (recipientId: string, mediaId: string, optionalText?: string) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/messages/share`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ recipientId, mediaId, optionalText })
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    getMyStats: async () => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/me/stats`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Failed');
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    // Messaging
    getUnreadMessageCount: async (): Promise<number> => {
        try {
            const res = await fetch(`${API_URL}/messages/unread-count`, {
                headers: getAuthHeaders()
            });
            if (!res.ok) return 0;
            const data = await res.json();
            return data.count || 0;
        } catch (e) {
            return 0;
        }
    },



    getConversations: async () => {
        const token = localStorage.getItem('token');
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/messages/conversations`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    getMessagesWith: async (otherUserId: string) => {
        const token = localStorage.getItem('token');
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/messages/with/${otherUserId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    sendMessage: async (recipientId: string, content?: string, imageUrl?: string) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        try {
            const res = await fetch(`${API_URL}/messages/send`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ recipientId, content, imageUrl })
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        }
    },

    markMessagesRead: async (otherUserId: string) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            await fetch(`${API_URL}/messages/mark-read`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ otherUserId })
            });
        } catch (e) {
            console.error("Mark read failed", e);
        }
    },

    markMessagesAsRead: async (otherUserId: string) => {
        return ApiService.markMessagesRead(otherUserId);
    },

    updateTypingStatus: async (isTyping: boolean) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            await fetch(`${API_URL}/messages/typing`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ isTyping })
            });
        } catch (e) {
            // silent fail
        }
    },

    getTypingStatus: async (otherUserId: string): Promise<boolean> => {
        const token = localStorage.getItem('token');
        if (!token) return false;
        try {
            const res = await fetch(`${API_URL}/messages/typing?otherUserId=${otherUserId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                return !!data.isTyping;
            }
            return false;
        } catch (e) {
            return false;
        }
    },


    uploadMessageImage: async (file: File) => {
        const token = localStorage.getItem('token');
        if (!token) return null;
        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch(`${API_URL}/messages/upload`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });
            if (!res.ok) return null;
            const data = await res.json();
            return data.imageUrl;
        } catch (e) {
            return null;
        }
    },

    // Bug Reporting
    reportBug: async (title: string, description: string, clientInfo: string) => {
        const token = localStorage.getItem('token');
        if (!token) throw new Error("No token");
        const res = await fetch(`${API_URL}/bugs`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ title, description, clientInfo })
        });
        if (!res.ok) throw new Error("Failed to report bug");
        return await res.json();
    },

    getBugReports: async () => {
        const token = localStorage.getItem('token');
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/bugs`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) return [];
            return await res.json();
        } catch (e) {
            return [];
        }
    },

    updateBugStatus: async (id: number, status: string) => {
        const token = localStorage.getItem('token');
        if (!token) return;
        await fetch(`${API_URL}/bugs/${id}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        });
    }
};

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, Video, UserRole, Playlist, UserStats, PageView } from './types';
import { MOCK_USERS, MOCK_PLAYLISTS, MOCK_SESSIONS } from './services/mockData';
import { ApiService } from './services/api';
import MediaViewer from './components/MediaViewer';
import { TopNavigation } from './components/TopNavigation';
import { formatTimestamp } from './utils/format';
import { VideoCard } from './components/VideoCard';
import { Home, Search, Library, List, Menu, Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Maximize, MoreVertical, Plus, Trash2, X, Upload, User as UserIcon, LogOut, Settings, Film, Image as ImageIcon, MessageSquare, Send, Paperclip, FolderPlus, PlusCircle, Check, BarChart2, Camera, Bug, LayoutDashboard, PlaySquare, Palette, Share2, Smartphone, History } from 'lucide-react';
import ChatThemeModal from './components/ChatThemeModal';


import ShareMediaModal from './components/ShareMediaModal';
import MessagesPage from './components/MessagesPage';
import { HistoryPage } from './components/HistoryPage';
import { ShortsPage } from './components/ShortsPage';


// PageView is imported from types.ts

type PlayContext =
    | { type: 'global' }
    | { type: 'playlist', playlistId: string };

// --- Components ---

// 4. Login Page Component
const LoginPage = ({ onLogin }: { onLogin: (creds: any) => void }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onLogin({ username, password });
    };

    return (
        <div className="min-h-screen w-full bg-[#09090b] flex items-center justify-center p-4">
            <div className="bg-[#18181b] p-8 rounded-2xl shadow-2xl w-full max-w-md border border-white/5">
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-bold text-white mb-2">StreamFlow</h1>
                    <p className="text-zinc-400">Private Video Platform</p>
                </div>
                {error && <div className="bg-red-500/10 text-red-500 p-3 rounded-lg mb-4 text-sm text-center">{error}</div>}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-zinc-400 mb-1">Username</label>
                        <input
                            type="text"
                            className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition"
                            placeholder="Enter username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-zinc-400 mb-1">Password</label>
                        <input
                            type="password"
                            className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>
                    <button type="submit" className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-lg transition duration-200">
                        Sign In
                    </button>
                </form>
            </div>
        </div>
    );
};

// 5. Home Page Component
const HomePage = ({
    onVideoSelect,
    onQuickAdd,
    selectedCategory,
    searchQuery
}: {
    onVideoSelect: (v: Video) => void,
    onQuickAdd: (id: string) => void,
    selectedCategory: string | null,
    searchQuery: string
}) => {
    const [videos, setVideos] = useState<Video[]>([]);
    const [loading, setLoading] = useState(true);
    const [hasMore, setHasMore] = useState(true);

    // Pagination state
    const [offset, setOffset] = useState(0);
    const LIMIT = 60;

    useEffect(() => {
        const fetchContent = async () => {
            setLoading(true);
            setOffset(0);
            setHasMore(true);

            if (searchQuery) {
                // Search Mode: Fetch all (or many) and filter client-side
                // Since backend doesn't support search yet, we fetch a large batch
                const res = await ApiService.getVideos(selectedCategory || undefined, 1000, 0);
                const filtered = (res || []).filter(v => v && v.title && v.title.toLowerCase().includes(searchQuery.toLowerCase()));
                setVideos(filtered);
                setHasMore(false); // Disable load more for search results for now
            } else if (selectedCategory) {
                // Normal category filter behavior
                const res = await ApiService.getVideos(selectedCategory, LIMIT, 0);
                setVideos(res);
                if (res.length < LIMIT) setHasMore(false);
            } else {
                // Home Page Logic: Random Mix
                const videos = await ApiService.getHomeVideos(LIMIT);
                setVideos(videos);
            }
            setLoading(false);
        };

        fetchContent();
    }, [selectedCategory, searchQuery]);

    const handleLoadMore = async () => {
        if (searchQuery) return; // No load more for search

        const newOffset = offset + LIMIT;
        setOffset(newOffset);

        if (selectedCategory) {
            const moreVideos = await ApiService.getVideos(selectedCategory, LIMIT, newOffset);
            setVideos(prev => [...prev, ...moreVideos]);
            if (moreVideos.length < LIMIT) setHasMore(false);
        } else {
            // Load more random videos
            const moreVideos = await ApiService.getVideos(undefined, LIMIT, newOffset, undefined, 'random');
            setVideos(prev => [...prev, ...moreVideos]);
            // If random endpoint returns fewer than generic limit (or 0), we stop.
            if (moreVideos.length === 0) setHasMore(false);
        }
    };

    if (loading && videos.length === 0) {
        return <div className="p-10 text-center text-white">Loading...</div>;
    }

    return (
        <div className="p-6 animate-fade-in-up">
            <h2 className="text-2xl font-bold text-white mb-6">
                {searchQuery ? `Search: ${searchQuery} ` : (selectedCategory ? (selectedCategory === 'autre' ? 'Featured' : selectedCategory) : 'Recommended')}
            </h2>
            {videos.length === 0 ? (
                <div className="text-center text-zinc-500 py-10">
                    <Search size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No videos found matching your search.</p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                        {videos.filter(v => v && v.id).map((video, index) => (
                            <div key={video.id} className="animate-fade-in-up" style={{ animationDelay: `${index * 0.05}s` }}>
                                <VideoCard
                                    key={video.id}
                                    video={video}
                                    onSelect={() => onVideoSelect(video)}
                                    onQuickAdd={() => onQuickAdd(video.id)}
                                />
                            </div>
                        ))}
                    </div>
                    {hasMore && (
                        <div className="mt-8 flex justify-center">
                            <button
                                onClick={handleLoadMore}
                                className="bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-full font-semibold transition"
                            >
                                Load More
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

// 6. Watch Page Component
const WatchPageContent = ({
    currentVideo,
    videoQueue,
    playContext,
    onVideoSelect,
    onNext,
    onPrev,
    playlists,
    user,
    onOpenAddToPlaylist,
    onShare
}: {
    currentVideo: Video,
    videoQueue: Video[],
    playContext: PlayContext,
    onVideoSelect: (v: Video) => void,
    onNext: () => void,
    onPrev: () => void,
    playlists: Playlist[],
    user: User,
    onOpenAddToPlaylist: (videoId: string) => void,
    onShare: () => void
}) => {
    const [isLooping, setIsLooping] = useState(false);

    // Scroll to top when video changes
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [currentVideo.id]);

    // Increment View Count on Load (Real Backend)
    const viewCountedRef = useRef<string | null>(null);
    useEffect(() => {
        if (viewCountedRef.current === currentVideo.id) return;

        ApiService.incrementView(currentVideo.id);
        viewCountedRef.current = currentVideo.id;
    }, [currentVideo.id]);

    // Heartbeat for activity tracking
    useEffect(() => {
        const INTERVAL = 15; // seconds
        const intervalId = setInterval(() => {
            ApiService.sendVideoHeartbeat(currentVideo.id, INTERVAL);
        }, INTERVAL * 1000);

        // Cleanup: send remaining time if needed, but for simplicity just clear interval
        // Ideally we'd track start time and send delta on unmount/change
        return () => clearInterval(intervalId);
    }, [currentVideo.id]);

    const playlistName = playContext.type === 'playlist'
        ? playlists.find(p => p.id === playContext.playlistId)?.name
        : null;

    // OPTIMIZATION: Slice the list to avoid massive DOM re-renders on mobile
    // We show Current Video + Next 40 items.
    const displayList = React.useMemo(() => {
        if (videoQueue.length <= 50) return videoQueue;

        const currentIndex = videoQueue.findIndex(v => v.id === currentVideo.id);
        if (currentIndex === -1) return videoQueue.slice(0, 50);

        // Create a window of 50 items starting from current
        const result = [];
        for (let i = 0; i < 50; i++) {
            result.push(videoQueue[(currentIndex + i) % videoQueue.length]);
        }
        return result;
    }, [videoQueue, currentVideo.id]);

    // Calculate next video for preloading
    const nextVideoIndex = (videoQueue.findIndex(v => v.id === currentVideo.id) + 1) % videoQueue.length;
    const nextVideoUrl = videoQueue[nextVideoIndex]?.videoUrl;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 md:p-6 max-w-[1800px] mx-auto">
            {/* Primary Column: Video Player & Info */}
            <div className="col-span-1 lg:col-span-8 space-y-4">
                <MediaViewer
                    video={currentVideo}
                    onNext={onNext}
                    onPrevious={onPrev}
                    onAddToPlaylist={() => onOpenAddToPlaylist(currentVideo.id)}
                    isLooping={isLooping}
                    toggleLoop={() => setIsLooping(!isLooping)}
                    autoPlay={true}
                />

                <div className="space-y-3">
                    <h1 className="text-xl md:text-2xl font-bold text-white line-clamp-2">{currentVideo.title}</h1>
                    <div className="flex items-center justify-between pb-4 border-b border-white/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center text-white font-bold text-lg">
                                {(currentVideo.channel || 'U')[0]}
                            </div>
                            <div>
                                <h3 className="font-semibold text-white">{currentVideo.channel || 'Unknown'}</h3>
                                <p className="text-xs text-zinc-400">12K subscribers</p>
                            </div>
                            <button className="ml-4 bg-white text-black px-4 py-1.5 rounded-full text-sm font-semibold hover:bg-zinc-200 transition">
                                Subscribe
                            </button>
                        </div>
                        <div className="flex items-center space-x-2">
                            <button onClick={onShare} className="bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg text-zinc-300 text-sm font-medium transition flex items-center gap-2">
                                <Share2 size={16} />
                                Share
                            </button>
                            <span className="bg-white/5 px-3 py-1.5 rounded-lg text-zinc-300 text-sm font-medium hover:bg-white/10 cursor-pointer transition">
                                {currentVideo.views.toLocaleString()} views
                            </span>
                            <span className="bg-white/5 px-3 py-1.5 rounded-lg text-zinc-300 text-sm font-medium hover:bg-white/10 cursor-pointer transition">
                                {currentVideo.uploadedAt}
                            </span>
                        </div>
                    </div>
                    <div className="bg-[#18181b] p-3 rounded-xl text-sm text-zinc-300">
                        <p>
                            <span className="font-bold text-white">Description: </span>
                            This is a demo video for the StreamFlow application. It showcases high-quality playback with a custom React player control set.
                        </p>
                    </div>
                </div>
            </div>

            {/* Secondary Column: Next Videos List */}
            <div className="col-span-1 lg:col-span-4">
                <div className="lg:h-[calc(100vh-120px)] lg:overflow-y-auto lg:pr-2 custom-scrollbar">
                    {playlistName && (
                        <div className="mb-4 bg-white/5 border border-white/5 rounded-xl p-4">
                            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Playing from</h4>
                            <div className="flex items-center justify-between">
                                <h3 className="text-white font-bold truncate pr-2">{playlistName}</h3>
                                <List size={16} className="text-zinc-400" />
                            </div>
                        </div>
                    )}

                    <h3 className="text-lg font-bold text-white mb-4">
                        {playContext.type === 'playlist' ? 'Up Next in Playlist' : 'Up Next'}
                    </h3>

                    <div className="space-y-2">
                        {displayList.map((video, idx) => {
                            const isCurrent = video.id === currentVideo.id;
                            return (
                                <div
                                    key={`${video.id}-${idx}`}
                                    onClick={() => onVideoSelect(video)}
                                    className={`flex gap-3 cursor-pointer group hover:bg-white/5 p-2 rounded-xl transition relative ${isCurrent ? 'bg-white/10 ring-1 ring-red-500/50' : ''}`}
                                >
                                    {playContext.type === 'playlist' && (
                                        <div className="flex items-center justify-center w-6 text-zinc-500 text-sm font-medium flex-shrink-0">
                                            {isCurrent ? <Play size={12} fill="currentColor" className="text-white" /> : idx + 1}
                                        </div>
                                    )}
                                    <div className="relative min-w-[140px] w-36 h-20 rounded-lg overflow-hidden bg-zinc-800 flex-shrink-0">
                                        <img
                                            src={video.thumbnailUrl}
                                            alt={video.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                            loading="lazy"
                                        />
                                        <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[10px] px-1 rounded">
                                            {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                                        </span>
                                        {/* Quick Add Button */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onOpenAddToPlaylist(video.id);
                                            }}
                                            className="absolute top-1 right-1 bg-black/70 hover:bg-red-600 text-white p-1 rounded-md opacity-0 group-hover:opacity-100 transition duration-200"
                                            title="Add to playlist"
                                        >
                                            <Plus size={14} />
                                        </button>

                                        {/* Play Overlay */}
                                        {isCurrent && playContext.type === 'global' && (
                                            <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                                                <div className="bg-red-600 rounded-full p-1">
                                                    <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-col pt-0.5 min-w-0">
                                        <h4 className={`text-sm font-semibold leading-tight mb-1 line-clamp-2 transition-colors ${isCurrent ? 'text-red-400' : 'text-white group-hover:text-red-400'}`}>
                                            {video.title}
                                        </h4>
                                        <p className="text-xs text-zinc-400 truncate">{video.channel}</p>
                                        {isCurrent && <p className="text-xs text-red-500 font-medium mt-1">Now Playing</p>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

// 7. Playlist Detail Page
const PlaylistPage = ({
    playlist,
    allVideos,
    onPlayVideo,
    onRemoveFromPlaylist,
    onQuickAdd
}: {
    playlist: Playlist,
    allVideos: Video[],
    onPlayVideo: (v: Video) => void,
    onRemoveFromPlaylist: (vidId: string) => void,
    onQuickAdd: (id: string) => void
}) => {
    const playlistVideos = playlist.videoIds.map(id => allVideos.find(v => v.id === id)).filter(Boolean) as Video[];

    return (
        <div className="p-6 max-w-6xl mx-auto">
            <div className="bg-gradient-to-b from-zinc-800/50 to-transparent p-6 rounded-3xl mb-8 flex flex-col md:flex-row gap-8 items-start">
                <div className="w-full md:w-64 aspect-video md:aspect-square rounded-2xl bg-zinc-800 overflow-hidden shadow-2xl relative group">
                    {playlistVideos.length > 0 ? (
                        <img src={playlistVideos[0].thumbnailUrl} className="w-full h-full object-cover" alt="Playlist Cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-500 bg-zinc-900">
                            <List size={48} />
                        </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300">
                        <PlaySquare size={48} className="text-white" />
                    </div>
                </div>
                <div className="flex-1 space-y-4">
                    <div>
                        <h2 className="text-sm font-bold text-zinc-400 uppercase tracking-wider mb-1">Playlist</h2>
                        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">{playlist.name}</h1>
                        <div className="flex items-center text-zinc-400 text-sm gap-4">
                            <span>{playlistVideos.length} videos</span>
                            <span>•</span>
                            <span>Created just now</span>
                        </div>
                    </div>
                    {playlistVideos.length > 0 && (
                        <button
                            onClick={() => onPlayVideo(playlistVideos[0])}
                            className="bg-white text-black px-8 py-3 rounded-full font-bold hover:bg-zinc-200 transition flex items-center gap-2"
                        >
                            <PlaySquare size={20} fill="currentColor" className="text-black" />
                            Play All
                        </button>
                    )}
                </div>
            </div>

            <div className="space-y-1">
                {playlistVideos.length === 0 ? (
                    <div className="text-center py-10 text-zinc-500">
                        <p>This playlist is empty.</p>
                        <p className="text-sm mt-2">Go to a video and click "Save" to add it here.</p>
                    </div>
                ) : (
                    playlistVideos.map((video, idx) => (
                        <div key={`${video.id} -${idx} `} className="flex items-center gap-4 p-3 hover:bg-white/5 rounded-xl group transition relative">
                            <span className="text-zinc-500 font-medium w-6 text-center">{idx + 1}</span>
                            <div
                                onClick={() => onPlayVideo(video)}
                                className="w-32 aspect-video bg-zinc-800 rounded-lg overflow-hidden cursor-pointer relative flex-shrink-0"
                            >
                                <img src={video.thumbnailUrl} alt={video.title} className="w-full h-full object-cover" />
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onQuickAdd(video.id);
                                    }}
                                    className="absolute top-1 right-1 bg-black/70 hover:bg-red-600 text-white p-1 rounded-md opacity-0 group-hover:opacity-100 transition duration-200"
                                    title="Add to playlist"
                                >
                                    <Plus size={14} />
                                </button>
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3
                                    onClick={() => onPlayVideo(video)}
                                    className="text-white font-semibold cursor-pointer hover:text-red-400 transition truncate"
                                >
                                    {video.title}
                                </h3>
                                <p className="text-zinc-400 text-sm">{video.channel}</p>
                            </div>
                            <div className="text-zinc-400 text-sm pr-4">
                                {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onRemoveFromPlaylist(video.id);
                                }}
                                className="p-2 text-zinc-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition"
                                title="Remove from playlist"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>

    );
};
// 8. Admin Panel Component
const AdminPanel = () => {
    const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'library' | 'bugs'>('overview');
    const [metrics, setMetrics] = useState<any>(null);
    const [syncing, setSyncing] = useState(false);
    const [bugReports, setBugReports] = useState<any[]>([]);

    // Users Management
    const [users, setUsers] = useState<User[]>([]);
    const [banModalOpen, setBanModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);

    useEffect(() => {
        // Assuming AdminPanel is always "open" when rendered, or we need an isOpen prop
        ApiService.getAdminMetrics().then(setMetrics);
        ApiService.getBugReports().then(setBugReports);
    }, []);

    useEffect(() => {
        if (activeTab === 'users') {
            loadUsers();
        }
    }, [activeTab]);

    const loadUsers = () => {
        ApiService.getAdminUsers().then(setUsers);
    }

    const handleBanClick = (user: User) => {
        setSelectedUser(user);
        setBanModalOpen(true);
    };

    const handleBanSubmit = async (userId: string, duration: number | null, reason: string) => {
        await ApiService.adminBanUser(userId, duration, reason);
        loadUsers();
    };

    const handleUnban = async (userId: string) => {
        if (confirm("Are you sure you want to unban this user?")) {
            await ApiService.adminUnbanUser(userId);
            loadUsers();
        }
    };

    const handleResetPassword = async (userId: string) => {
        if (confirm("Reset password? It will be set to 'password123' and all sessions explicitly invalidated.")) {
            const res = await ApiService.adminResetPassword(userId);
            if (res && res.success) {
                alert(`Password reset to: ${res.newPassword}`);
            } else {
                alert("Failed to reset password");
            }
        }
    };

    const handleUpdateBugStatus = async (id: number, status: string) => {
        await ApiService.updateBugStatus(id, status);
        const updated = await ApiService.getBugReports();
        setBugReports(updated);
    };

    const handleResync = async () => {
        if (syncing) return;
        setSyncing(true);
        try {
            const res = await ApiService.resyncLibrary();
            if (res && res.success) {
                alert(`Sync complete!\nAdded: ${res.added} \nUpdated: ${res.updated} \nTotal: ${res.total} `);
                // Refresh metrics
                ApiService.getAdminMetrics().then(setMetrics);
            } else {
                alert("Sync failed. Check console.");
            }
        } catch (e) {
            alert("Sync failed.");
        } finally {
            setSyncing(false);
        }
    };

    if (!metrics && activeTab === 'overview') return <div className="p-10 text-center text-zinc-500">Loading metrics...</div>;

    return (
        <div className="p-6 md:p-10 max-w-6xl mx-auto">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <LayoutDashboard className="text-red-500" />
                    Admin Dashboard
                </h1>
                <button
                    onClick={handleResync}
                    disabled={syncing}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition ${syncing ? 'bg-zinc-700 text-zinc-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white'}`}
                >
                    <FolderPlus size={16} />
                    {syncing ? 'Syncing...' : 'Resync Library'}
                </button>
            </div>

            <div className="mb-8">
                <div className="flex border-b border-white/10 gap-2">
                    <div className="flex -mb-px gap-1">
                        <button
                            onClick={() => setActiveTab('overview')}
                            className={`px-4 py-2 rounded-t-lg text-sm font-medium transition ${activeTab === 'overview' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'}`}
                        >
                            Overview
                        </button>
                        <button
                            onClick={() => setActiveTab('users')}
                            className={`px-4 py-2 rounded-t-lg text-sm font-medium transition ${activeTab === 'users' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'}`}
                        >
                            Users
                        </button>
                        <button
                            onClick={() => setActiveTab('library')}
                            className={`px-4 py-2 rounded-t-lg text-sm font-medium transition ${activeTab === 'library' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'} `}
                        >
                            Library Sync
                        </button>
                        <button
                            onClick={() => setActiveTab('bugs')}
                            className={`px-4 py-2 rounded-t-lg text-sm font-medium transition ${activeTab === 'bugs' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'}`}
                        >
                            Bug Reports
                        </button>
                    </div>
                </div>
            </div>

            {activeTab === 'overview' && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <div className="bg-[#18181b] border border-white/5 p-6 rounded-2xl">
                            <h3 className="text-zinc-400 text-sm font-medium mb-2">Total Videos</h3>
                            <p className="text-3xl font-bold text-white">{metrics.totalVideos || 0}</p>
                        </div>
                        <div className="bg-[#18181b] border border-white/5 p-6 rounded-2xl">
                            <h3 className="text-zinc-400 text-sm font-medium mb-2">Total Views</h3>
                            <p className="text-3xl font-bold text-red-500">{(metrics.totalViews || 0).toLocaleString()}</p>
                        </div>
                        <div className="bg-[#18181b] border border-white/5 p-6 rounded-2xl">
                            <h3 className="text-zinc-400 text-sm font-medium mb-2">Playlists Created</h3>
                            <p className="text-3xl font-bold text-white">{metrics.totalPlaylists || 0}</p>
                        </div>
                    </div>

                    <div className="bg-[#18181b] border border-white/5 rounded-2xl overflow-hidden mb-8">
                        <div className="px-6 py-4 border-b border-white/5">
                            <h2 className="text-lg font-bold text-white">Top Videos</h2>
                        </div>
                        <div className="p-0">
                            <table className="w-full text-left">
                                <thead className="bg-white/5 text-zinc-400 text-xs uppercase font-medium">
                                    <tr>
                                        <th className="px-6 py-3">Title</th>
                                        <th className="px-6 py-3">Channel</th>
                                        <th className="px-6 py-3 text-right">Views</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-sm">
                                    {metrics.topVideos?.map((v: any) => (
                                        <tr key={v.id} className="hover:bg-white/5 transition">
                                            <td className="px-6 py-4 font-medium text-white">{v.title}</td>
                                            <td className="px-6 py-4 text-zinc-400">{v.channel}</td>
                                            <td className="px-6 py-4 text-right text-zinc-300">{v.views}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="bg-[#18181b] border border-white/5 rounded-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-white/5">
                            <h2 className="text-lg font-bold text-white">Live Activity (Mock)</h2>
                        </div>
                        <div className="p-0">
                            <table className="w-full text-left">
                                <thead className="bg-white/5 text-zinc-400 text-xs uppercase font-medium">
                                    <tr>
                                        <th className="px-6 py-3">User</th>
                                        <th className="px-6 py-3">Status</th>
                                        <th className="px-6 py-3">Watching</th>
                                        <th className="px-6 py-3">Last Active</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-sm">
                                    {(metrics.activeUsers || []).map((user: any, idx: number) => (
                                        <tr key={idx} className="hover:bg-white/5 transition">
                                            <td className="px-6 py-4 font-medium text-white flex items-center gap-3">
                                                <img src={user.avatarUrl} className="w-8 h-8 rounded-full" alt="avatar" />
                                                {user.username}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${user.isOnline ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'} border`}>
                                                    {user.isOnline ? 'Online' : 'Offline'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-zinc-300">
                                                {user.currentVideoId ? 'Watching' : 'Browsing'}
                                            </td>
                                            <td className="px-6 py-4 text-zinc-500">
                                                {user.isOnline ? 'Now' : formatTimestamp(user.lastSeenAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {activeTab === 'users' && (
                <div className="bg-[#18181b] border border-white/5 rounded-2xl overflow-hidden mb-8">
                    <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center">
                        <h2 className="text-lg font-bold text-white">User Management</h2>
                        <button onClick={loadUsers} className="text-xs bg-white/5 hover:bg-white/10 px-2 py-1 rounded text-zinc-300">Refresh</button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-white/5 text-zinc-400 text-xs uppercase font-medium">
                                <tr>
                                    <th className="px-6 py-3">User</th>
                                    <th className="px-6 py-3">Role</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 text-sm">
                                {users.map(u => {
                                    const isBanned = u.bannedUntil && u.bannedUntil > Date.now();
                                    return (
                                        <tr key={u.id} className="hover:bg-white/5 transition">
                                            <td className="px-6 py-4 font-medium text-white flex items-center gap-3">
                                                <img src={u.avatarUrl || `https://ui-avatars.com/api/?name=${u.username}&background=random`} className="w-8 h-8 rounded-full" alt="" />
                                                <div>
                                                    <div>{u.username}</div>
                                                    <div className="text-xs text-zinc-500">ID: {u.id}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-zinc-400">{u.role}</td>
                                            <td className="px-6 py-4">
                                                {isBanned ? (
                                                    <span className="text-red-500 font-bold text-xs border border-red-500/30 bg-red-500/10 px-2 py-0.5 rounded">
                                                        BANNED
                                                    </span>
                                                ) : (
                                                    <span className="text-green-500 font-bold text-xs border border-green-500/30 bg-green-500/10 px-2 py-0.5 rounded">
                                                        ACTIVE
                                                    </span>
                                                )}
                                                {isBanned && (
                                                    <div className="text-[10px] text-zinc-500 mt-1">Until: {new Date(u.bannedUntil!).toLocaleDateString()}</div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right space-x-2">
                                                {u.role !== 'admin' && (
                                                    <>
                                                        <button
                                                            onClick={() => handleResetPassword(u.id)}
                                                            className="text-xs bg-zinc-800 hover:bg-zinc-700 text-white px-2 py-1 rounded"
                                                        >
                                                            Reset Pwd
                                                        </button>
                                                        {isBanned ? (
                                                            <button
                                                                onClick={() => handleUnban(u.id)}
                                                                className="text-xs bg-green-900/50 hover:bg-green-800 text-green-200 px-2 py-1 rounded border border-green-500/30"
                                                            >
                                                                Unban
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => handleBanClick(u)}
                                                                className="text-xs bg-red-900/50 hover:bg-red-800 text-red-200 px-2 py-1 rounded border border-red-500/30"
                                                            >
                                                                Ban
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {/* Ban Modal needs to be rendered somewhere or handled globally. Since BanUserModal is sibling to App via portal or at end, wait, we need it rendered somewhere. I'll render it inside AdminPanel for simplicity as it was defined there earlier but failed. Wait, I'm defining BanUserModal OUTSIDE AdminPanel now. So I need to put the JSX inside AdminPanel. */}
                    <BanUserModal
                        isOpen={banModalOpen}
                        onClose={() => setBanModalOpen(false)}
                        user={selectedUser}
                        onBan={handleBanSubmit}
                    />
                </div>
            )}

            {activeTab === 'library' && (
                <div className="space-y-4">
                    <h3 className="text-lg font-bold text-white mb-4">Library Sync</h3>
                    <p className="text-zinc-400">
                        This section would typically show details about your video library,
                        such as storage usage, number of files, and options to manage sources.
                        For this demo, we only have a manual resync option.
                    </p>
                    <button
                        onClick={handleResync}
                        disabled={syncing}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition ${syncing ? 'bg-zinc-700 text-zinc-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white'}`}
                    >
                        <FolderPlus size={16} />
                        {syncing ? 'Syncing...' : 'Resync Library Now'}
                    </button>
                </div>
            )}

            {activeTab === 'bugs' && (
                <div className="space-y-4">
                    <h3 className="text-lg font-bold text-white mb-4">Bug Reports</h3>
                    {bugReports.length === 0 ? (
                        <p className="text-zinc-500 italic">No bug reports found.</p>
                    ) : (
                        <div className="space-y-3">
                            {bugReports.map((bug) => (
                                <div key={bug.id} className="bg-black/40 border border-white/5 rounded-xl p-4">
                                    <div className="flex justify-between items-start mb-2">
                                        <div>
                                            <h4 className="text-white font-bold text-sm">{bug.title || 'No Title'}</h4>
                                            <p className="text-xs text-zinc-500">
                                                Reported by <span className="text-zinc-300">{bug.username || 'Unknown'}</span> on {new Date(bug.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <select
                                            value={bug.status}
                                            onChange={(e) => handleUpdateBugStatus(bug.id, e.target.value)}
                                            className={`text - xs font - bold px - 2 py - 1 rounded border border - white / 10 bg - black / 50 focus: outline - none ${bug.status === 'resolved' ? 'text-green-500' :
                                                bug.status === 'in_progress' ? 'text-yellow-500' : 'text-red-500'
                                                } `}
                                        >
                                            <option value="open">Open</option>
                                            <option value="in_progress">In Progress</option>
                                            <option value="resolved">Resolved</option>
                                        </select>
                                    </div>
                                    <p className="text-zinc-300 text-sm bg-black/20 p-3 rounded-lg mb-2 whitespace-pre-wrap">
                                        {bug.description}
                                    </p>
                                    <div className="text-[10px] text-zinc-600 font-mono truncate">
                                        Client: {bug.clientInfo}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};



// 9. Playlist Creation Modal
const CreatePlaylistModal = ({ isOpen, onClose, onCreate }: { isOpen: boolean, onClose: () => void, onCreate: (name: string) => void }) => {
    const [name, setName] = useState('');

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            onCreate(name);
            setName('');
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[#18181b] w-full max-w-sm rounded-xl p-6 border border-white/10 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white">Create New Playlist</h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white">✕</button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="text"
                        placeholder="Playlist Name (e.g., Coding Music)"
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500 transition"
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                    <div className="flex gap-3 justify-end">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white transition">Cancel</button>
                        <button type="submit" className="px-4 py-2 text-sm font-bold bg-white text-black rounded-lg hover:bg-zinc-200 transition">Create</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// 10. Add To Playlist Modal
const AddToPlaylistModal = ({
    isOpen,
    onClose,
    playlists,
    videoId,
    onToggle,
    onCreateNew
}: {
    isOpen: boolean,
    onClose: () => void,
    playlists: Playlist[],
    videoId: string | null,
    onToggle: (playlistId: string, videoId: string) => void,
    onCreateNew: (name: string) => void
}) => {
    const [isCreating, setIsCreating] = useState(false);
    const [newName, setNewName] = useState('');

    if (!isOpen || !videoId) return null;

    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (newName.trim()) {
            onCreateNew(newName);
            setNewName('');
            setIsCreating(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#18181b] w-full max-w-sm rounded-xl border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
                <div className="flex justify-between items-center p-4 border-b border-white/5 bg-white/5">
                    <h3 className="text-lg font-bold text-white">Save to playlist</h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white transition"><X size={20} /></button>
                </div>

                <div className="overflow-y-auto p-2 custom-scrollbar">
                    {playlists.length === 0 && !isCreating && (
                        <div className="text-center py-4 text-zinc-500 text-sm">No playlists yet.</div>
                    )}
                    {playlists.map(pl => {
                        const isAdded = pl.videoIds.includes(videoId);
                        return (
                            <label key={pl.id} className="flex items-center gap-3 p-3 hover:bg-white/5 rounded-lg cursor-pointer transition select-none">
                                <div className={`w - 5 h - 5 rounded border flex items - center justify - center transition ${isAdded ? 'bg-red-600 border-red-600' : 'border-zinc-600'} `}>
                                    {isAdded && <Check size={14} className="text-white" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={isAdded}
                                    onChange={() => onToggle(pl.id, videoId)}
                                />
                                <span className="text-zinc-200 text-sm font-medium truncate">{pl.name}</span>
                            </label>
                        );
                    })}
                </div>

                <div className="p-3 border-t border-white/5 bg-white/5">
                    {!isCreating ? (
                        <button
                            onClick={() => setIsCreating(true)}
                            className="w-full flex items-center justify-center gap-2 py-2 text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg transition text-sm font-medium"
                        >
                            <Plus size={16} />
                            Create new playlist
                        </button>
                    ) : (
                        <form onSubmit={handleCreateSubmit} className="flex gap-2">
                            <input
                                type="text"
                                placeholder="Name..."
                                className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                                autoFocus
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                            />
                            <button
                                type="submit"
                                className="px-3 py-2 bg-white text-black text-xs font-bold rounded-lg hover:bg-zinc-200"
                                disabled={!newName.trim()}
                            >
                                Create
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsCreating(false)}
                                className="p-2 text-zinc-400 hover:text-white"
                            >
                                <X size={16} />
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

// 12. Stats Modal
const StatsModal = ({ isOpen, onClose, userId }: { isOpen: boolean, onClose: () => void, userId: string }) => {
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen) {
            setLoading(true);
            ApiService.getMyStats().then(data => {
                setStats(data);
                setLoading(false);
            });
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const formatDuration = (seconds: number) => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        return `${h}h ${m}m`;
    };

    const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const maxVal = stats?.user?.activityByWeekday?.reduce((acc: number, curr: any) => Math.max(acc, curr.totalWatchTimeSeconds), 0) || 1;

    return (
        <div className="fixed inset-0 bg-black/80 z-[80] flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[#18181b] w-full max-w-2xl rounded-xl p-8 border border-white/10 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-2xl font-bold text-white flex items-center gap-3">
                        <BarChart2 className="text-red-500" />
                        My Stats
                    </h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white"><X size={24} /></button>
                </div>

                {loading ? (
                    <div className="py-20 text-center text-zinc-500">Loading stats...</div>
                ) : stats ? (
                    <div className="space-y-8">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-white/5 p-6 rounded-xl border border-white/10">
                                <div className="text-zinc-400 text-sm mb-1">Total Watch Time</div>
                                <div className="text-3xl font-bold text-white mb-2">{formatDuration(stats.user.totalWatchTimeSeconds)}</div>
                                {stats.compareWithOtherUser && (
                                    <div className="text-xs text-zinc-500">
                                        {stats.user.totalWatchTimeSeconds > stats.compareWithOtherUser.totalWatchTimeSeconds
                                            ? `You watched more than ${stats.compareWithOtherUser.username}`
                                            : `${stats.compareWithOtherUser.username} watched more than you`}
                                    </div>
                                )}
                            </div>
                            <div className="bg-white/5 p-6 rounded-xl border border-white/10">
                                <div className="text-zinc-400 text-sm mb-1">Videos Viewed</div>
                                <div className="text-3xl font-bold text-white mb-2">{stats.user.totalVideosViewed}</div>
                                {stats.compareWithOtherUser && (
                                    <div className="text-xs text-zinc-500">
                                        vs {stats.compareWithOtherUser.totalVideosViewed} by {stats.compareWithOtherUser.username}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Activity Chart */}
                        <div>
                            <h4 className="text-white font-medium mb-4">Weekly Activity</h4>
                            <div className="bg-white/5 p-6 rounded-xl border border-white/10 h-48 flex items-end justify-between gap-2">
                                {stats.user.activityByWeekday.map((day: any) => {
                                    const height = (day.totalWatchTimeSeconds / maxVal) * 100;
                                    return (
                                        <div key={day.weekday} className="flex-1 flex flex-col items-center gap-2 group">
                                            <div
                                                className="w-full bg-red-500/20 group-hover:bg-red-500/40 rounded-t-sm transition-all relative"
                                                style={{ height: `${Math.max(height, 5)}%` }}
                                            >
                                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black px-2 py-1 rounded text-xs text-white opacity-0 group-hover:opacity-100 transition whitespace-nowrap border border-white/10 pointer-events-none">
                                                    {formatDuration(day.totalWatchTimeSeconds)}
                                                </div>
                                            </div>
                                            <div className="text-xs text-zinc-500">{DAYS[day.weekday]}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-center text-red-400">Failed to load stats</div>
                )}
            </div>
        </div>
    );
};

// 11. Change Avatar Modal
const ChangeAvatarModal = ({ isOpen, onClose, userId, onUpdate }: { isOpen: boolean, onClose: () => void, userId: string, onUpdate: (url: string) => void }) => {
    const [customUrl, setCustomUrl] = useState('');
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const PRESETS = [
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Zoe',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Jack',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Milo',
        'https://api.dicebear.com/7.x/avataaars/svg?seed=Bella'
    ];

    if (!isOpen) return null;

    const handleUpdate = (url: string) => {
        onUpdate(url);
        onClose();
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const url = await ApiService.uploadAvatar(file);
        setUploading(false);

        if (url) {
            handleUpdate(url);
        } else {
            alert('Failed to upload avatar');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[80] flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[#18181b] w-full max-w-md rounded-xl p-6 border border-white/10 shadow-2xl">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white">Choose Avatar</h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white"><X size={20} /></button>
                </div>

                <div className="mb-6">
                    <p className="text-sm text-zinc-400 mb-2">Upload Custom Image</p>
                    <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileUpload}
                    />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="w-full py-3 bg-white/5 border border-white/10 rounded-xl flex items-center justify-center gap-2 hover:bg-white/10 transition text-zinc-200 font-medium"
                    >
                        {uploading ? (
                            <span>Uploading...</span>
                        ) : (
                            <>
                                <Upload size={18} />
                                <span>Upload from Device</span>
                            </>
                        )}
                    </button>
                </div>

                <div className="grid grid-cols-3 gap-4 mb-6">
                    {PRESETS.map((url, i) => (
                        <button
                            key={i}
                            onClick={() => handleUpdate(url)}
                            className="aspect-square rounded-full border-2 border-transparent hover:border-red-500 overflow-hidden bg-white/5 transition"
                        >
                            <img src={url} alt={`Avatar ${i} `} className="w-full h-full" />
                        </button>
                    ))}
                </div>

                <div className="border-t border-white/10 pt-4">
                    <p className="text-sm text-zinc-400 mb-2">Or paste a custom URL:</p>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-red-500"
                            placeholder="https://..."
                            value={customUrl}
                            onChange={(e) => setCustomUrl(e.target.value)}
                        />
                        <button
                            onClick={() => handleUpdate(customUrl)}
                            disabled={!customUrl}
                            className="bg-white text-black px-4 py-2 rounded-lg text-sm font-bold hover:bg-zinc-200 disabled:opacity-50"
                        >
                            Save
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// 11.5 Report Bug Modal
const ReportBugModal = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!description.trim()) return;

        setLoading(true);
        setError('');
        try {
            const clientInfo = `Page: ${window.location.pathname}, UserAgent: ${navigator.userAgent} `;
            await ApiService.reportBug(title, description, clientInfo);
            setSuccess(true);
            setTimeout(() => {
                setSuccess(false);
                setTitle('');
                setDescription('');
                onClose();
            }, 2000);
        } catch (err: any) {
            setError(err.message || 'Failed to submit report');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[#18181b] w-full max-w-md rounded-xl p-6 border border-white/10 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Bug size={20} className="text-red-500" />
                        Report a Bug
                    </h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white"><X size={20} /></button>
                </div>

                {success ? (
                    <div className="text-center py-8">
                        <div className="w-12 h-12 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Check size={24} />
                        </div>
                        <h4 className="text-white font-bold mb-2">Report Sent!</h4>
                        <p className="text-zinc-400 text-sm">Thank you for helping us improve StreamFlow.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && <div className="bg-red-500/10 text-red-500 p-3 rounded-lg text-sm">{error}</div>}
                        <div>
                            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Title (Optional)</label>
                            <input
                                type="text"
                                className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                                placeholder="Brief summary..."
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Description <span className="text-red-500">*</span></label>
                            <textarea
                                className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500 h-32 resize-none"
                                placeholder="What happened? Steps to reproduce..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                required
                            />
                        </div>
                        <div className="flex gap-3 justify-end pt-2">
                            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white transition">Cancel</button>
                            <button
                                type="submit"
                                disabled={loading || !description.trim()}
                                className="px-4 py-2 text-sm font-bold bg-white text-black rounded-lg hover:bg-zinc-200 transition disabled:opacity-50 flex items-center gap-2"
                            >
                                {loading ? 'Sending...' : 'Send Report'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};




// AvatarMenu moved to TopNavigation


// 14. Main App Shell
const App = () => {
    const [user, setUser] = useState<User | null>(null);
    // Banned State
    const [isBanned, setIsBanned] = useState(false);
    const [banDetails, setBanDetails] = useState<{ reason?: string, bannedUntil?: number } | null>(null);

    // Heartbeat for Ban Check
    useEffect(() => {
        if (!user) return;

        const checkStatus = async () => {
            try {
                await ApiService.getMyStats();
            } catch (error: any) {
                // Check if error indicates ban
                if (error?.code === 'BANNED' || error?.status === 403) {
                    // Verify proper details
                    try {
                        await ApiService.getMe();
                    } catch (meErr: any) {
                        if (meErr.code === 'BANNED') {
                            setIsBanned(true);
                            setBanDetails({ reason: meErr.reason, bannedUntil: meErr.bannedUntil });
                            // Force logout locally but keep banned state
                            localStorage.removeItem('token');
                            setUser(null);
                        }
                    }
                }
            }
        };
        const interval = setInterval(checkStatus, 15000);
        return () => clearInterval(interval);
    }, [user]);

    const [pageView, setPageView] = useState<PageView>('home');
    const [currentVideo, setCurrentVideo] = useState<Video | null>(null);

    // Playlist Navigation State
    const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
    const [playContext, setPlayContext] = useState<PlayContext>({ type: 'global' });

    // Sidebar State
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [isShareModalOpen, setShareModalOpen] = useState(false);

    // Lock body scroll when mobile menu is open
    useEffect(() => {
        if (mobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileMenuOpen]);

    // Search State
    const [searchQuery, setSearchQuery] = useState('');

    // Data State
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [videos, setVideos] = useState<Video[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    // Messaging State
    const [unreadCount, setUnreadCount] = useState(0);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Initialize Audio
    useEffect(() => {
        audioRef.current = new Audio('/sounds/new-message.mp3');
    }, []);

    // Poll for unread messages
    useEffect(() => {
        if (!user) return;

        const pollUnread = async () => {
            const count = await ApiService.getUnreadMessageCount();
            setUnreadCount(prev => {
                if (count > prev) {
                    // New message!
                    try {
                        audioRef.current?.play().catch(e => console.log("Audio play failed", e));
                        // Show toast (simple alert for now, or custom toast if we had one)
                        // Since we don't have a toast component, we'll rely on the sound and badge.
                        // Or we can use browser notification if permission granted.
                        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                            new Notification('New Message', { body: 'You have unread messages on StreamFlow' });
                        }
                    } catch (e) {
                        console.error("Notification error", e);
                    }
                }
                return count;
            });
        };

        pollUnread(); // Initial fetch
        const interval = setInterval(pollUnread, 5000);

        // Request notification permission
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }

        return () => clearInterval(interval);
    }, [user]);

    // UI Modals State
    const [isCreatePlaylistModalOpen, setCreatePlaylistModalOpen] = useState(false);
    const [playlistModalVideoId, setPlaylistModalVideoId] = useState<string | null>(null);

    // Profile & Stats UI State
    const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
    const [isChangeAvatarOpen, setChangeAvatarOpen] = useState(false);
    const [isStatsOpen, setStatsOpen] = useState(false);
    const [isReportBugOpen, setReportBugOpen] = useState(false);
    const [shareMediaItem, setShareMediaItem] = useState<{ id: string, title: string, thumbnailUrl: string, mediaType: 'video' | 'image' } | null>(null);

    // Initial Data Fetch & Session Check
    useEffect(() => {
        const init = async () => {
            setLoading(true);

            // 1. Check/Load Session
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const me = await ApiService.getMe(token);
                    if (me) {
                        setUser(me);
                        // Send initial heartbeat
                        ApiService.sendUserHeartbeat(me.id);
                        // Load playlists
                        const userPlaylists = await ApiService.getPlaylists(me.id);
                        setPlaylists(userPlaylists);
                    } else {
                        localStorage.removeItem('token');
                    }
                } catch (e: any) {
                    if (e.code === 'BANNED') {
                        setIsBanned(true);
                        setBanDetails({ reason: e.reason, bannedUntil: e.bannedUntil });
                        localStorage.removeItem('token'); // Prevent auto-reconnect loop
                    } else {
                        console.error("Auth check failed", e);
                        localStorage.removeItem('token');
                    }
                }
            }

            // 2. Load Public Data
            const fetchedVideos = await ApiService.getVideos();
            setVideos(fetchedVideos);

            const fetchedCategories = await ApiService.getCategories();
            setCategories(fetchedCategories);

            setLoading(false);
        };
        init();
    }, []);

    // Fetch videos when category changes
    useEffect(() => {
        const fetchFilteredVideos = async () => {
            const fetchedVideos = await ApiService.getVideos(selectedCategory || undefined);
            setVideos(fetchedVideos);
        };
        fetchFilteredVideos();
    }, [selectedCategory]);

    const [loading, setLoading] = useState(true);

    // Initial Load & Auth Check


    // Heartbeat for User Online Status (every 60s)
    useEffect(() => {
        if (!user) return;

        const interval = setInterval(() => {
            ApiService.sendUserHeartbeat(user.id);
        }, 60000);

        return () => clearInterval(interval);
    }, [user]);

    // Heartbeat for Video Activity (every 15s)
    useEffect(() => {
        if (!user || !currentVideo) return;

        const INTERVAL = 15;
        const intervalId = setInterval(() => {
            ApiService.sendVideoHeartbeat(currentVideo.id, INTERVAL);
        }, INTERVAL * 1000);

        return () => clearInterval(intervalId);
    }, [user, currentVideo?.id]);

    // Derived Data
    const filteredVideos = (videos || []).filter(v => {
        if (!v) return false;
        const title = (v.title || '').toString().toLowerCase();
        const channel = (v.channel || '').toString().toLowerCase();
        const query = searchQuery.toLowerCase();
        return title.includes(query) || channel.includes(query);
    });

    // --- Helpers ---

    const getQueue = useCallback((): Video[] => {
        if (playContext.type === 'playlist') {
            const pl = playlists.find(p => p.id === playContext.playlistId);
            if (!pl) return videos; // Fallback to all if playlist missing
            return pl.videoIds.map(id => videos.find(v => v.id === id)).filter(Boolean) as Video[];
        }
        return videos; // Global context returns all
    }, [playContext, playlists, videos]);

    // --- Handlers ---

    const handleLogin = async (credentials: any) => {
        try {
            const data = await ApiService.login(credentials);
            localStorage.setItem('token', data.token);
            setUser(data.user);
            // Load playlists for this user
            const userPlaylists = await ApiService.getPlaylists(data.user.id);
            setPlaylists(userPlaylists);
        } catch (e: any) {
            if (e.code === 'BANNED' && e.bannedUntil) {
                const reason = e.reason ? `Reason: ${e.reason}` : 'No reason specified';
                const until = new Date(e.bannedUntil).toLocaleString();
                alert(`You are banned until ${until}\n${reason}`);
            } else {
                alert(e.message || "Login failed");
            }
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        setUser(null);
        setPageView('home');
        setPlayContext({ type: 'global' });
        setSelectedCategory(null);
        setAvatarMenuOpen(false);
        setPlaylists([]);
    };

    const handleUpdateAvatar = async (url: string) => {
        if (user) {
            const success = await ApiService.updateAvatar(user.id, url);
            if (success) {
                setUser({ ...user, avatarUrl: url });
            }
        }
    };

    // Play from Home (Global Context)
    const handlePlayFromHome = (video: Video) => {
        setCurrentVideo(video);
        setPlayContext({ type: 'global' });
        setPageView('watch');
    };

    // Play from Playlist (Playlist Context)
    const handlePlayFromPlaylist = (video: Video, playlistId: string) => {
        setCurrentVideo(video);
        setPlayContext({ type: 'playlist', playlistId });
        setPageView('watch');
    };

    // Handle Play from Watch Page "Up Next" (Keeps context!)
    const handlePlayInWatchContext = (video: Video) => {
        setCurrentVideo(video);
    };

    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
    };

    const handleNext = useCallback(() => {
        if (!currentVideo) return;
        const queue = getQueue();
        if (queue.length === 0) return;

        const currentIndex = queue.findIndex(v => v.id === currentVideo.id);

        if (currentIndex === -1) {
            setCurrentVideo(queue[0]);
            return;
        }

        const nextIndex = (currentIndex + 1) % queue.length;
        setCurrentVideo(queue[nextIndex]);
    }, [currentVideo, getQueue]);

    const handlePrev = useCallback(() => {
        if (!currentVideo) return;
        const queue = getQueue();
        if (queue.length === 0) return;

        const currentIndex = queue.findIndex(v => v.id === currentVideo.id);
        if (currentIndex === -1) {
            setCurrentVideo(queue[0]);
            return;
        }

        const prevIndex = (currentIndex - 1 + queue.length) % queue.length;
        setCurrentVideo(queue[prevIndex]);
    }, [currentVideo, getQueue]);

    const handleCreatePlaylist = async (name: string) => {
        if (!user) return;
        const newPlaylist = await ApiService.createPlaylist(user.id, name);
        if (newPlaylist) {
            setPlaylists([...playlists, newPlaylist]);
        }
    };

    const handleSelectPlaylist = (id: string) => {
        setSelectedPlaylistId(id);
        setSelectedCategory(null); // Clear category filter to ensure all playlist items are shown
        setPageView('playlist');
    };

    const handleAddToPlaylist = async (playlistId: string, videoId: string) => {
        const playlist = playlists.find(p => p.id === playlistId);
        if (!playlist) return;

        const isAdded = playlist.videoIds.includes(videoId);

        if (isAdded) {
            const success = await ApiService.removeFromPlaylist(playlistId, videoId);
            if (success) {
                setPlaylists(prev => prev.map(p =>
                    p.id === playlistId
                        ? { ...p, videoIds: p.videoIds.filter(id => id !== videoId) }
                        : p
                ));
            }
        } else {
            const success = await ApiService.addToPlaylist(playlistId, videoId);
            if (success) {
                setPlaylists(prev => prev.map(p =>
                    p.id === playlistId
                        ? { ...p, videoIds: [...p.videoIds, videoId] }
                        : p
                ));
            }
        }
    };

    const handleRemoveFromPlaylist = async (playlistId: string, videoId: string) => {
        const success = await ApiService.removeFromPlaylist(playlistId, videoId);
        if (success) {
            setPlaylists(prev => prev.map(p => {
                if (p.id === playlistId) {
                    return { ...p, videoIds: p.videoIds.filter(id => id !== videoId) };
                }
                return p;
            }));
        }
    };

    // --- Render Logic ---

    if (!user) {
        return <LoginPage onLogin={handleLogin} />;
    }

    const myPlaylists = playlists.filter(p => p.userId === user?.id);

    const renderContent = () => {
        if (loading) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-[#09090b]">
                    <div className="text-white text-xl">Loading StreamFlow...</div>
                </div>
            );
        }

        if (!user) {
            return <LoginPage onLogin={handleLogin} />;
        }

        switch (pageView) {
            case 'watch':
                return currentVideo ? (
                    <WatchPageContent
                        currentVideo={currentVideo}
                        videoQueue={getQueue()}
                        playContext={playContext}
                        onVideoSelect={handlePlayInWatchContext}
                        onNext={handleNext}
                        onPrev={handlePrev}
                        playlists={playlists}
                        user={user}
                        onOpenAddToPlaylist={(vidId) => setPlaylistModalVideoId(vidId)}
                        onShare={() => setShareModalOpen(true)}
                    />
                ) : (
                    <HomePage
                        onVideoSelect={handlePlayFromHome}
                        onQuickAdd={(vidId) => setPlaylistModalVideoId(vidId)}
                        selectedCategory={selectedCategory}
                        searchQuery={searchQuery}
                    />
                );
            case 'playlist':
                const playlist = playlists.find(p => p.id === selectedPlaylistId);
                return playlist ? (
                    <PlaylistPage
                        playlist={playlist}
                        allVideos={videos}
                        onPlayVideo={(v) => handlePlayFromPlaylist(v, playlist.id)}
                        onRemoveFromPlaylist={(vidId) => handleRemoveFromPlaylist(playlist.id, vidId)}
                        onQuickAdd={(vidId) => setPlaylistModalVideoId(vidId)}
                    />
                ) : (
                    <div className="p-10 text-white">Playlist not found</div>
                );
            case 'admin':
                return <AdminPanel />;
            case 'history':
                return (
                    <HistoryPage
                        onVideoSelect={handlePlayFromHome}
                        onQuickAdd={(vidId) => setPlaylistModalVideoId(vidId)}
                    />
                );
            case 'messages':
                return (
                    <div className="h-[calc(100vh-64px)] md:h-screen pt-4 md:pt-0 pb-4 md:pb-0 px-2 md:px-0 w-full">
                        <MessagesPage
                            currentUser={user}
                            onPlayVideo={(videoId) => {
                                const v = videos.find(x => x.id === videoId);
                                if (v) handlePlayFromHome(v);
                            }}
                        />
                    </div>
                );
            case 'shorts':
                return (
                    <div className="w-full bg-black">
                        <ShortsPage
                            onBack={() => setPageView('home')}
                            onOpenAddToPlaylist={(id) => setPlaylistModalVideoId(id)}
                            onShareMedia={(item) => {
                                setShareMediaItem(item);
                                setShareModalOpen(true);
                            }}
                        />
                    </div>
                );
            case 'home':
            default:
                return (
                    <HomePage
                        onVideoSelect={handlePlayFromHome}
                        onQuickAdd={(vidId) => setPlaylistModalVideoId(vidId)}
                        selectedCategory={selectedCategory}
                        searchQuery={searchQuery}
                    />
                );
        }
    };

    // -------------------------------------------------------------------------
    // RENDER: Banned Screen
    // -------------------------------------------------------------------------
    if (isBanned && banDetails) {
        return (
            <div className="fixed inset-0 bg-black z-[200] flex flex-col items-center justify-center p-6 text-center">
                <div className="w-20 h-20 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mb-6">
                    <LogOut size={40} />
                </div>
                <h1 className="text-3xl font-bold text-white mb-2">Account Banned</h1>
                <p className="text-zinc-400 max-w-md mb-6">
                    Your account has been suspended due to community guideline violations.
                </p>
                <div className="bg-[#18181b] border border-white/10 rounded-xl p-6 w-full max-w-sm mb-8 text-left">
                    <div className="space-y-4">
                        <div>
                            <div className="text-xs font-bold text-zinc-500 uppercase mb-1">Reason</div>
                            <div className="text-white font-medium">{banDetails.reason || 'No reason specified'}</div>
                        </div>
                        <div>
                            <div className="text-xs font-bold text-zinc-500 uppercase mb-1">Expires</div>
                            <div className="text-white font-medium text-red-400">
                                {new Date(banDetails.bannedUntil!).toLocaleString()}
                            </div>
                        </div>
                    </div>
                </div>
                <button
                    onClick={() => { setIsBanned(false); setPageView('home'); }}
                    className="bg-white text-black px-6 py-3 rounded-full font-bold hover:bg-zinc-200 transition"
                >
                    Return to Guest Home
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#09090b] text-[#e4e4e7] overflow-x-hidden w-full">
            <TopNavigation
                activePage={pageView}
                onNavigate={setPageView}
                user={user}
                playlists={playlists}
                categories={categories}
                searchQuery={searchQuery}
                onSearch={(q) => setSearchQuery(q)}
                onCreatePlaylist={() => setCreatePlaylistModalOpen(true)}
                onSelectPlaylist={handleSelectPlaylist}
                onSelectCategory={(cat) => { setSelectedCategory(cat); setPageView('home'); setSelectedPlaylistId(null); }}
                onReportBug={() => setReportBugOpen(true)}
                onChangeAvatar={() => setChangeAvatarOpen(true)}
                onViewStats={() => setStatsOpen(true)}
                onLogout={handleLogout}
            />

            <main className="pt-16 pb-20 md:pb-0 min-h-screen w-full max-w-full mx-auto bg-[#121212]">
                <div key={pageView} className="animate-fade-in-scale w-full max-w-full">
                    {renderContent()}
                </div>
            </main>

            <CreatePlaylistModal
                isOpen={isCreatePlaylistModalOpen}
                onClose={() => setCreatePlaylistModalOpen(false)}
                onCreate={handleCreatePlaylist}
            />

            <AddToPlaylistModal
                isOpen={!!playlistModalVideoId}
                onClose={() => setPlaylistModalVideoId(null)}
                playlists={myPlaylists}
                videoId={playlistModalVideoId}
                onToggle={handleAddToPlaylist}
                onCreateNew={handleCreatePlaylist}
            />

            <ChangeAvatarModal
                isOpen={isChangeAvatarOpen}
                onClose={() => setChangeAvatarOpen(false)}
                userId={user.id}
                onUpdate={handleUpdateAvatar}
            />

            <StatsModal
                isOpen={isStatsOpen}
                onClose={() => setStatsOpen(false)}
                userId={user.id}
            />
            <ReportBugModal
                isOpen={isReportBugOpen}
                onClose={() => setReportBugOpen(false)}
            />

            <ShareMediaModal
                isOpen={isShareModalOpen}
                onClose={() => {
                    setShareModalOpen(false);
                    setShareMediaItem(null);
                }}
                media={shareMediaItem || {
                    id: currentVideo?.id || '',
                    title: currentVideo?.title || '',
                    thumbnailUrl: currentVideo?.thumbnailUrl || '',
                    mediaType: 'video'
                }}
            />
        </div>
    );
};



// 11.6 Ban User Modal
const BanUserModal = ({ isOpen, onClose, user, onBan }: { isOpen: boolean, onClose: () => void, user: User | null, onBan: (userId: string, duration: number | null, reason: string) => void }) => {
    const [durationStr, setDurationStr] = useState('60'); // Minutes
    const [isPermanent, setIsPermanent] = useState(false);
    const [reason, setReason] = useState('');

    if (!isOpen || !user) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const duration = isPermanent ? null : parseInt(durationStr);
        onBan(user.id, duration, reason);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[#18181b] w-full max-w-md rounded-xl p-6 border border-white/10 shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white text-red-500">Ban User: {user.username}</h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white"><X size={20} /></button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Reason</label>
                        <input
                            type="text"
                            className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                            placeholder="Violation of terms..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <label className="flex items-center gap-2 text-sm text-zinc-300 mb-2">
                            <input type="checkbox" checked={isPermanent} onChange={(e) => setIsPermanent(e.target.checked)} />
                            Permanent Ban
                        </label>
                        {!isPermanent && (
                            <div>
                                <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Duration (Minutes)</label>
                                <input
                                    type="number"
                                    className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                                    value={durationStr}
                                    onChange={(e) => setDurationStr(e.target.value)}
                                    min="1"
                                />
                            </div>
                        )}
                    </div>
                    <div className="flex gap-3 justify-end pt-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-zinc-400 hover:text-white transition">Cancel</button>
                        <button
                            type="submit"
                            className="px-4 py-2 text-sm font-bold bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                        >
                            Ban User
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default App;
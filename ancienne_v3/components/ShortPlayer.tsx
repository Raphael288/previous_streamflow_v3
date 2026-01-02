import React, { useEffect, useRef, useState } from 'react';
import { Short } from '../types';
import { Heart, MessageCircle, ListPlus, Music2, Share2, Volume2, VolumeX, Play } from 'lucide-react';

interface ShortPlayerProps {
    short: Short;
    isActive: boolean;
    isMuted: boolean;
    onToggleMute: () => void;
    onToggleLike: (id: string) => void;
    onOpenComments: (id: string) => void;
    onAddToPlaylist: (id: string) => void;
    onShare: (id: string) => void;
}

export const ShortPlayer: React.FC<ShortPlayerProps> = ({
    short,
    isActive,
    isMuted,
    onToggleMute,
    onToggleLike,
    onOpenComments,
    onAddToPlaylist,
    onShare
}) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [likeAnim, setLikeAnim] = useState(false);

    // Force sound activation helper
    const activateSound = (video: HTMLVideoElement) => {
        video.muted = false;
        video.volume = 1.0;
    };

    // Robust playback logic
    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        // Cleanup previous listeners to avoid duplicates
        const cleanupListeners = () => {
            window.removeEventListener('touchstart', handleInteraction, true);
            window.removeEventListener('click', handleInteraction, true);
        };

        const handleInteraction = async () => {
            if (!video || !isActive) return;
            console.log('[ShortPlayer] Interaction detected, retrying unmuted play');
            activateSound(video);
            try {
                await video.play();
                setIsPlaying(true);
                cleanupListeners(); // Success, remove listeners
            } catch (e) {
                console.error('[ShortPlayer] Retry failed:', e);
            }
        };

        if (isActive) {
            if (short.mediaType === 'image') {
                setIsPlaying(true);
                return;
            }

            // Reset state for new active video
            video.currentTime = 0;
            // ALWAYS try to start unmuted if global state says so (or forced false for this fix)
            // User requested: "sound must ALWAYS be ON by default" -> explicit false
            // But we respect the 'isMuted' prop which comes from ShortsPage (which we will set to false default)
            video.muted = isMuted;

            // Critical: If we want "sound always ON" on swipe, actually the prop 'isMuted' should effectively be ignored 
            // OR the parent should ensure it's false. 
            // The user requirement says: "When a new short becomes active... video must always have muted = false".
            // So we override the prop behavior for the initial play attempt if the intention is "Always On".
            // However, the prop 'isMuted' reflects global state. We should sync them.
            // Let's rely on the prop being correct (fixed in ShortsPage), but ENFORCE it here.

            if (!isMuted) {
                activateSound(video);
            }

            const attemptPlay = async () => {
                try {
                    await video.play();
                    setIsPlaying(true);
                    // Success! No need for interaction listeners.
                } catch (e) {
                    console.log('[ShortPlayer] Autoplay blocked, waiting for interaction...', e);
                    // DO NOT MUTE. Wait for interaction.
                    // Add capture listeners to catch the very next interaction anywhere
                    window.addEventListener('touchstart', handleInteraction, true);
                    window.addEventListener('click', handleInteraction, true);
                }
            };

            // Small delay to ensure swipe settled/DOM ready
            const timer = setTimeout(attemptPlay, 50);

            return () => {
                clearTimeout(timer);
                cleanupListeners();
                video.pause();
                setIsPlaying(false);
            };
        } else {
            // Inactive
            video.pause();
            video.currentTime = 0;
            setIsPlaying(false);
            cleanupListeners();
        }
    }, [isActive, short.mediaType, short.id]); // Re-run on active change or video change

    // Sync mute state changes while playing (e.g. user toggles button)
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.muted = isMuted;
            if (!isMuted) videoRef.current.volume = 1.0;
        }
    }, [isMuted]);

    // Keep video muted state in sync with prop
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.muted = isMuted;
        }
    }, [isMuted]);

    const handleMuteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        onToggleMute();
    };

    const togglePlay = () => {
        if (!videoRef.current) return;
        if (isPlaying) {
            videoRef.current.pause();
        } else {
            videoRef.current.play();
        }
        setIsPlaying(!isPlaying);
    };

    const handleLike = (e: React.MouseEvent) => {
        e.stopPropagation();
        onToggleLike(short.id);
        setLikeAnim(true);
        setTimeout(() => setLikeAnim(false), 500);
    };

    return (
        <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden select-none group">
            {/* Background Layer (Blurred) */}
            <div className="absolute inset-0 z-0 overflow-hidden">
                {short.mediaType === 'image' ? (
                    <img
                        src={short.thumbnailUrl}
                        alt=""
                        className="w-full h-full object-cover blur-xl opacity-40 scale-110"
                    />
                ) : (
                    <video
                        src={short.videoUrl}
                        className="w-full h-full object-cover blur-xl opacity-40 scale-110"
                        loop
                        muted
                        playsInline
                        ref={(el) => {
                            // Keep background synced with main video roughly, or just let it loop. 
                            // Simpler to just let it autoplay if active, but ideally it syncs.
                            // For now, let's just make sure it plays when active.
                            if (el && isActive) el.play().catch(() => { });
                            if (el && !isActive) el.pause();
                        }}
                    />
                )}
            </div>

            {/* Foreground Layer (Main) */}
            <div className="relative z-10 w-full h-full flex items-center justify-center">
                {short.mediaType === 'image' ? (
                    <img
                        src={short.thumbnailUrl}
                        alt={short.title}
                        className="w-full h-full object-contain"
                    />
                ) : (
                    <video
                        ref={videoRef}
                        src={short.videoUrl}
                        className="w-full h-full object-contain"
                        loop
                        muted={isMuted} // Controlled by state
                        playsInline
                        onClick={togglePlay}
                    />
                )}
            </div>

            {/* Play/Pause Indicator (optional, fades out) */}
            {!isPlaying && isActive && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20">
                    <Play className="text-white/50 w-20 h-20 fill-white/50" />
                </div>
            )}

            {/* Top Mute Control */}
            {short.mediaType !== 'image' && (
                <button
                    onClick={handleMuteClick}
                    className="absolute top-4 right-4 z-20 p-2 bg-black/20 backdrop-blur-md rounded-full text-white/80 hover:bg-black/40"
                >
                    {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
                </button>
            )}

            {/* Right Action Bar */}
            <div className="absolute bottom-20 right-2 sm:right-4 z-20 flex flex-col items-center gap-6">

                {/* Like */}
                <div className="flex flex-col items-center gap-1">
                    <button
                        onClick={handleLike}
                        className={`p-3 rounded-full bg-black/20 backdrop-blur-md transition-all active:scale-90 ${short.isLiked ? 'text-red-500' : 'text-white hover:bg-black/40'}`}
                    >
                        <Heart size={28} className={short.isLiked ? 'fill-current' : ''} />
                    </button>
                    <span className="text-xs font-semibold text-white drop-shadow-md">{short.likeCount}</span>
                </div>

                {/* Comments */}
                <div className="flex flex-col items-center gap-1">
                    <button
                        onClick={(e) => { e.stopPropagation(); onOpenComments(short.id); }}
                        className="p-3 rounded-full bg-black/20 backdrop-blur-md text-white hover:bg-black/40 transition-all active:scale-90"
                    >
                        <MessageCircle size={28} />
                    </button>
                    <span className="text-xs font-semibold text-white drop-shadow-md">Comments</span>
                </div>

                {/* Playlist / Save */}
                <div className="flex flex-col items-center gap-1">
                    <button
                        onClick={(e) => { e.stopPropagation(); onAddToPlaylist(short.id); }}
                        className="p-3 rounded-full bg-black/20 backdrop-blur-md text-white hover:bg-black/40 transition-all active:scale-90"
                    >
                        <ListPlus size={28} />
                    </button>
                    <span className="text-xs font-semibold text-white drop-shadow-md">Save</span>
                </div>

                {/* Share */}
                <div className="flex flex-col items-center gap-1">
                    <button
                        onClick={(e) => { e.stopPropagation(); onShare(short.id); }}
                        className="p-3 rounded-full bg-black/20 backdrop-blur-md text-white hover:bg-black/40 transition-all active:scale-90"
                    >
                        <Share2 size={28} />
                    </button>
                    <span className="text-xs font-semibold text-white drop-shadow-md">Share</span>
                </div>
            </div>

            {/* Bottom Info Layer */}
            <div className="absolute bottom-0 left-0 right-0 p-4 pt-20 bg-gradient-to-t from-black/90 via-black/40 to-transparent z-10 pointer-events-none">
                <div className="max-w-[80%] pointer-events-auto">
                    <h3 className="text-white font-bold text-lg mb-1 drop-shadow-md line-clamp-2">{short.title}</h3>
                    <div className="flex items-center gap-2 mb-2">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold">
                            {(short.channel || 'U').substring(0, 1)}
                        </div>
                        <span className="text-white font-medium text-sm drop-shadow-md hover:underline cursor-pointer">{short.channel || 'Unknown Channel'}</span>
                    </div>
                </div>
            </div>

            {/* Center Heart Animation */}
            {likeAnim && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none animate-in zoom-in duration-300 fade-out-0">
                    <Heart size={120} className="text-red-500 fill-current opacity-60 rotate-[-15deg] drop-shadow-2xl" />
                </div>
            )}
        </div>
    );
};

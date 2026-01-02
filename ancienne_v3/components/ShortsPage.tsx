import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ApiService } from '../services/api';
import { Short, ShortComment } from '../types';
import { ShortPlayer } from './ShortPlayer';
import { ShortCommentsModal } from './ShortCommentsModal';
import { ArrowLeft } from 'lucide-react';

interface ShortsPageProps {
    onBack: () => void;
    onOpenAddToPlaylist: (videoId: string) => void;
    onShare: (videoId: string) => void; // We might need to fetch the video details to share, or just pass ID.
    // The ShareMediaModal in App.tsx typically takes a full object. 
    // We'll pass an object if we can, or just ID and let App handle it. 
    // Checking App.tsx, WatchPageContent calls onShare() which opens modal with 'currentVideo'.
    // Here we have 'currentShort'. We can pass it back up.
    onShareMedia: (media: any) => void;
}

export const ShortsPage: React.FC<ShortsPageProps> = ({ onBack, onOpenAddToPlaylist, onShareMedia }) => {
    const [shorts, setShorts] = useState<Short[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [nextCursor, setNextCursor] = useState<number | null>(0);
    const [fetchingMore, setFetchingMore] = useState(false);

    // Global Mute State (lifted from ShortPlayer for persistence across swipes)
    const [globalMuted, setGlobalMuted] = useState<boolean>(() => {
        const saved = localStorage.getItem('shortsMuted');
        // Default to false (Sound ON) per user request
        return saved ? JSON.parse(saved) : false;
    });

    const handleToggleMute = useCallback(() => {
        setGlobalMuted(prev => {
            const newState = !prev;
            localStorage.setItem('shortsMuted', JSON.stringify(newState));
            return newState;
        });
    }, []);

    // Comments Modal State
    const [commentsOpen, setCommentsOpen] = useState(false);
    const [activeShortIdForComments, setActiveShortIdForComments] = useState<string | null>(null);

    // Scroll/Swipe State
    const containerRef = useRef<HTMLDivElement>(null);
    const touchStartY = useRef<number>(0);
    const isScrolling = useRef(false);
    const lastScrollTime = useRef(0);

    useEffect(() => {
        loadInitialShorts();
    }, []);

    const loadInitialShorts = async () => {
        setIsLoading(true);
        const data = await ApiService.getShorts(20, 0); // Limit 20
        if (Array.isArray(data)) {
            // Fallback if API hasn't updated or cached
            setShorts(data);
            setNextCursor(null);
        } else {
            setShorts(data.items);
            setNextCursor(data.nextCursor);
        }
        setIsLoading(false);
    };

    const loadMoreShorts = async () => {
        if (fetchingMore || nextCursor === null) return;
        setFetchingMore(true);
        const data = await ApiService.getShorts(20, nextCursor);
        if (!Array.isArray(data)) {
            setShorts(prev => [...prev, ...data.items]);
            setNextCursor(data.nextCursor);
            // If no next cursor, maybe restart? Random restart isn't supported by backend cursor logic well yet, 
            // but backend returns null if limit reached or just loops? 
            // Our backend implementation: nextCursor = rows.length === limit ? cursor + limit : null
            // If null, we stop.
        }
        setFetchingMore(false);
    };

    const handleNext = () => {
        if (currentIndex < shorts.length - 1) {
            setCurrentIndex(prev => prev + 1);

            // Prefetch when close to end (e.g. 5 items left)
            if (shorts.length - currentIndex <= 5) {
                loadMoreShorts();
            }
        }
    };

    const handlePrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex(prev => prev - 1);
        }
    };

    // Wheel Support (Desktop)
    const handleWheel = useCallback((e: WheelEvent) => {
        e.preventDefault();
        const now = Date.now();
        if (now - lastScrollTime.current < 500) return; // Debounce

        // Threshold
        if (Math.abs(e.deltaY) < 30) return;

        if (e.deltaY > 0) {
            handleNext();
        } else {
            handlePrev();
        }
        lastScrollTime.current = now;
    }, [currentIndex, shorts.length]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        container.addEventListener('wheel', handleWheel, { passive: false });
        return () => container.removeEventListener('wheel', handleWheel);
    }, [handleWheel]);

    // Touch Support (Mobile)
    const handleTouchStart = (e: React.TouchEvent) => {
        touchStartY.current = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        const touchEndY = e.changedTouches[0].clientY;
        const deltaY = touchStartY.current - touchEndY;

        if (Math.abs(deltaY) > 50) { // Threshold
            if (deltaY > 0) {
                handleNext();
            } else {
                handlePrev();
            }
        }
    };

    // Actions
    const handleToggleLike = async (id: string) => {
        // Optimistic update
        setShorts(prev => prev.map(s => {
            if (s.id === id) {
                const wasLiked = !!s.isLiked;
                return {
                    ...s,
                    isLiked: !wasLiked,
                    likeCount: wasLiked ? s.likeCount - 1 : s.likeCount + 1
                };
            }
            return s;
        }));

        // API Call
        await ApiService.toggleShortLike(id);
    };

    const handleOpenComments = (id: string) => {
        setActiveShortIdForComments(id);
        setCommentsOpen(true);
    };

    const handleShare = (short: Short) => {
        onShareMedia({
            id: short.id,
            title: short.title,
            thumbnailUrl: short.thumbnailUrl,
            mediaType: 'video' // shorts are videos
        });
    };

    if (isLoading) {
        return <div className="flex items-center justify-center h-full text-white">Loading Shorts...</div>;
    }

    if (shorts.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-zinc-400 gap-4">
                <p>No shorts available.</p>
                <button onClick={onBack} className="text-white bg-zinc-800 px-4 py-2 rounded-lg">Go Back</button>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="w-full relative overflow-hidden bg-black"
            style={{ height: '100dvh' }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            {/* Back Button (Absolute) */}
            <button
                onClick={onBack}
                className="absolute top-4 left-4 z-50 p-2 bg-black/20 backdrop-blur-md rounded-full text-white hover:bg-black/40 transition-colors"
            >
                <ArrowLeft size={24} />
            </button>

            {/* Vertical Slider Container */}
            <div
                className="w-full h-full transition-transform duration-300 ease-out will-change-transform"
                style={{ transform: `translateY(-${currentIndex * 100}%)` }}
            >
                {shorts.map((short, index) => {
                    // Render optimization: only render current, prev, next
                    const shouldRender = Math.abs(currentIndex - index) <= 1;

                    return (
                        <div key={short.id} className="w-full h-full relative">
                            {shouldRender && (
                                <ShortPlayer
                                    short={short}
                                    isActive={index === currentIndex && !commentsOpen}
                                    isMuted={globalMuted}
                                    onToggleMute={handleToggleMute}
                                    onToggleLike={handleToggleLike}
                                    onOpenComments={handleOpenComments}
                                    onAddToPlaylist={onOpenAddToPlaylist}
                                    onShare={() => handleShare(short)}
                                />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Comments Modal */}
            <ShortCommentsModal
                isOpen={commentsOpen}
                onClose={() => setCommentsOpen(false)}
                mediaId={activeShortIdForComments || ''}
            />
        </div>
    );
};

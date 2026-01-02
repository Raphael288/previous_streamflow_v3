import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Maximize, Repeat, Plus, Settings, Loader } from 'lucide-react';
import { Video } from '../types';

interface MediaViewerProps {
    video: Video; // We keep the name 'video' for the prop to minimize refactoring, but it's really a MediaItem
    onNext: () => void;
    onPrevious: () => void;
    onAddToPlaylist: () => void;
    isLooping: boolean;
    toggleLoop: () => void;
    autoPlay?: boolean;
}

const MediaViewer: React.FC<MediaViewerProps> = ({
    video,
    onNext,
    onPrevious,
    onAddToPlaylist,
    isLooping,
    toggleLoop,
    autoPlay = true
}) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [showControls, setShowControls] = useState(true);
    const [isLoaded, setIsLoaded] = useState(false);

    // Use a ref for the timeout to persist across renders
    const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const isVideo = video.mediaType === 'video';

    useEffect(() => {
        // Reset state when media changes
        setCurrentTime(0);
        setIsPlaying(autoPlay);
        setIsLoaded(false);

        if (isVideo) {
            const vid = videoRef.current;
            if (!vid) return;

            // Force load if needed
            vid.load();

            if (autoPlay) {
                const playPromise = vid.play();
                if (playPromise !== undefined) {
                    playPromise.catch(error => {
                        console.log("Autoplay prevented:", error);
                        setIsPlaying(false);
                    });
                }
            } else {
                vid.pause();
            }
        }
    }, [video.id, autoPlay, isVideo]);

    const formatTime = (time: number) => {
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    const handlePlayPause = () => {
        if (!isVideo) return; // No play/pause for images

        if (videoRef.current) {
            if (videoRef.current.paused) {
                videoRef.current.play();
                setIsPlaying(true);
            } else {
                videoRef.current.pause();
                setIsPlaying(false);
            }
        }
    };

    const handleTimeUpdate = () => {
        if (videoRef.current) {
            setCurrentTime(videoRef.current.currentTime);
        }
    };

    const handleLoadedMetadata = () => {
        if (videoRef.current) {
            setDuration(videoRef.current.duration);
        }
    };

    // Also use onLoadedData for faster feedback on mobile
    const handleLoadedData = () => {
        setIsLoaded(true);
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!isVideo) return;
        const time = parseFloat(e.target.value);
        if (videoRef.current) {
            videoRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const toggleMute = () => {
        if (!isVideo) return;
        if (videoRef.current) {
            videoRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!isVideo) return;
        const newVol = parseFloat(e.target.value);
        setVolume(newVol);
        if (videoRef.current) {
            videoRef.current.volume = newVol;
            setIsMuted(newVol === 0);
        }
    };

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current?.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    };

    const handleMouseMove = () => {
        setShowControls(true);
        if (controlsTimeoutRef.current) {
            clearTimeout(controlsTimeoutRef.current);
        }
        controlsTimeoutRef.current = setTimeout(() => {
            // Hide controls after delay, but only if playing (for video) or always hide for image?
            // Actually for image we might want controls to stay or fade out similarly.
            // Let's keep same behavior: fade out if "playing" (which implies user is watching).
            // But for images isPlaying is false (or irrelevant).
            // Let's just fade out after 2.5s regardless of media type, unless paused video.
            if (isVideo && !isPlaying) return; // Keep controls if paused video
            setShowControls(false);
        }, 2500);
    };

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Prevent shortcuts if user is typing in an input
            if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;

            switch (e.code) {
                case 'Space':
                case 'KeyK':
                    if (isVideo) {
                        e.preventDefault();
                        handlePlayPause();
                    }
                    break;
                case 'ArrowRight':
                    if (isVideo && videoRef.current) videoRef.current.currentTime += 5;
                    else onNext(); // For images, arrow right goes to next
                    break;
                case 'ArrowLeft':
                    if (isVideo && videoRef.current) videoRef.current.currentTime -= 5;
                    else onPrevious(); // For images, arrow left goes to previous
                    break;
                case 'KeyF':
                    toggleFullScreen();
                    break;
                case 'KeyM':
                    if (isVideo) toggleMute();
                    break;
                case 'KeyN':
                    onNext();
                    break;
                case 'KeyP':
                    onPrevious();
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPlaying, isMuted, onNext, onPrevious, isVideo]);

    return (
        <div
            ref={containerRef}
            className={`group relative w-full bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 flex items-center justify-center ${isVideo ? 'aspect-video' : 'h-full max-h-[calc(100vh-200px)]'} select-none`}
            onContextMenu={(e) => e.preventDefault()}
        >
            {/* Immediate Thumbnail Overlay for Mobile Optimization */}
            {isVideo && !isLoaded && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-900">
                    <img
                        src={video.thumbnailUrl}
                        className="absolute inset-0 w-full h-full object-cover opacity-40 blur-xl scale-110"
                        alt=""
                    />
                    <img
                        src={video.thumbnailUrl}
                        className="relative w-full h-full object-contain z-10 p-4"
                        alt={video.title}
                    />
                    <div className="absolute z-20 bg-black/50 p-3 rounded-full backdrop-blur-md animate-in fade-in zoom-in duration-300">
                        <Loader className="w-8 h-8 text-white animate-spin" />
                    </div>
                </div>
            )}

            {isVideo ? (
                <video
                    key={video.id}
                    ref={videoRef}
                    src={video.videoUrl}
                    poster={video.thumbnailUrl}
                    className={`w-full h-full object-contain transition-opacity duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    onLoadedData={handleLoadedData}
                    onEnded={onNext}
                    loop={isLooping}
                    onClick={handlePlayPause}
                    playsInline
                    preload="metadata"
                />
            ) : (
                <div className="flex items-center justify-center w-full h-full p-4">
                    <img
                        key={video.id}
                        src={video.videoUrl}
                        alt={video.title}
                        className="max-w-full max-h-full object-contain select-none"
                        onClick={onNext}
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                    />
                </div>
            )}

            {/* Controls Overlay */}
            <div
                className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pb-4 pt-10 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}
            >
                {/* Progress Bar (Video Only) */}
                {isVideo && (
                    <div className="relative w-full h-1.5 bg-white/20 rounded-full mb-4 cursor-pointer group/seeker">
                        <div
                            className="absolute h-full bg-red-600 rounded-full"
                            style={{ width: `${(currentTime / duration) * 100}%` }}
                        >
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-red-600 rounded-full scale-0 group-hover/seeker:scale-100 transition-transform"></div>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max={duration || 0}
                            value={currentTime}
                            onChange={handleSeek}
                            className="absolute top-0 left-0 w-full h-full opacity-0 cursor-pointer"
                        />
                    </div>
                )}

                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <button onClick={onPrevious} className="text-white/70 hover:text-white transition" title="Previous (P)">
                            <SkipBack size={20} />
                        </button>

                        {isVideo && (
                            <>
                                <button onClick={handlePlayPause} className="text-white hover:text-red-500 transition">
                                    {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
                                </button>
                            </>
                        )}

                        <button onClick={onNext} className="text-white/70 hover:text-white transition" title="Next (N)">
                            <SkipForward size={20} />
                        </button>

                        {isVideo && (
                            <div className="flex items-center space-x-2 group/vol">
                                <button onClick={toggleMute} className="text-white/70 hover:text-white transition">
                                    {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                                </button>
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.05"
                                    value={isMuted ? 0 : volume}
                                    onChange={handleVolumeChange}
                                    className="w-0 overflow-hidden group-hover/vol:w-20 transition-all duration-300 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
                                />
                            </div>
                        )}

                        {isVideo && (
                            <div className="text-xs text-white/70 font-medium">
                                {formatTime(currentTime)} / {formatTime(duration)}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center space-x-4">
                        {isVideo && (
                            <button
                                onClick={toggleLoop}
                                className={`transition ${isLooping ? 'text-red-500' : 'text-white/70 hover:text-white'}`}
                                title="Loop Video"
                            >
                                <Repeat size={20} />
                            </button>
                        )}

                        <button
                            onClick={onAddToPlaylist}
                            className="text-white/70 hover:text-white transition flex items-center gap-1 text-sm bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full"
                        >
                            <Plus size={16} />
                            <span>Save</span>
                        </button>

                        <button className="text-white/70 hover:text-white transition">
                            <Settings size={20} />
                        </button>

                        <button onClick={toggleFullScreen} className="text-white/70 hover:text-white transition">
                            <Maximize size={20} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MediaViewer;

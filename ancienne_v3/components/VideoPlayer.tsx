import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Maximize, Repeat, Plus, Settings } from 'lucide-react';
import { Video } from '../types';

interface VideoPlayerProps {
  video: Video;
  onNext: () => void;
  onPrevious: () => void;
  onAddToPlaylist: () => void;
  isLooping: boolean;
  toggleLoop: () => void;
  autoPlay?: boolean;
}

const VideoPlayer: React.FC<VideoPlayerProps> = ({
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

  // Use a ref for the timeout to persist across renders
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    // Reset state when video changes
    setCurrentTime(0);
    setIsPlaying(autoPlay);

    // Force load if needed, though 'key' prop on video usually handles this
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
  }, [video.id, autoPlay]);

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const handlePlayPause = () => {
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

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      if (isPlaying) setShowControls(false);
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
          e.preventDefault();
          handlePlayPause();
          break;
        case 'ArrowRight':
          if (videoRef.current) videoRef.current.currentTime += 5;
          break;
        case 'ArrowLeft':
          if (videoRef.current) videoRef.current.currentTime -= 5;
          break;
        case 'KeyF':
          toggleFullScreen();
          break;
        case 'KeyM':
          toggleMute();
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
  }, [isPlaying, isMuted, onNext, onPrevious]);

  return (
    <div
      ref={containerRef}
      className="group relative w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      <video
        key={video.id} /* CRITICAL: Forces React to re-mount the video element when ID changes */
        ref={videoRef}
        src={video.videoUrl}
        poster={video.thumbnailUrl}
        className="w-full h-full object-contain"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={onNext}
        loop={isLooping}
        onClick={handlePlayPause}
        playsInline
      />

      {/* Controls Overlay */}
      <div
        className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 md:px-4 pb-3 md:pb-4 pt-10 transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0'}`}
      >
        {/* Mobile Big Play/Pause Center Overlay */}
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 md:hidden ${showControls ? 'opacity-100' : 'opacity-0'} transition-opacity`}>
          <button onClick={handlePlayPause} className="bg-black/40 backdrop-blur-sm p-4 rounded-full text-white/90 hover:scale-110 transition-transform">
            {isPlaying ? <Pause size={48} fill="currentColor" /> : <Play size={48} fill="currentColor" />}
          </button>
        </div>

        {/* Progress Bar */}
        <div className="relative w-full h-1.5 md:h-1.5 bg-white/20 rounded-full mb-3 md:mb-4 cursor-pointer group/seeker">
          <div
            className="absolute h-full bg-red-600 rounded-full"
            style={{ width: `${(currentTime / duration) * 100}%` }}
          >
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-4 md:w-3 md:h-3 bg-red-600 rounded-full scale-100 md:scale-0 group-hover/seeker:scale-100 transition-transform shadow-lg"></div>
          </div>
          <input
            type="range"
            min="0"
            max={duration || 0}
            value={currentTime}
            onChange={handleSeek}
            className="absolute top-0 left-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 md:gap-4">
            <button onClick={onPrevious} className="hidden md:block text-white/70 hover:text-white transition" title="Previous (P)">
              <SkipBack size={20} />
            </button>
            <button onClick={handlePlayPause} className="hidden md:block text-white hover:text-red-500 transition">
              {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
            </button>
            <button onClick={onNext} className="hidden md:block text-white/70 hover:text-white transition" title="Next (N)">
              <SkipForward size={20} />
            </button>

            {/* Mobile Time Display */}
            <div className="text-xs text-white/90 font-medium md:hidden">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>

            {/* Desktop Volume */}
            <div className="hidden md:flex items-center space-x-2 group/vol">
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

            <div className="hidden md:block text-xs text-white/70 font-medium">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            <button
              onClick={toggleLoop}
              className={`hidden md:block transition ${isLooping ? 'text-red-500' : 'text-white/70 hover:text-white'}`}
              title="Loop Video"
            >
              <Repeat size={20} />
            </button>

            <button
              onClick={onAddToPlaylist}
              className="text-white/90 md:text-white/70 hover:text-white transition flex items-center gap-1 text-xs md:text-sm bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full"
            >
              <Plus size={16} />
              <span className="hidden md:inline">Save</span>
            </button>

            <button className="hidden md:block text-white/70 hover:text-white transition">
              <Settings size={20} />
            </button>

            <button onClick={toggleFullScreen} className="text-white/90 md:text-white/70 hover:text-white transition">
              <Maximize size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
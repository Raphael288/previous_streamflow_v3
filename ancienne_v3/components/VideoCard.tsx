import React from 'react';
import { MediaItem } from '../types';
import { Plus, Play } from 'lucide-react';
import { formatDuration } from '../utils/format';

interface VideoCardProps {
    video: MediaItem;
    onSelect: () => void;
    onQuickAdd: () => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({ video, onSelect, onQuickAdd }) => {
    if (!video) return null;

    return (
        <div onClick={onSelect} className="group cursor-pointer flex flex-col gap-3 select-none" onContextMenu={(e) => e.preventDefault()}>
            <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-800">
                <img
                    src={video.thumbnailUrl || '/placeholder.jpg'}
                    alt={video.title || 'Untitled'}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover-scale transition duration-300 select-none pointer-events-none"
                    onContextMenu={(e) => e.preventDefault()}
                    draggable={false}
                />
                {video.mediaType === 'video' && (
                    <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded font-medium">
                        {formatDuration(video.duration || 0)}
                    </div>
                )}
                {video.mediaType === 'image' && (
                    <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded font-medium">
                        PHOTO
                    </div>
                )}
                {/* Quick Add Button - Desktop: Hover, Mobile: Always visible (or handled via tap) */}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd();
                    }}
                    className="absolute top-2 right-2 bg-black/70 hover:bg-red-600 text-white p-1.5 rounded-lg backdrop-blur-sm opacity-100 md:opacity-0 group-hover-opacity transition-all duration-200 transform hover:scale-110 shadow-lg"
                    title="Save to playlist"
                >
                    <Plus size={18} strokeWidth={2.5} />
                </button>
            </div>
            <div className="flex gap-3">
                <div className="w-9 h-9 rounded-full bg-zinc-700 flex-shrink-0 flex items-center justify-center text-xs font-bold text-zinc-200">
                    {(video.channel || 'U')[0]}
                </div>
                <div>
                    <h3 className="text-white font-semibold text-sm leading-tight line-clamp-2 mb-1 group-hover-red-title active-red-title transition-colors">
                        {video.title || 'Untitled'}
                    </h3>
                    <p className="text-zinc-400 text-xs hover:text-white transition-colors">{video.channel || 'Unknown'}</p>
                    <div className="flex items-center text-zinc-400 text-xs mt-0.5">
                        <span>{(video.views || 0).toLocaleString()} views</span>
                        <span className="mx-1">•</span>
                        <span>{video.uploadedAt || 'Recently'}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};
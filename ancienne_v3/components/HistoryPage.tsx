import React, { useEffect, useState } from 'react';
import { ApiService } from '../services/api';
import { Video } from '../types';
import { VideoCard } from './VideoCard';
import { Clock, History } from 'lucide-react';
import { formatTimestamp } from '../utils/format';

interface HistoryItem extends Video {
    lastViewedAt: string;
}

interface HistoryPageProps {
    onVideoSelect: (video: Video) => void;
    onQuickAdd: (videoId: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onVideoSelect, onQuickAdd }) => {
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            setLoading(true);
            const data = await ApiService.getHistory(300);
            setHistory(data);
            setLoading(false);
        };
        fetchHistory();
    }, []);

    if (loading) {
        return <div className="p-10 text-center text-white">Loading history...</div>;
    }

    return (
        <div className="p-6">
            <div className="flex items-center gap-3 mb-6">
                <History className="text-red-500" size={32} />
                <h2 className="text-2xl font-bold text-white">Watch History</h2>
            </div>

            {history.length === 0 ? (
                <div className="text-center text-zinc-500 py-10">
                    <Clock size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No watch history yet.</p>
                    <p className="text-sm">Videos you watch will appear here.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {history.map(video => (
                        <div key={video.id + '_' + video.lastViewedAt} className="relative group">
                            <VideoCard
                                video={video}
                                onSelect={() => onVideoSelect(video)}
                                onQuickAdd={() => onQuickAdd(video.id)}
                            />
                            {/* Overlay for "Last Viewed" */}
                            <div className="absolute top-2 left-2 bg-black/80 px-2 py-1 rounded text-[10px] text-zinc-300 pointer-events-none z-10">
                                Viewed: {new Date(video.lastViewedAt).toLocaleDateString()}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

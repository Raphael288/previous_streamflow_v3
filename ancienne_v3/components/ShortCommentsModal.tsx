import React, { useState, useEffect, useRef } from 'react';
import { ApiService } from '../services/api';
import { ShortComment } from '../types';
import { X, Send, User as UserIcon } from 'lucide-react';

interface ShortCommentsModalProps {
    isOpen: boolean;
    onClose: () => void;
    mediaId: string;
}

export const ShortCommentsModal: React.FC<ShortCommentsModalProps> = ({ isOpen, onClose, mediaId }) => {
    const [comments, setComments] = useState<ShortComment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isPosting, setIsPosting] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen && mediaId) {
            loadComments();
        }
    }, [isOpen, mediaId]);

    const loadComments = async () => {
        setIsLoading(true);
        const data = await ApiService.getShortComments(mediaId);
        setComments(data);
        setIsLoading(false);
    };

    const handlePost = async () => {
        if (!newComment.trim()) return;
        setIsPosting(true);
        const comment = await ApiService.postShortComment(mediaId, newComment);
        if (comment) {
            setComments(prev => [comment, ...prev]);
            setNewComment('');
        }
        setIsPosting(false);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[70] flex justify-end sm:items-center sm:justify-center pointer-events-none">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-[2px] pointer-events-auto transition-opacity"
                onClick={onClose}
            />

            {/* Modal/Drawer Panel */}
            <div className={`
                pointer-events-auto bg-[#18181b] flex flex-col w-full h-[70vh] sm:h-[80vh] sm:max-w-md sm:rounded-2xl
                absolute bottom-0 sm:relative sm:bottom-auto border-t sm:border border-white/10
                animate-in slide-in-from-bottom duration-300
            `}>
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-white/10">
                    <h3 className="text-white font-semibold">Comments ({comments.length})</h3>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white p-2">
                        <X size={20} />
                    </button>
                </div>

                {/* List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {isLoading ? (
                        <div className="text-center text-zinc-500 py-8">Loading...</div>
                    ) : comments.length === 0 ? (
                        <div className="text-center text-zinc-500 py-8">No comments yet. Be the first!</div>
                    ) : (
                        comments.map(comment => (
                            <div key={comment.id} className="flex gap-3">
                                <div className="flex-shrink-0">
                                    {comment.avatarUrl ? (
                                        <img src={comment.avatarUrl} alt={comment.username} className="w-8 h-8 rounded-full object-cover" />
                                    ) : (
                                        <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center">
                                            <UserIcon size={14} className="text-zinc-400" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline">
                                        <span className="text-sm font-semibold text-zinc-300">{comment.username || 'Unknown'}</span>
                                        <span className="text-xs text-zinc-600">{new Date(comment.createdAt).toLocaleDateString()}</span>
                                    </div>
                                    <p className="text-sm text-white break-words mt-0.5">{comment.content}</p>
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 border-t border-white/10 flex gap-2 items-end bg-[#0f0f12]">
                    <textarea
                        value={newComment}
                        onChange={e => setNewComment(e.target.value)}
                        placeholder="Add a comment..."
                        className="flex-1 bg-zinc-900 border border-white/10 rounded-xl p-3 text-sm text-white resize-none h-12 focus:h-20 transition-all focus:outline-none focus:border-red-500/50"
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handlePost();
                            }
                        }}
                    />
                    <button
                        onClick={handlePost}
                        disabled={!newComment.trim() || isPosting}
                        className={`p-3 rounded-full mb-0.5 shrink-0 ${!newComment.trim() ? 'bg-zinc-800 text-zinc-500' : 'bg-red-600 text-white hover:bg-red-500'}`}
                    >
                        <Send size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

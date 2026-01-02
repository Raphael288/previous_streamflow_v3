import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api';
import { User } from '../types';
import { X, Search, Check, Send } from 'lucide-react';

interface ShareMediaModalProps {
    isOpen: boolean;
    onClose: () => void;
    media: {
        id: string;
        title: string;
        thumbnailUrl: string;
        mediaType: 'video' | 'image';
    };
}

export const ShareMediaModal = ({ isOpen, onClose, media }: ShareMediaModalProps) => {
    const [users, setUsers] = useState<User[]>([]);
    const [selectedUsers, setSelectedUsers] = useState<string[]>([]); // Supports multiple recipients in future, but API is single for now. I'll loop.
    const [searchTerm, setSearchTerm] = useState('');
    const [optionalText, setOptionalText] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [sentSuccess, setSentSuccess] = useState(false);

    useEffect(() => {
        if (isOpen) {
            loadUsers();
            setOptionalText('');
            setSelectedUsers([]);
            setSentSuccess(false);
            setIsSending(false);
        }
    }, [isOpen]);

    const loadUsers = async () => {
        const data = await ApiService.getUsers();
        setUsers(data);
    };

    const handleShare = async () => {
        if (selectedUsers.length === 0) return;
        setIsSending(true);

        // Send to each selected user
        for (const userId of selectedUsers) {
            await ApiService.shareMedia(userId, media.id, optionalText);
        }

        setIsSending(false);
        setSentSuccess(true);
        setTimeout(() => {
            onClose();
        }, 1500);
    };

    const toggleUser = (userId: string) => {
        if (selectedUsers.includes(userId)) {
            setSelectedUsers(prev => prev.filter(id => id !== userId));
        } else {
            setSelectedUsers(prev => [...prev, userId]);
        }
    };

    const filteredUsers = users.filter(u =>
        u.username.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-[#18181b] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-4 border-b border-white/10 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-white">Share Media</h2>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition text-zinc-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>

                {/* Media Preview */}
                <div className="p-4 bg-black/20 flex gap-3 items-center">
                    <img src={media.thumbnailUrl} alt={media.title} className="w-16 h-10 object-cover rounded-md" />
                    <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-white truncate">{media.title}</h3>
                        <p className="text-xs text-zinc-400 capitalize">{media.mediaType}</p>
                    </div>
                </div>

                {/* Search */}
                <div className="p-4 pb-2">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search people..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                        />
                    </div>
                </div>

                {/* User List */}
                <div className="flex-1 overflow-y-auto p-2 custom-scrollbar space-y-1">
                    {filteredUsers.length === 0 ? (
                        <div className="p-4 text-center text-zinc-500 text-sm">No users found.</div>
                    ) : (
                        filteredUsers.map(user => {
                            const isSelected = selectedUsers.includes(user.id);
                            return (
                                <div
                                    key={user.id}
                                    onClick={() => toggleUser(user.id)}
                                    className={`p-3 flex items-center gap-3 rounded-xl cursor-pointer transition ${isSelected ? 'bg-red-600/20 border border-red-600/50' : 'hover:bg-white/5 border border-transparent'}`}
                                >
                                    <div className="relative">
                                        <img src={user.avatarUrl} alt={user.username} className="w-10 h-10 rounded-full bg-zinc-800 object-cover" />
                                        {isSelected && (
                                            <div className="absolute -bottom-1 -right-1 bg-red-600 rounded-full p-0.5 border-2 border-[#18181b]">
                                                <Check size={10} className="text-white" />
                                            </div>
                                        )}
                                    </div>
                                    <span className={`text-sm font-medium ${isSelected ? 'text-white' : 'text-zinc-300'}`}>{user.username}</span>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer / Send */}
                <div className="p-4 border-t border-white/10 space-y-3 bg-[#18181b]">
                    <textarea
                        placeholder="Write a message (optional)..."
                        value={optionalText}
                        onChange={e => setOptionalText(e.target.value)}
                        className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-white/20 h-20 resize-none"
                    />
                    <button
                        onClick={handleShare}
                        disabled={selectedUsers.length === 0 || isSending || sentSuccess}
                        className={`w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition ${sentSuccess ? 'bg-green-600 text-white' :
                                selectedUsers.length > 0 ? 'bg-white text-black hover:bg-zinc-200' : 'bg-white/10 text-zinc-500 cursor-not-allowed'
                            }`}
                    >
                        {sentSuccess ? (
                            <>
                                <Check size={18} />
                                Sent!
                            </>
                        ) : (
                            <>
                                <Send size={18} />
                                {isSending ? 'Sending...' : `Send to ${selectedUsers.length} user${selectedUsers.length !== 1 ? 's' : ''}`}
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ShareMediaModal;

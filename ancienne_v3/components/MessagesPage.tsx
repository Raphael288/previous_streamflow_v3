import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ApiService, API_BASE_URL } from '../services/api';
import { User } from '../types';
import { Send, Image as ImageIcon, Search, MoreVertical, Phone, Video, ArrowLeft, Play, Palette } from 'lucide-react';
import { formatTimestamp } from '../utils/format';
import ChatThemeModal, { PRESETS } from './ChatThemeModal';

interface Message {
    id: number;
    senderId: string;
    recipientId: string;
    content: string | null;
    imageUrl: string | null;
    createdAt: string;
    readAt?: string | null;
    isRead: number;
    sharedMediaId?: string | null;
    sharedMediaType?: string | null;
    sharedMediaTitle?: string | null;
    sharedMediaThumbnail?: string | null;
}

interface ConversationUser extends User {
    lastMessage: Message | null;
    unreadCount: number;
    isOnline?: boolean;
}

interface MessagesPageProps {
    currentUser: User;
    onPlayVideo: (videoId: string) => void;
}

const sortMessages = (messages: Message[]) => {
    return [...messages].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
};

const MessagesPage = ({ currentUser, onPlayVideo }: MessagesPageProps) => {
    if (!currentUser) return null;

    const [conversations, setConversations] = useState<ConversationUser[]>([]);

    const [selectedUser, setSelectedUser] = useState<ConversationUser | null>(null);
    const [chatBackgroundId, setChatBackgroundId] = useState<string | null>(null);
    const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);

    const [messages, setMessages] = useState<Message[]>([]);

    const lastReadMessage = useMemo(() => {
        const sentByMeAndRead = messages.filter(m => m.senderId === currentUser.id && m.isRead === 1);
        return sentByMeAndRead.length ? sentByMeAndRead[sentByMeAndRead.length - 1] : null;
    }, [messages, currentUser.id]);

    const [inputText, setInputText] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Fetch conversations on mount and poll
    useEffect(() => {
        const fetchConvos = async () => {
            const data = await ApiService.getConversations();
            setConversations(data);
        };
        fetchConvos();
        const interval = setInterval(fetchConvos, 5000);
        return () => clearInterval(interval);
    }, []);

    // Fetch thread when user selected
    useEffect(() => {
        if (!selectedUser) return;

        const fetchThread = async () => {
            const data = await ApiService.getMessagesWith(selectedUser.id);
            setMessages(sortMessages(data));

            // Fetch chat theme
            const theme = await ApiService.getChatTheme(selectedUser.id);
            setChatBackgroundId(theme ? theme.backgroundId : null);

            // Mark as read locally to update UI immediately
            setConversations(prev => prev.map(c =>
                c.id === selectedUser.id ? { ...c, unreadCount: 0 } : c
            ));
            // Mark as read on backend
            ApiService.markMessagesRead(selectedUser.id);
        };

        const pollTyping = async () => {
            const typing = await ApiService.getTypingStatus(selectedUser.id);
            setIsOtherUserTyping(typing);
        };

        fetchThread();
        const interval = setInterval(fetchThread, 3000); // Poll thread faster
        const typingInterval = setInterval(pollTyping, 3000);

        return () => {
            clearInterval(interval);
            clearInterval(typingInterval);
        };
    }, [selectedUser]);

    // Smart Auto-scroll Logic
    const isAtBottomRef = useRef(true);
    const lastConversationIdRef = useRef<string | null>(null);

    const scrollToBottom = (smooth = true) => {
        messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    };

    // Handle scroll events to track if user is at bottom
    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        // Consider "at bottom" if within 50px of the bottom
        const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
        isAtBottomRef.current = isAtBottom;
    };

    // Scroll effect
    useEffect(() => {
        if (!selectedUser) return;

        // If conversation changed, force scroll to bottom
        if (selectedUser.id !== lastConversationIdRef.current) {
            scrollToBottom(false); // Instant scroll on load
            isAtBottomRef.current = true;
            lastConversationIdRef.current = selectedUser.id;
        } else {
            // Same conversation, new messages: scroll only if already at bottom
            if (isAtBottomRef.current) {
                scrollToBottom();
            }
        }
    }, [messages, selectedUser]);

    const handleSendMessage = async () => {
        if ((!inputText.trim()) || !selectedUser || isSending) return;

        setIsSending(true);
        // Removed optimistic update as per user request to enforce strict backend ordering
        setInputText('');

        // Stop typing status immediately when sent
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        ApiService.updateTypingStatus(false);
        typingTimeoutRef.current = null;

        // Force scroll to bottom when I send a message
        isAtBottomRef.current = true;

        const sentMsg = await ApiService.sendMessage(selectedUser.id, inputText);
        if (sentMsg) {
            setMessages(prev => sortMessages([...prev, sentMsg]));
            scrollToBottom();
        }
        setIsSending(false);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !selectedUser) return;

        setIsSending(true);
        // Force scroll to bottom on upload
        isAtBottomRef.current = true;

        const imageUrl = await ApiService.uploadMessageImage(file);
        if (imageUrl) {
            const sentMsg = await ApiService.sendMessage(selectedUser.id, undefined, imageUrl);
            if (sentMsg) {
                setMessages(prev => sortMessages([...prev, sentMsg]));
                scrollToBottom();
            }
        }
        setIsSending(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const chatBackgroundStyle = useMemo(() => {
        if (!chatBackgroundId) return { backgroundColor: '#09090b' };

        let themeId = chatBackgroundId;
        let customUrl = null;

        // Try to parse if it's a JSON string
        try {
            const parsed = JSON.parse(chatBackgroundId);
            if (parsed.customBackgroundUrl) {
                customUrl = parsed.customBackgroundUrl;
            } else if (parsed.id) {
                themeId = parsed.id;
            }
        } catch (e) {
            // It's a plain string ID
        }

        if (customUrl) {
            const fullUrl = customUrl.startsWith('http') ? customUrl : `${API_BASE_URL}${customUrl}`;
            return {
                backgroundImage: `url(${fullUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
            };
        }

        // Check if it's a preset
        const preset = PRESETS.find(p => p.id === themeId);
        if (preset) return preset.style;

        // Fallback or legacy handling
        return { backgroundColor: '#09090b' };
    }, [chatBackgroundId]);

    return (
        <div className="flex h-full bg-black/20 rounded-xl overflow-hidden border border-white/5">
            {/* Sidebar List */}
            <div className={`${selectedUser ? 'hidden md:flex' : 'flex'} w-full md:w-64 lg:w-80 flex-col border-r border-white/5 bg-[#18181b]/50`}>
                <div className="p-4 border-b border-white/5">
                    <h2 className="text-xl font-bold text-white mb-4">Messages</h2>
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search..."
                            className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                        />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {conversations.length === 0 ? (
                        <div className="p-8 text-center text-zinc-500 text-sm">
                            No conversations yet.
                        </div>
                    ) : (
                        conversations.map(user => (
                            <div
                                key={user.id}
                                onClick={() => setSelectedUser(user)}
                                className={`p-4 flex items-center gap-3 cursor-pointer hover:bg-white/5 transition ${selectedUser?.id === user.id ? 'bg-white/5' : ''}`}
                            >
                                <div className="relative">
                                    <img src={user.avatarUrl} alt={user.username} className="w-12 h-12 rounded-full object-cover bg-zinc-800" />
                                    {user.isOnline && (
                                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-[#18181b]"></div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <h3 className="text-white font-medium truncate">{user.username}</h3>
                                        {user.lastMessage && (
                                            <span className="text-xs text-zinc-500">{formatTimestamp(user.lastMessage.createdAt)}</span>
                                        )}
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <p className="text-sm text-zinc-400 truncate pr-2">
                                            {user.lastMessage?.content || (user.lastMessage?.imageUrl ? 'Sent an image' : 'No messages')}
                                        </p>
                                        {user.unreadCount > 0 && (
                                            <span className="w-5 h-5 bg-red-600 rounded-full flex items-center justify-center text-[10px] font-bold text-white">
                                                {user.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Chat Area */}
            <div
                className={`${!selectedUser ? 'hidden md:flex' : 'flex'} flex-1 flex-col transition-all duration-500`}
                style={chatBackgroundStyle}
            >
                {selectedUser ? (
                    <>
                        {/* Header */}
                        <div className="h-16 border-b border-white/5 flex items-center justify-between px-4 md:px-6 bg-[#18181b]/50">
                            <div className="flex items-center gap-3">
                                <button onClick={() => setSelectedUser(null)} className="md:hidden text-zinc-400 hover:text-white">
                                    <ArrowLeft size={20} />
                                </button>
                                <img src={selectedUser.avatarUrl} alt={selectedUser.username} className="w-10 h-10 rounded-full bg-zinc-800" />
                                <div>
                                    <h3 className="text-white font-bold">{selectedUser.username}</h3>
                                    <p className={`text-xs ${selectedUser.isOnline ? 'text-green-500' : 'text-zinc-500'}`}>
                                        {selectedUser.isOnline ? 'Online' : (selectedUser.lastSeenAt ? `Last seen ${formatTimestamp(selectedUser.lastSeenAt)}` : 'Offline')}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 text-zinc-400">
                                <button
                                    onClick={() => setIsThemeModalOpen(true)}
                                    className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm font-medium text-zinc-300 hover:text-white transition"
                                >
                                    <Palette size={16} />
                                    <span>Theme</span>
                                </button>
                                <Phone size={20} className="hover:text-white cursor-pointer" />
                                <Video size={20} className="hover:text-white cursor-pointer" />
                                <MoreVertical size={20} className="hover:text-white cursor-pointer" />
                            </div>
                        </div>

                        {/* Messages */}
                        <div
                            className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 custom-scrollbar"
                            onScroll={handleScroll}
                        >
                            {messages.map((msg, idx) => {
                                const isMe = msg.senderId === currentUser.id;
                                return (
                                    <div key={msg.id || idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[70%] ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                                            <div className={`px-4 py-2 rounded-2xl ${isMe ? 'bg-red-600 text-white rounded-br-none' : 'bg-zinc-800 text-zinc-200 rounded-bl-none'}`}>
                                                {msg.sharedMediaId ? (
                                                    <div className="flex flex-col gap-2 min-w-[200px] w-full sm:max-w-[320px]">
                                                        {msg.content && <p className="text-sm mb-1">{msg.content}</p>}
                                                        <div
                                                            className="bg-black/30 rounded-lg overflow-hidden cursor-pointer hover:bg-black/50 transition border border-white/10 group"
                                                            onClick={() => msg.sharedMediaId && onPlayVideo(msg.sharedMediaId)}
                                                        >
                                                            <div className="relative aspect-video bg-black">
                                                                <img
                                                                    src={msg.sharedMediaThumbnail || msg.imageUrl || ''}
                                                                    alt={msg.sharedMediaTitle || 'Media'}
                                                                    className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition"
                                                                />
                                                                <div className="absolute inset-0 flex items-center justify-center">
                                                                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm group-hover:scale-110 transition">
                                                                        <Play size={16} className="text-white fill-white" />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="p-2">
                                                                <p className="text-xs font-bold text-white truncate">{msg.sharedMediaTitle || 'Shared Media'}</p>
                                                                <p className="text-[10px] text-zinc-400 capitalize">{msg.sharedMediaType || 'Video'}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        {msg.imageUrl && (
                                                            <img src={msg.imageUrl} alt="Attachment" className="max-w-full rounded-lg mb-2" />
                                                        )}
                                                        {msg.content && <p className="text-sm">{msg.content}</p>}
                                                    </>
                                                )}
                                            </div>
                                            <span className="text-[10px] text-zinc-500 mt-1 px-1">
                                                {formatTimestamp(msg.createdAt)}
                                            </span>
                                            {lastReadMessage && lastReadMessage.id === msg.id && lastReadMessage.readAt && (
                                                <span className="text-[10px] text-zinc-500 font-medium text-right mt-0.5 px-1">
                                                    Seen at {new Date(lastReadMessage.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Seen Receipt for LAST read message sent by me */}


                            {isOtherUserTyping && (
                                <div className="flex justify-start px-4">
                                    <div className="bg-zinc-800/50 text-zinc-400 text-xs px-3 py-1.5 rounded-full flex items-center gap-2">
                                        <div className="flex gap-1">
                                            <span className="w-1 h-1 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                            <span className="w-1 h-1 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                            <span className="w-1 h-1 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                                        </div>
                                        {selectedUser.username} is typing...
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input */}
                        <div className="p-4 border-t border-white/5 bg-[#18181b]/50">
                            <div className="flex items-center gap-2 bg-black/50 border border-white/10 rounded-full px-4 py-2">
                                <button onClick={() => fileInputRef.current?.click()} className="text-zinc-400 hover:text-white transition">
                                    <ImageIcon size={20} />
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                />
                                <input
                                    type="text"
                                    value={inputText}
                                    onChange={(e) => {
                                        setInputText(e.target.value);
                                        // Typing indicator logic
                                        if (e.target.value.trim().length > 0) {
                                            if (!typingTimeoutRef.current) {
                                                ApiService.updateTypingStatus(true);
                                            } else {
                                                clearTimeout(typingTimeoutRef.current);
                                            }
                                            typingTimeoutRef.current = setTimeout(() => {
                                                ApiService.updateTypingStatus(false);
                                                typingTimeoutRef.current = null;
                                            }, 2000);
                                        } else {
                                            // Stopped typing (empty)
                                            if (typingTimeoutRef.current) {
                                                clearTimeout(typingTimeoutRef.current);
                                                typingTimeoutRef.current = null;
                                                ApiService.updateTypingStatus(false);
                                            }
                                        }
                                    }}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                                    placeholder="Type a message..."
                                    className="flex-1 bg-transparent text-white text-sm focus:outline-none"
                                />
                                <button
                                    onClick={handleSendMessage}
                                    disabled={!inputText.trim() && !isSending}
                                    className={`p-2 rounded-full ${inputText.trim() ? 'bg-red-600 text-white' : 'bg-zinc-800 text-zinc-500'} `}
                                >
                                    <Send size={16} />
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-zinc-500">
                        <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mb-4">
                            <Send size={32} className="text-zinc-600" />
                        </div>
                        <p>Select a conversation to start messaging</p>
                    </div>
                )}
            </div>
            <ChatThemeModal
                isOpen={isThemeModalOpen}
                onClose={() => setIsThemeModalOpen(false)}
                otherUserId={selectedUser?.id || ''}
                currentBackgroundId={chatBackgroundId}
                onThemeChanged={(id) => setChatBackgroundId(id)}
            />
        </div>
    );
};

export default MessagesPage;

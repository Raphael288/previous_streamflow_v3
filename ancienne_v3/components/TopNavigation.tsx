
import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, FolderPlus, BarChart2, Camera, LogOut, MessageSquare, Home, Smartphone, List, LayoutDashboard, ChevronDown } from 'lucide-react';
import { User, UserRole, Playlist, PageView } from '../types';

interface TopNavigationProps {
    user: User;
    activePage: PageView;
    searchQuery: string;
    onSearch: (query: string) => void;
    onNavigate: (page: PageView) => void;
    onCreatePlaylist: () => void;
    onReportBug: () => void;
    onChangeAvatar: () => void;
    onViewStats: () => void;
    onLogout: () => void;
    categories: string[];
    onSelectCategory: (category: string) => void;
    playlists: Playlist[];
    onSelectPlaylist: (id: string) => void;
}

const AvatarMenu = ({
    user,
    onViewStats,
    onChangeAvatar,
    onLogout,
    isOpen,
    onClose,
    onReportBug
}: {
    user: User,
    onViewStats: () => void,
    onChangeAvatar: () => void,
    onLogout: () => void,
    isOpen: boolean,
    onClose: () => void,
    onReportBug: () => void
}) => {
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        if (isOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div ref={menuRef} className="absolute top-12 right-0 w-48 bg-[#18181b] border border-white/10 rounded-xl shadow-xl py-1 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            <div className="px-4 py-3 border-b border-white/5">
                <p className="text-sm font-bold text-white truncate">{user.username}</p>
                <p className="text-xs text-zinc-400 capitalize">{user.role.toLowerCase()}</p>
            </div>
            <button onClick={() => { onViewStats(); onClose(); }} className="w-full text-left px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white flex items-center gap-2">
                <BarChart2 size={16} />
                View stats
            </button>
            <button onClick={() => { onChangeAvatar(); onClose(); }} className="w-full text-left px-4 py-2.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white flex items-center gap-2">
                <Camera size={16} />
                Change avatar
            </button>
            <div className="border-t border-white/5 my-1"></div>
            <button onClick={() => { onLogout(); onClose(); }} className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2">
                <LogOut size={16} />
                Sign out
            </button>
            <div className="border-t border-white/10 my-1"></div>
            <button
                onClick={() => {
                    onClose();
                    onReportBug();
                }}
                className="w-full text-left px-4 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-white flex items-center gap-2"
            >
                <MessageSquare size={16} />
                Report a Bug
            </button>
        </div>
    );
};

export const TopNavigation: React.FC<TopNavigationProps> = ({
    user,
    activePage,
    searchQuery,
    onSearch,
    onNavigate,
    onCreatePlaylist,
    onReportBug,
    onChangeAvatar,
    onViewStats,
    onLogout,
    categories,
    onSelectCategory,
    playlists,
    onSelectPlaylist
}) => {
    const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
    const [foldersOpen, setFoldersOpen] = useState(false);
    const [playlistsOpen, setPlaylistsOpen] = useState(false);
    const [mobilePlaylistsOpen, setMobilePlaylistsOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    // Folders ref for outside click
    const foldersRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (foldersRef.current && !foldersRef.current.contains(event.target as Node)) {
                setFoldersOpen(false);
            }
        };
        if (foldersOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [foldersOpen]);

    // Playlists ref (Desktop)
    const playlistsRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (playlistsRef.current && !playlistsRef.current.contains(event.target as Node)) {
                setPlaylistsOpen(false);
            }
        };
        if (playlistsOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [playlistsOpen]);

    // Mobile Playlists ref
    const mobilePlaylistsRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (mobilePlaylistsRef.current && !mobilePlaylistsRef.current.contains(event.target as Node)) {
                setMobilePlaylistsOpen(false);
            }
        };
        if (mobilePlaylistsOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [mobilePlaylistsOpen]);

    const handleLinkClick = (page: PageView) => {
        onNavigate(page);
        setMobileMenuOpen(false);
    };

    const isAdmin = user.username === 'raphael';

    const NavLinks = () => (
        <>
            <button onClick={() => handleLinkClick('home')} className={`text-sm font-medium transition ${activePage === 'home' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>Home</button>
            <button onClick={() => handleLinkClick('shorts')} className={`text-sm font-medium transition ${activePage === 'shorts' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>Shorts</button>

            {/* Playlists Dropdown (Desktop) */}
            <div className="relative" ref={playlistsRef}>
                <button
                    onClick={() => setPlaylistsOpen(!playlistsOpen)}
                    className={`flex items-center gap-1 text-sm font-medium transition ${playlistsOpen || activePage === 'playlist' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                    Playlists <ChevronDown size={14} />
                </button>

                {playlistsOpen && (
                    <div className="absolute top-8 left-0 w-64 bg-[#18181b] border border-white/10 rounded-xl shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                        <div className="px-4 pb-2 mb-2 border-b border-white/5 flex justify-between items-center">
                            <span className="text-xs font-bold text-zinc-500 uppercase">My Playlists</span>
                            <button onClick={() => { onCreatePlaylist(); setPlaylistsOpen(false); }} className="text-zinc-400 hover:text-white" title="New Playlist">
                                <FolderPlus size={14} />
                            </button>
                        </div>
                        {playlists.length === 0 ? (
                            <p className="px-4 py-2 text-sm text-zinc-500 italic">No playlists yet.</p>
                        ) : (
                            playlists.map(p => (
                                <button
                                    key={p.id}
                                    onClick={() => {
                                        onSelectPlaylist(p.id);
                                        setPlaylistsOpen(false);
                                        setMobileMenuOpen(false);
                                    }}
                                    className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white flex items-center gap-2"
                                >
                                    <List size={14} />
                                    <span className="truncate">{p.name}</span>
                                </button>
                            ))
                        )}
                    </div>
                )}
            </div>

            <button onClick={() => handleLinkClick('messages')} className={`text-sm font-medium transition ${activePage === 'messages' ? 'text-white' : 'text-zinc-400 hover:text-white'}`}>Messages</button>
            <button onClick={() => { onReportBug(); setMobileMenuOpen(false); }} className="text-sm font-medium text-zinc-400 hover:text-white transition">Report Bug</button>

            {/* Folders Dropdown */}
            <div className="relative" ref={foldersRef}>
                <button
                    onClick={() => setFoldersOpen(!foldersOpen)}
                    className={`flex items-center gap-1 text-sm font-medium transition ${foldersOpen ? 'text-white' : 'text-zinc-400 hover:text-white'}`}
                >
                    Folders <ChevronDown size={14} />
                </button>

                {foldersOpen && (
                    <div className="absolute top-8 left-0 w-48 bg-[#18181b] border border-white/10 rounded-xl shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => {
                                    onSelectCategory(cat);
                                    setFoldersOpen(false);
                                    setMobileMenuOpen(false);
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white block"
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </>
    );

    return (
        <>
            <header className="fixed top-0 left-0 right-0 h-16 bg-[#0f0f0f]/95 backdrop-blur-md z-50 flex items-center justify-between px-4 border-b border-white/5">
                {/* Left: Logo & Links */}
                <div className="flex items-center gap-8">
                    {/* Logo */}
                    <div
                        className="flex items-center gap-2 text-white font-bold text-lg tracking-tight cursor-pointer"
                        onClick={() => onNavigate('home')}
                    >
                        <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center relative overflow-hidden">
                            <div className="w-0 h-0 border-t-[5px] border-t-transparent border-l-[8px] border-l-white border-b-[5px] border-b-transparent ml-0.5"></div>
                        </div>
                        <span className="hidden sm:inline">StreamFlow</span>
                    </div>

                    {/* Desktop Navigation */}
                    <nav className="hidden md:flex items-center gap-6">
                        <NavLinks />
                    </nav>
                </div>

                {/* Center: Search Bar */}
                <div className="flex-1 max-w-xl mx-4 hidden md:block">
                    <div className="relative group w-full">
                        <input
                            type="text"
                            placeholder="Search"
                            className="w-full bg-[#121212] border border-zinc-700 rounded-full py-2 pl-4 pr-10 text-sm focus:border-red-500 focus:outline-none text-white placeholder-zinc-500 transition-colors focus:bg-black"
                            value={searchQuery}
                            onChange={(e) => onSearch(e.target.value)}
                        />
                        <button className="absolute right-0 top-0 h-full px-4 text-zinc-400 hover:text-white border-l border-zinc-700 rounded-r-full bg-[#222222]">
                            <Search size={16} />
                        </button>
                    </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-3">
                    {/* Search Icon for Mobile */}
                    <button className="md:hidden text-zinc-400 p-2">
                        <Search size={20} />
                    </button>

                    <button
                        onClick={onCreatePlaylist}
                        className="hidden md:flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full text-sm font-medium transition"
                    >
                        <FolderPlus size={16} />
                        <span>Create</span>
                    </button>

                    {isAdmin && (
                        <button
                            onClick={() => onNavigate('admin')}
                            className="hidden md:flex items-center gap-2 bg-red-600/10 text-red-500 hover:bg-red-600/20 px-3 py-1.5 rounded-full text-sm font-medium transition"
                        >
                            <LayoutDashboard size={16} />
                            <span>Admin</span>
                        </button>
                    )}

                    <div className="relative pl-2 md:border-l border-white/10 ml-2">
                        <button
                            onClick={() => setAvatarMenuOpen(!avatarMenuOpen)}
                            className="flex items-center gap-2 focus:outline-none"
                        >
                            <img src={user.avatarUrl} alt={user.username} className="w-8 h-8 rounded-full border border-white/10 hover:border-white transition" />
                        </button>

                        <AvatarMenu
                            user={user}
                            isOpen={avatarMenuOpen}
                            onClose={() => setAvatarMenuOpen(false)}
                            onViewStats={onViewStats}
                            onChangeAvatar={onChangeAvatar}
                            onLogout={onLogout}
                            onReportBug={onReportBug}
                        />
                    </div>

                    {/* Mobile Menu Toggle - REMOVED for Bottom Nav */}
                    {/* <button ... /> */}
                </div>
            </header>

            {/* Bottom Navigation for Mobile */}
            <div className="fixed bottom-0 left-0 w-full bg-[#0f0f0f] border-t border-white/10 md:hidden z-[100] px-2 pb-1 safe-area-bottom">
                <div className="flex items-center justify-around h-14">
                    <button onClick={() => onNavigate('home')} className={`flex flex-col items-center gap-1 p-1 ${activePage === 'home' ? 'text-white' : 'text-zinc-400'}`}>
                        <Home size={20} />
                        <span className="text-[10px]">Home</span>
                    </button>
                    <button onClick={() => onNavigate('shorts')} className={`flex flex-col items-center gap-1 p-1 ${activePage === 'shorts' ? 'text-white' : 'text-zinc-400'}`}>
                        <Smartphone size={20} />
                        <span className="text-[10px]">Shorts</span>
                    </button>

                    <button onClick={onCreatePlaylist} className="flex flex-col items-center justify-center -mt-4">
                        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-black">
                            <FolderPlus size={24} />
                        </div>
                    </button>

                    <button
                        onClick={() => setMobilePlaylistsOpen(!mobilePlaylistsOpen)}
                        className={`flex flex-col items-center gap-1 p-1 ${activePage === 'playlist' || mobilePlaylistsOpen ? 'text-white' : 'text-zinc-400'}`}
                    >
                        <List size={20} />
                        <span className="text-[10px]">Playlists</span>
                    </button>

                    <button onClick={() => onNavigate('messages')} className={`flex flex-col items-center gap-1 p-1 ${activePage === 'messages' ? 'text-white' : 'text-zinc-400'}`}>
                        <MessageSquare size={20} />
                        <span className="text-[10px]">Messages</span>
                    </button>
                </div>

                {/* Mobile Playlists Dropup */}
                {mobilePlaylistsOpen && (
                    <div ref={mobilePlaylistsRef} className="absolute bottom-16 right-4 w-64 bg-[#18181b] border border-white/10 rounded-xl shadow-xl py-2 z-50 animate-in slide-in-from-bottom-4 duration-200">
                        <div className="px-4 pb-2 mb-2 border-b border-white/5 flex justify-between items-center">
                            <span className="text-xs font-bold text-zinc-500 uppercase">My Playlists</span>
                        </div>
                        {playlists.length === 0 ? (
                            <p className="px-4 py-2 text-sm text-zinc-500 italic">No playlists yet.</p>
                        ) : (
                            playlists.map(p => (
                                <button
                                    key={p.id}
                                    onClick={() => {
                                        onSelectPlaylist(p.id);
                                        setMobilePlaylistsOpen(false);
                                    }}
                                    className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white flex items-center gap-2"
                                >
                                    <List size={14} />
                                    <span className="truncate">{p.name}</span>
                                </button>
                            ))
                        )}
                    </div>
                )}
            </div>
        </>
    );
};

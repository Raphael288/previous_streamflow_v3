import React, { useRef, useState } from 'react';
import { X, Image as ImageIcon, Check } from 'lucide-react';
import { ApiService, API_BASE_URL } from '../services/api';

interface ChatThemeModalProps {
    isOpen: boolean;
    onClose: () => void;
    otherUserId: string;
    currentBackgroundId: string | null;
    onThemeChanged: (backgroundId: string) => void;
}

export const PRESETS = [
    { id: 'dark-default', name: 'Default Dark', style: { backgroundColor: '#09090b' } },
    { id: 'blue-gradient', name: 'Blue Gradient', style: { background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)' } },
    { id: 'purple-gradient', name: 'Purple Gradient', style: { background: 'linear-gradient(135deg, #2e1065 0%, #7e22ce 100%)' } },
    { id: 'midnight-blur', name: 'Midnight Blur', style: { background: 'radial-gradient(circle at center, #1e293b 0%, #020617 100%)' } },
    { id: 'forest-depth', name: 'Forest Depth', style: { background: 'linear-gradient(to bottom right, #052e16, #020617)' } },
    { id: 'sunset-vibes', name: 'Sunset Vibes', style: { background: 'linear-gradient(to top right, #4c0519, #0f172a)' } },
];

const ChatThemeModal = ({ isOpen, onClose, otherUserId, currentBackgroundId, onThemeChanged }: ChatThemeModalProps) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const getThemeValue = (themeJson: string | null) => {
        if (!themeJson) return null;
        try {
            return JSON.parse(themeJson);
        } catch (e) {
            return { id: themeJson }; // It was just a plain string ID
        }
    };

    const currentThemeObj = getThemeValue(currentBackgroundId);
    const isCustomImage = !!currentThemeObj?.customBackgroundUrl;

    const getFullUrl = (url: string) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('blob:')) return url;
        return `${API_BASE_URL}${url}`;
    };

    const currentCustomUrl = isCustomImage ? getFullUrl(currentThemeObj.customBackgroundUrl) : null;

    // For presets, we match if it's NOT custom and IDs match
    const isPresetActive = (id: string) => !isCustomImage && currentThemeObj?.id === id;

    const handleSelectPreset = async (presetId: string) => {
        // We save presets as just the ID string for simplicity, or we could wrap it. 
        // User requirements: "predefined theme id (string) OR customBackgroundUrl".
        // Let's save plain string for presets to keep it clean.
        const res = await ApiService.setChatTheme(otherUserId, presetId);
        if (res && res.success) {
            onThemeChanged(res.backgroundId);
            onClose();
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const data = await ApiService.uploadChatBackground(file);

        if (data && data.url) {
            // Save as JSON object
            const themePayload = JSON.stringify({ customBackgroundUrl: data.url });
            const res = await ApiService.setChatTheme(otherUserId, themePayload);
            if (res && res.success) {
                onThemeChanged(res.backgroundId);
                onClose();
            }
        }
        setUploading(false);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#18181b] w-full max-w-md rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
                <div className="p-4 border-b border-white/10 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-white">Chat Theme</h2>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-6">
                    {/* Presets Grid */}
                    <div>
                        <h3 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">Presets</h3>
                        <div className="grid grid-cols-3 gap-3">
                            {PRESETS.map(preset => (
                                <button
                                    key={preset.id}
                                    onClick={() => handleSelectPreset(preset.id)}
                                    className={`relative aspect-square rounded-xl border-2 transition overflow-hidden group ${isPresetActive(preset.id)
                                        ? 'border-red-500 ring-2 ring-red-500/20'
                                        : 'border-transparent hover:border-white/20'
                                        }`}
                                >
                                    <div className="w-full h-full" style={preset.style}></div>
                                    <span className="absolute inset-x-0 bottom-0 p-2 text-[10px] font-medium text-white bg-black/50 text-center truncate">
                                        {preset.name}
                                    </span>
                                    {isPresetActive(preset.id) && (
                                        <div className="absolute top-2 right-2 bg-red-500 rounded-full p-0.5">
                                            <Check size={12} className="text-white" />
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Custom Image */}
                    <div>
                        <h3 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">Custom Image</h3>
                        <div
                            className={`relative aspect-video rounded-xl border-2 border-dashed border-zinc-700 hover:border-zinc-500 hover:bg-white/5 transition cursor-pointer flex flex-col items-center justify-center group overflow-hidden ${isCustomImage
                                ? 'border-red-500 border-solid'
                                : ''
                                }`}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {isCustomImage ? (
                                <>
                                    <div
                                        className="absolute inset-0 bg-cover bg-center"
                                        style={{ backgroundImage: `url(${currentCustomUrl})` }}
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                                        <span className="text-white text-sm font-medium bg-black/50 px-3 py-1 rounded-full">Change Image</span>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <ImageIcon className="text-zinc-500 mb-2 group-hover:text-zinc-300" size={32} />
                                    <span className="text-sm text-zinc-500 group-hover:text-zinc-300">
                                        {uploading ? 'Uploading...' : 'Upload Background'}
                                    </span>
                                </>
                            )}
                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept="image/*"
                                onChange={handleImageUpload}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ChatThemeModal;

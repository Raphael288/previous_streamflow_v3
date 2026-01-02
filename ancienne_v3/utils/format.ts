export const formatDuration = (seconds: number): string => {
    if (!seconds || isNaN(seconds)) return "0:00";

    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);

    const mStr = h > 0 ? m.toString().padStart(2, '0') : m.toString();
    const sStr = s.toString().padStart(2, '0');

    if (h > 0) {
        return `${h}:${mStr}:${sStr}`;
    }
    return `${mStr}:${sStr}`;
};

export const formatTimestamp = (dateStr: string): string => {
    if (!dateStr) return '';
    let normalized = dateStr;
    if (!normalized.endsWith('Z')) {
        if (normalized.includes(' ')) {
            normalized = normalized.replace(' ', 'T') + 'Z';
        } else if (normalized.includes('T')) {
            normalized += 'Z';
        }
    }
    const date = new Date(normalized);
    if (isNaN(date.getTime())) {
        // Fallback
        return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const formatDateTime = (dateStr: string): string => {
    if (!dateStr) return '';
    let normalized = dateStr;
    if (!normalized.endsWith('Z')) {
        if (normalized.includes(' ')) {
            normalized = normalized.replace(' ', 'T') + 'Z';
        } else if (normalized.includes('T')) {
            normalized += 'Z';
        }
    }
    const date = new Date(normalized);
    if (isNaN(date.getTime())) {
        return new Date(dateStr).toLocaleString();
    }
    return date.toLocaleString();
};

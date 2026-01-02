export enum UserRole {
  ADMIN = 'admin',
  STANDARD = 'user',
}

export interface User {
  id: string;
  username: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
  bannedUntil?: number; // timestamp
  banReason?: string;
  tokenVersion?: number;
  lastSeenAt?: string;
  isOnline?: boolean;
}

export interface Video {
  id: string;
  title: string;
  channel: string; // "Uploader"
  thumbnailUrl: string;
  videoUrl: string; // In a real app, this would be a stream URL
  duration: number; // in seconds
  views: number;
  uploadedAt: string;
  lastPosition?: number;
  isFinished?: boolean;
  mediaType: 'video' | 'image';
}

export type MediaItem = Video;

export interface Playlist {
  id: string;
  name: string;
  videoIds: string[];
  userId: string;
}

export interface UserSession {
  user: User;
  currentVideoId?: string;
  isPlaying: boolean;
  lastActive: string;
}

export interface DailyActivity {
  date: string;
  minutes: number;
}

export interface UserStats {
  userId: string;
  username: string;
  totalMinutes: number;
  daily: DailyActivity[];
  averageMinutesPerDay: number;
  mostActiveDay: DailyActivity | null;
}

export interface Short extends Video {
  likeCount: number;
  isLiked: number | boolean; // SQLite returns 0/1 for checks, boolean for updates sometimes
}

export interface ShortComment {
  id: number;
  userId: string;
  mediaId: string;
  content: string;
  createdAt: string;
  username?: string;
  avatarUrl?: string;
}
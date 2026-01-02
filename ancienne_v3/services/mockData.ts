import { User, UserRole, Video, Playlist, UserSession } from '../types';

// Mock Users
export const MOCK_USERS: User[] = [
  { id: '1', username: 'raphael', role: UserRole.ADMIN, avatarUrl: 'https://picsum.photos/seed/raphael/200' },
  { id: '2', username: 'wilson', role: UserRole.STANDARD, avatarUrl: 'https://picsum.photos/seed/wilson/200' },
];

// Collection of sample video URLs for testing
const VIDEO_URLS = {
  bigBuckBunny: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  elephantsDream: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  forBiggerBlazes: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  forBiggerEscapes: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  forBiggerFun: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
  forBiggerJoyrides: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
  forBiggerMeltdowns: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
  sintel: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
  subaruOutback: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4',
  tearsOfSteel: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
  volcano: 'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Volcano.mp4'
};

// Mock Videos
export const MOCK_VIDEOS: Video[] = [
  {
    id: 'v1',
    title: 'Big Buck Bunny (Animation)',
    channel: 'Blender Foundation',
    thumbnailUrl: 'https://picsum.photos/seed/v1/640/360',
    videoUrl: VIDEO_URLS.bigBuckBunny,
    duration: 596,
    views: 120500,
    mediaType: 'video', uploadedAt: '2 days ago',
  },
  {
    id: 'v2',
    title: 'Elephant\'s Dream (Sci-Fi)',
    channel: 'Orange Project',
    thumbnailUrl: 'https://picsum.photos/seed/v2/640/360',
    videoUrl: VIDEO_URLS.elephantsDream,
    duration: 653,
    views: 8900,
    mediaType: 'video', uploadedAt: '1 week ago',
  },
  {
    id: 'v3',
    title: 'For Bigger Blazes (Action)',
    channel: 'Google',
    thumbnailUrl: 'https://picsum.photos/seed/v3/640/360',
    videoUrl: VIDEO_URLS.forBiggerBlazes,
    duration: 15,
    views: 450000,
    mediaType: 'video', uploadedAt: '3 weeks ago',
  },
  {
    id: 'v4',
    title: 'For Bigger Escapes (Nature)',
    channel: 'Travel Channel',
    thumbnailUrl: 'https://picsum.photos/seed/v4/640/360',
    videoUrl: VIDEO_URLS.forBiggerEscapes,
    duration: 15,
    views: 12000,
    mediaType: 'video', uploadedAt: '1 month ago',
  },
  {
    id: 'v5',
    title: 'For Bigger Fun (Lifestyle)',
    channel: 'Chromecast',
    thumbnailUrl: 'https://picsum.photos/seed/v5/640/360',
    videoUrl: VIDEO_URLS.forBiggerFun,
    duration: 60,
    views: 5000000,
    mediaType: 'video', uploadedAt: 'Live',
  },
  {
    id: 'v6',
    title: 'For Bigger Joyrides (Cars)',
    channel: 'AutoDaily',
    thumbnailUrl: 'https://picsum.photos/seed/v6/640/360',
    videoUrl: VIDEO_URLS.forBiggerJoyrides,
    duration: 15,
    views: 3400,
    mediaType: 'video', uploadedAt: '5 hours ago',
  },
  {
    id: 'v7',
    title: 'For Bigger Meltdowns (Short)',
    channel: 'ComedyCentral',
    thumbnailUrl: 'https://picsum.photos/seed/v7/640/360',
    videoUrl: VIDEO_URLS.forBiggerMeltdowns,
    duration: 15,
    views: 8700,
    mediaType: 'video', uploadedAt: '1 day ago',
  },
  {
    id: 'v8',
    title: 'Sintel - Full Movie',
    channel: 'Blender Foundation',
    thumbnailUrl: 'https://picsum.photos/seed/v8/640/360',
    videoUrl: VIDEO_URLS.sintel,
    duration: 888,
    views: 89000,
    mediaType: 'video', uploadedAt: '4 days ago',
  },
  {
    id: 'v9',
    title: 'Subaru Outback Review',
    channel: 'CarReviews',
    thumbnailUrl: 'https://picsum.photos/seed/v9/640/360',
    videoUrl: VIDEO_URLS.subaruOutback,
    duration: 594,
    views: 230000,
    mediaType: 'video', uploadedAt: '2 weeks ago',
  },
  {
    id: 'v10',
    title: 'Tears of Steel (Sci-Fi)',
    channel: 'Blender Foundation',
    thumbnailUrl: 'https://picsum.photos/seed/v10/640/360',
    videoUrl: VIDEO_URLS.tearsOfSteel,
    duration: 734,
    views: 1500000,
    mediaType: 'video', uploadedAt: '3 days ago',
  },
  {
    id: 'v11',
    title: 'Volcano Eruption 4K',
    channel: 'NatureHub',
    thumbnailUrl: 'https://picsum.photos/seed/v11/640/360',
    videoUrl: VIDEO_URLS.volcano,
    duration: 30,
    views: 4500,
    mediaType: 'video', uploadedAt: '6 months ago',
  },
  {
    id: 'v12',
    title: 'International Space Station Tour',
    channel: 'NASA',
    thumbnailUrl: 'https://picsum.photos/seed/v12/640/360',
    videoUrl: VIDEO_URLS.forBiggerEscapes, // Reusing distinct clip
    duration: 600,
    views: 3400000,
    mediaType: 'video', uploadedAt: '1 year ago',
  },
  {
    id: 'v13',
    title: 'Jazz Piano Improvisation',
    channel: 'MusicLab',
    thumbnailUrl: 'https://picsum.photos/seed/v13/640/360',
    videoUrl: VIDEO_URLS.forBiggerFun, // Reusing distinct clip
    duration: 450,
    views: 12000,
    mediaType: 'video', uploadedAt: '2 months ago',
  },
  {
    id: 'v14',
    title: 'Building a Custom Keyboard',
    channel: 'TechTinker',
    thumbnailUrl: 'https://picsum.photos/seed/v14/640/360',
    videoUrl: VIDEO_URLS.tearsOfSteel, // Reusing distinct clip
    duration: 1100,
    views: 67000,
    mediaType: 'video', uploadedAt: '3 weeks ago',
  },
  {
    id: 'v15',
    title: 'Rainy Day Coffee Shop',
    channel: 'RelaxDaily',
    thumbnailUrl: 'https://picsum.photos/seed/v15/640/360',
    videoUrl: VIDEO_URLS.sintel, // Reusing distinct clip
    duration: 3600,
    views: 98000,
    mediaType: 'video', uploadedAt: '1 month ago',
  },
  {
    id: 'v16',
    title: 'Top 10 VS Code Extensions',
    channel: 'CodeLife',
    thumbnailUrl: 'https://picsum.photos/seed/v16/640/360',
    videoUrl: VIDEO_URLS.forBiggerBlazes, // Reusing distinct clip
    duration: 480,
    views: 22000,
    mediaType: 'video', uploadedAt: '5 days ago',
  },
  {
    id: 'v17',
    title: 'Sourdough Bread Recipe',
    channel: 'Baking101',
    thumbnailUrl: 'https://picsum.photos/seed/v17/640/360',
    videoUrl: VIDEO_URLS.bigBuckBunny, // Reusing distinct clip
    duration: 1800,
    views: 410000,
    mediaType: 'video', uploadedAt: '8 months ago',
  },
  {
    id: 'v18',
    title: 'Deep Sea Exploration',
    channel: 'OceanBlue',
    thumbnailUrl: 'https://picsum.photos/seed/v18/640/360',
    videoUrl: VIDEO_URLS.elephantsDream, // Reusing distinct clip
    duration: 2100,
    views: 56000,
    mediaType: 'video', uploadedAt: '2 weeks ago',
  },
  {
    id: 'v19',
    title: 'Minimalist Desk Setup',
    channel: 'DesignHub',
    thumbnailUrl: 'https://picsum.photos/seed/v19/640/360',
    videoUrl: VIDEO_URLS.subaruOutback, // Reusing distinct clip
    duration: 300,
    views: 125000,
    mediaType: 'video', uploadedAt: '4 days ago',
  },
  {
    id: 'v20',
    title: 'Restoring a 1967 Mustang',
    channel: 'MotorHead',
    thumbnailUrl: 'https://picsum.photos/seed/v20/640/360',
    videoUrl: VIDEO_URLS.forBiggerJoyrides, // Reusing distinct clip
    duration: 5000,
    views: 890000,
    mediaType: 'video', uploadedAt: '1 month ago',
  },
];

// Mock Playlists
export const MOCK_PLAYLISTS: Playlist[] = [
  { id: 'p1', name: 'Chill Vibes', userId: '1', videoIds: ['v1', 'v3', 'v5', 'v8', 'v15'] },
  { id: 'p2', name: 'Coding Tutorials', userId: '1', videoIds: ['v4', 'v6', 'v7', 'v16'] },
  { id: 'p3', name: 'Documentaries', userId: '1', videoIds: ['v11', 'v12', 'v18'] },
];

// Mock Active Sessions (for Admin Panel)
export const MOCK_SESSIONS: UserSession[] = [
  { user: MOCK_USERS[1], currentVideoId: 'v3', isPlaying: true, lastActive: 'Just now' },
];

export const getRelatedVideos = (currentId: string): Video[] => {
  return MOCK_VIDEOS.filter(v => v.id !== currentId);
};
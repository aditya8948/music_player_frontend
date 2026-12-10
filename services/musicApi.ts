import { Playlist, SearchFilters, Song, PaginatedSongsResponse, User } from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.hostname}:9090` : 'http://localhost:9090');
const DEFAULT_FALLBACK_COVER = '/default_cover.jpg';

/**
 * Extract active user's email from localStorage
 */
export function getCurrentUserEmail(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem('music-auth');
    if (!raw) return undefined;
    const user = JSON.parse(raw);
    return user?.email || user?.id || undefined;
  } catch {
    return undefined;
  }
}

function getAuthHeaders(includeContentType = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth-token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const userEmail = getCurrentUserEmail();
    if (userEmail && userEmail.includes('@')) {
      headers['X-User-Email'] = userEmail;
    }
  }
  return headers;
}

/**
 * Safely resolves media URLs and falls back to a guaranteed valid cover image
 * if the string is empty, null, undefined, or an invalid format
 */
export function safeMediaUrl(url?: string | null, fallback = DEFAULT_FALLBACK_COVER): string {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('/uploads/')) {
    return `${API_BASE_URL}${trimmed}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return fallback;
}

export const VERIFIED_AUDIO_TRACKS = [
  '/uploads/songs/bolly-diltodke.mp3',
  '/uploads/songs/bolly-dusbahane.mp3',
  '/uploads/songs/bolly-taakenaina.mp3',
  '/uploads/songs/bolly-besharam.mp3',
  '/uploads/songs/bolly-bhankas.mp3',
  '/uploads/songs/bolly-channave.mp3',
  '/uploads/songs/bolly-jwalamukhi.mp3',
  '/uploads/songs/tum_hi_ho.mp3',
  '/uploads/songs/bolly-barasbaras.mp3',
  '/uploads/songs/bolly-terichoriyaan.mp3',
  '/uploads/songs/bolly-nachannu.mp3',
  '/uploads/songs/bolly-mahive.mp3',
  '/uploads/songs/bolly-terenaal.mp3',
  '/uploads/songs/bolly-khulkejeene.mp3',
  '/uploads/songs/bolly-carenikarda.mp3',
  '/uploads/songs/bolly-nayan.mp3'
];

/**
 * Returns a deterministic fallback audio URL from verified available tracks
 */
export function getFallbackAudioUrl(identifier: string = 'default'): string {
  let hash = 0;
  for (let i = 0; i < identifier.length; i++) {
    hash = (hash << 5) - hash + identifier.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % VERIFIED_AUDIO_TRACKS.length;
  return `${API_BASE_URL}${VERIFIED_AUDIO_TRACKS[index]}`;
}

/**
 * Safely resolves audio URL for playback with smart fallback
 */
export function resolveAudioTrackUrl(url?: string | null, songIdOrTitle: string = 'default'): string {
  if (!url || typeof url !== 'string') {
    return getFallbackAudioUrl(songIdOrTitle);
  }
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('example.com') || trimmed === '#' || trimmed === 'null') {
    return getFallbackAudioUrl(songIdOrTitle);
  }
  if (trimmed.startsWith('/uploads/')) {
    return `${API_BASE_URL}${trimmed}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return getFallbackAudioUrl(songIdOrTitle);
}


const inFlightSongs = new Map<string, Promise<PaginatedSongsResponse>>();
const inFlightPlaylists = new Map<string, Promise<Playlist[]>>();

export interface FetchSongsParams {
  page?: number;
  limit?: number;
  query?: string;
  filters?: SearchFilters;
}

/**
 * Fetch paginated songs directly from the Spring Boot backend at http://localhost:8080/api/songs
 */
export async function getPaginatedSongs({
  page = 1,
  limit = 8,
  query = '',
  filters = {}
}: FetchSongsParams = {}): Promise<PaginatedSongsResponse> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
  if (!token) {
    return {
      songs: [],
      currentPage: 1,
      totalPages: 1,
      totalSongs: 0,
      limit,
      hasNext: false,
      hasPrevious: false
    };
  }

  const normalizedQuery = query.trim();
  const cacheKey = `${page}-${limit}-${normalizedQuery}-${filters.genre || ''}-${filters.artist || ''}-${filters.album || ''}`;

  if (inFlightSongs.has(cacheKey)) {
    return inFlightSongs.get(cacheKey)!;
  }

  const reqPromise = (async (): Promise<PaginatedSongsResponse> => {
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (normalizedQuery) params.set('query', normalizedQuery);
      if (filters.genre) params.set('genre', filters.genre);
      if (filters.artist) params.set('artist', filters.artist);
      if (filters.album) params.set('album', filters.album);

      const res = await fetch(`${API_BASE_URL}/api/songs?${params.toString()}`, {
        headers: getAuthHeaders(false),
        cache: 'no-store'
      });

      if (res.ok) {
        const data = await res.json();
        return {
          songs: data.songs || [],
          currentPage: data.currentPage ?? page,
          totalPages: data.totalPages ?? 1,
          totalSongs: data.totalSongs ?? (data.songs ? data.songs.length : 0),
          limit: data.limit ?? limit,
          hasNext: Boolean(data.hasNext),
          hasPrevious: Boolean(data.hasPrevious)
        };
      }
    } catch (error) {
      console.warn('Backend API fetch failed, falling back to internal route:', error);
    }

    // Next.js internal route fallback
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (normalizedQuery) params.set('query', normalizedQuery);
      if (filters.genre) params.set('genre', filters.genre);
      if (filters.artist) params.set('artist', filters.artist);
      if (filters.album) params.set('album', filters.album);

      const res = await fetch(`/api/songs?${params.toString()}`, {
        headers: getAuthHeaders(false),
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        return {
          songs: data.songs || [],
          currentPage: data.currentPage || page,
          totalPages: data.totalPages || 1,
          totalSongs: data.totalSongs ?? 0,
          limit: data.limit || limit,
          hasNext: Boolean(data.hasNext),
          hasPrevious: Boolean(data.hasPrevious)
        };
      }
    } catch (innerError) {
      console.warn('Internal route fallback error:', innerError);
    }

    return {
      songs: [],
      currentPage: 1,
      totalPages: 1,
      totalSongs: 0,
      limit,
      hasNext: false,
      hasPrevious: false
    };
  })().finally(() => {
    inFlightSongs.delete(cacheKey);
  });

  inFlightSongs.set(cacheKey, reqPromise);
  return reqPromise;
}

/**
 * Fetch current user's profile (including role and subscriptionTier) from backend
 */
export async function getCurrentUserProfile(): Promise<User | null> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/api/users/me`, {
      headers: getAuthHeaders(false),
      cache: 'no-store'
    });
    if (res.ok) {
      const user: User = await res.json();
      localStorage.setItem('music-auth', JSON.stringify(user));
      return user;
    }
  } catch (err) {
    console.warn('Failed to refresh user profile:', err);
  }
  return null;
}

export async function upgradeToPremium(): Promise<User> {
  const res = await fetch(`${API_BASE_URL}/api/users/upgrade-premium`, {
    method: 'POST',
    headers: getAuthHeaders(false),
  });
  if (!res.ok) {
    let message = 'Failed to upgrade to Premium';
    try {
      const errBody = await res.json();
      if (errBody?.message || errBody?.error) {
        message = errBody.message || errBody.error;
      }
    } catch {
      // ignore non-JSON error payload
    }
    throw new Error(message);
  }
  const user: User = await res.json();
  if (typeof window !== 'undefined') {
    localStorage.setItem('music-auth', JSON.stringify(user));
  }
  return user;
}

/**
 * Upload a new song (enforced by Apache Ranger: ARTIST or ADMIN only)
 */
export async function uploadSong(formData: FormData): Promise<Song> {
  const headers: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth-token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const userEmail = getCurrentUserEmail();
    if (userEmail && userEmail.includes('@')) headers['X-User-Email'] = userEmail;
  }

  const res = await fetch(`${API_BASE_URL}/api/songs/upload`, {
    method: 'POST',
    headers,
    body: formData
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Upload failed (HTTP ${res.status})`);
  }

  return await res.json();
}

/**
 * Verify Apache Ranger 'stream' permission before playing a track (especially PREMIUM tracks)
 */
export async function authorizeSongStream(songId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/songs/${songId}`, {
    headers: getAuthHeaders(false),
    cache: 'no-store'
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Streaming denied (HTTP ${res.status})`);
  }
}

/**
 * Authenticated download using JWT so Apache Ranger evaluates and audits download permissions
 */
export async function downloadSongFile(songId: string, title: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/songs/${songId}/download`, {
    headers: getAuthHeaders(false)
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Download denied (HTTP ${res.status})`);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/[^a-zA-Z0-9.-]/g, '_')}.mp3`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/**
 * Get direct download URL for a song
 */
export function getDownloadUrl(songId: string): string {
  return `${API_BASE_URL}/api/songs/${songId}/download`;
}

export async function getSongs(): Promise<Song[]> {
  const result = await getPaginatedSongs({ page: 1, limit: 100 });
  return result.songs;
}

/* =========================================================================
   USER-ISOLATED PLAYLISTS API INTEGRATION (Spring Boot & MongoDB)
   ========================================================================= */

/**
 * GET http://localhost:8080/api/playlists?userId=...
 * Check logged-in user's email and fetch their isolated playlists.
 */
export async function getPlaylists(userId?: string): Promise<Playlist[]> {
  const userEmail = userId || getCurrentUserEmail();
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;

  const fallbackFavId = userEmail ? `fav-${userEmail.replace(/[^a-zA-Z0-9]/g, '_')}` : 'playlist-favorites';
  const fallbackList: Playlist[] = [
    {
      id: fallbackFavId,
      name: 'Favorites',
      userId: userEmail,
      coverImageUrl: 'https://images.unsplash.com/photo-1513829096960-ef0251ee4100?auto=format&fit=crop&w=900&q=80',
      songIds: [],
      createdAt: new Date().toISOString()
    }
  ];

  if (!token) {
    return [];
  }

  const cacheKey = userEmail || 'authenticated-user';
  if (inFlightPlaylists.has(cacheKey)) {
    return inFlightPlaylists.get(cacheKey)!;
  }

  const reqPromise = (async (): Promise<Playlist[]> => {
    try {
      const url = `${API_BASE_URL}/api/playlists${userEmail ? `?userId=${encodeURIComponent(userEmail)}` : ''}`;
      const res = await fetch(url, {
        headers: getAuthHeaders(false),
        cache: 'no-store'
      });

      if (res.ok) {
        const list: Playlist[] = await res.json();
        if (Array.isArray(list)) {
          return list;
        }
      }
    } catch (error) {
      console.warn('Failed to fetch playlists from backend:', error);
    }
    return fallbackList;
  })().finally(() => {
    inFlightPlaylists.delete(cacheKey);
  });

  inFlightPlaylists.set(cacheKey, reqPromise);
  return reqPromise;
}

/**
 * GET http://localhost:8080/api/playlists/{id}
 */
export async function getPlaylistById(id: string): Promise<Playlist | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/playlists/${id}`, {
      headers: getAuthHeaders(false),
      cache: 'no-store'
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (error) {
    console.warn(`Failed to fetch playlist ${id} from backend:`, error);
  }

  const all = await getPlaylists();
  return all.find((p) => p.id === id) || null;
}

/**
 * POST http://localhost:8080/api/playlists
 * Sends JSON: { "name": name, "coverImageUrl": coverImageUrl, "userId": userEmail, "songIds": [] }
 */
export async function createPlaylist(name: string, coverImageUrl?: string, userId?: string): Promise<Playlist> {
  const userEmail = userId || getCurrentUserEmail();

  const payload = {
    name: name.trim(),
    coverImageUrl: coverImageUrl || undefined,
    userId: userEmail || undefined,
    songIds: []
  };

  try {
    const res = await fetch(`${API_BASE_URL}/api/playlists`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (error) {
    console.warn('Backend createPlaylist failed:', error);
  }

  // Local fallback
  return {
    id: `playlist-${Date.now()}`,
    name,
    userId: userEmail,
    coverImageUrl: coverImageUrl || 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=80',
    songIds: [],
    createdAt: new Date().toISOString()
  };
}

/**
 * POST http://localhost:8080/api/playlists/${playlistId}/songs
 * Sends JSON: { "songId": songId }
 */
export async function addSongToPlaylist(playlistId: string, songId: string): Promise<Playlist | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/songs`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify({ songId })
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (error) {
    console.warn(`Backend addSongToPlaylist failed for playlist ${playlistId}:`, error);
  }
  return null;
}

/**
 * DELETE http://localhost:8080/api/playlists/${playlistId}/songs/${songId}
 */
export async function removeSongFromPlaylist(playlistId: string, songId: string): Promise<Playlist | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}/songs/${songId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false)
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (error) {
    console.warn(`Backend removeSongFromPlaylist failed for playlist ${playlistId}:`, error);
  }
  return null;
}

/**
 * DELETE http://localhost:8080/api/playlists/${playlistId}
 */
export async function deletePlaylist(playlistId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/playlists/${playlistId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false)
    });

    if (res.ok) {
      return true;
    }
  } catch (error) {
    console.warn(`Backend deletePlaylist failed for playlist ${playlistId}:`, error);
  }
  return false;
}

"use client";

import { useState } from 'react';
import { X, Upload, Music, AlertCircle, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { uploadSong } from '@/services/musicApi';
import { useMusicStore } from '@/lib/store/useMusicStore';
import { Song, SubscriptionTier } from '@/types';

const GENRES = ['Bollywood', 'Romantic', 'Pop', 'Electronic', 'Indie', 'Jazz', 'Hip Hop', 'Rock', 'Acoustic', 'Classical'];

export default function UploadSongModal({
  isOpen,
  onClose,
  onUploaded
}: {
  isOpen: boolean;
  onClose: () => void;
  onUploaded?: (song: Song) => void;
}) {
  const { authUser } = useMusicStore();

  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('Bollywood');
  const [releaseYear, setReleaseYear] = useState(String(new Date().getFullYear()));
  const [accessTier, setAccessTier] = useState<SubscriptionTier>('FREE');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const userRole = authUser?.role || 'USER';
  const canUpload = userRole === 'ADMIN' || userRole === 'ARTIST';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !artist.trim()) {
      setError('Title and Artist are required.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('artist', artist.trim());
      if (album.trim()) formData.append('album', album.trim());
      if (genre.trim()) formData.append('genre', genre.trim());
      if (releaseYear.trim()) formData.append('releaseYear', releaseYear.trim());
      formData.append('accessTier', accessTier);
      if (audioFile) formData.append('audioFile', audioFile);

      const created = await uploadSong(formData);
      setSuccessMsg(`"${created.title}" uploaded successfully!`);
      if (onUploaded) onUploaded(created);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('musekit:song-uploaded', { detail: created }));
      }

      setTimeout(() => {
        setTitle('');
        setArtist('');
        setAlbum('');
        setAudioFile(null);
        setSuccessMsg(null);
        onClose();
      }, 900);
    } catch (err: any) {
      setError(err.message || 'Failed to upload song.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className='fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4'
      onClick={onClose}
    >
      <div
        className='w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl'
        onClick={(e) => e.stopPropagation()}
      >
        <div className='flex items-center justify-between border-b border-stone-100 pb-4 mb-4'>
          <div className='flex items-center gap-2.5'>
            <div className='h-9 w-9 rounded-xl bg-stone-900 text-white flex items-center justify-center'>
              <Upload size={17} />
            </div>
            <div>
              <h2 className='text-lg font-bold text-stone-900'>Upload Song</h2>
              <p className='text-xs text-stone-500'>Protected by Apache Ranger (ARTIST &amp; ADMIN only)</p>
            </div>
          </div>
          <button
            type='button'
            onClick={onClose}
            className='rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-800 transition'
          >
            <X size={18} />
          </button>
        </div>

        {!canUpload && (
          <div className='mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800'>
            <ShieldAlert className='w-4 h-4 shrink-0 mt-0.5 text-amber-600' />
            <span>
              Your current role is <strong>{userRole}</strong>. Apache Ranger only permits <strong>ARTIST</strong> or <strong>ADMIN</strong> roles to upload—submitting will return a 403 policy denial and log an audit event.
            </span>
          </div>
        )}

        {error && (
          <div className='mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700'>
            <AlertCircle className='w-4 h-4 shrink-0 mt-0.5 text-rose-600' />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className='mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 font-medium'>
            <CheckCircle2 className='w-4 h-4 shrink-0 text-emerald-600' />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className='space-y-3.5'>
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Title *</label>
              <input
                type='text'
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder='e.g. Midnight Echo'
                className='w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 focus:bg-white'
              />
            </div>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Artist *</label>
              <input
                type='text'
                required
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder='e.g. Arijit Singh'
                className='w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 focus:bg-white'
              />
            </div>
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Album</label>
              <input
                type='text'
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                placeholder='Single'
                className='w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 focus:bg-white'
              />
            </div>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Genre</label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className='w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 focus:bg-white'
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Release Year</label>
              <input
                type='number'
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                className='w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 focus:bg-white'
              />
            </div>
          </div>

          <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Access Tier</label>
              <select
                value={accessTier}
                onChange={(e) => setAccessTier(e.target.value as SubscriptionTier)}
                className='w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-500 focus:bg-white'
              >
                <option value='FREE'>FREE (All listeners)</option>
                <option value='PREMIUM'>PREMIUM (Subscribers only)</option>
              </select>
            </div>
            <div>
              <label className='block text-xs font-semibold text-stone-700 mb-1'>Audio (MP3)</label>
              <input
                type='file'
                accept='audio/*'
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                className='w-full text-xs text-stone-600 file:mr-2 file:rounded-lg file:border-0 file:bg-stone-200 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-stone-800 hover:file:bg-stone-300'
              />
            </div>
            <p className='text-[11px] text-stone-400 sm:col-span-2'>
              Default cover art is automatically attached to uploaded tracks.
            </p>
          </div>

          <div className='flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100'>
            <button
              type='button'
              onClick={onClose}
              className='px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 transition'
            >
              Cancel
            </button>
            <button
              type='submit'
              disabled={submitting}
              className='flex items-center gap-1.5 px-5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-black disabled:opacity-60 transition cursor-pointer'
            >
              <Music size={14} />
              <span>{submitting ? 'Uploading...' : 'Upload Song'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Play, 
  Pause, 
  SkipForward, 
  SkipBack, 
  FastForward, 
  Rewind, 
  FileAudio, 
  FolderOpen, 
  ListMusic, 
  Moon, 
  Sun,
  X,
  Plus,
  Music,
  Volume2,
  VolumeX
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { Track, PlaybackState } from './types';

export default function App() {
  const [playlist, setPlaylist] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [playbackState, setPlaybackState] = useState<PlaybackState>(PlaybackState.IDLE);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLearningMode, setIsLearningMode] = useState(false);
  const [skipInterval, setSkipInterval] = useState(5);
  const [volume, setVolume] = useState(0.7);
  const [isPlaylistVisible, setIsPlaylistVisible] = useState(true);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  
  // Remote click tracking
  const lastClickTime = useRef<number>(0);
  const clickCount = useRef<number>(0);
  const clickTimer = useRef<NodeJS.Timeout | null>(null);

  const currentTrack = currentIndex >= 0 ? playlist[currentIndex] : null;

  // Handle Audio Events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration);
    const handleEnded = () => handleNext();

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [currentIndex, playlist]);

  // Sync Playback State
  useEffect(() => {
    if (!audioRef.current) return;
    
    if (playbackState === PlaybackState.PLAYING) {
      audioRef.current.play().catch(console.error);
    } else {
      audioRef.current.pause();
    }
  }, [playbackState, currentIndex]);

  // Sync Volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const handlePlayPause = useCallback(() => {
    if (playlist.length === 0) return;
    if (currentIndex === -1) {
      setCurrentIndex(0);
      setPlaybackState(PlaybackState.PLAYING);
      return;
    }
    setPlaybackState(prev => prev === PlaybackState.PLAYING ? PlaybackState.PAUSED : PlaybackState.PLAYING);
  }, [playlist.length, currentIndex]);

  const handleNext = useCallback(() => {
    if (playlist.length === 0) return;
    setCurrentIndex(prev => (prev + 1) % playlist.length);
    setPlaybackState(PlaybackState.PLAYING);
  }, [playlist.length]);

  const handlePrev = useCallback(() => {
    if (playlist.length === 0) return;
    setCurrentIndex(prev => (prev - 1 + playlist.length) % playlist.length);
    setPlaybackState(PlaybackState.PLAYING);
  }, [playlist.length]);

  const handleSeek = useCallback((seconds: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, Math.min(audioRef.current.duration, audioRef.current.currentTime + seconds));
  }, []);

  // Ring Remote Logic
  // Single Click: Seek skip (e.g. +10s)
  // Double Click: Track skip
  // Long Press or specific key: Play/Pause
  // We'll map these to keyboard events for simulation
  const handleRemoteAction = useCallback((type: 'single' | 'double') => {
    if (type === 'single') {
      handleSeek(skipInterval); // Use user-defined skip interval
    } else if (type === 'double') {
      handleNext(); // Next track on double click
    }
  }, [handleSeek, handleNext, skipInterval]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Space for Play/Pause
      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayPause();
        return;
      }

      // Simulate Ring Remote with 'Enter' or 'MediaPlayPause'
      if (e.code === 'Enter' || e.code === 'KeyR') {
        const now = Date.now();
        if (now - lastClickTime.current < 300) {
          // Double Click detected
          if (clickTimer.current) clearTimeout(clickTimer.current);
          handleRemoteAction('double');
          clickCount.current = 0;
        } else {
          // Potential Single Click
          clickCount.current = 1;
          clickTimer.current = setTimeout(() => {
            if (clickCount.current === 1) {
              handleRemoteAction('single');
            }
            clickCount.current = 0;
          }, 300);
        }
        lastClickTime.current = now;
      }

      // Learning Mode Toggle
      if (e.code === 'KeyL') {
        setIsLearningMode(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlayPause, handleRemoteAction]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    addFilesToPlaylist(files);
  };

  const addFilesToPlaylist = (files: File[]) => {
    const newTracks: Track[] = files
      .filter(file => file.type.startsWith('audio/'))
      .map(file => ({
        id: Math.random().toString(36).substr(2, 9),
        name: file.name,
        url: URL.createObjectURL(file),
        file: file
      }));
    
    setPlaylist(prev => [...prev, ...newTracks]);
    if (currentIndex === -1 && newTracks.length > 0) {
      setCurrentIndex(0);
    }
  };

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const removeTrack = (index: number) => {
    const newPlaylist = [...playlist];
    newPlaylist.splice(index, 1);
    setPlaylist(newPlaylist);
    
    if (index === currentIndex) {
      if (newPlaylist.length === 0) {
        setCurrentIndex(-1);
        setPlaybackState(PlaybackState.IDLE);
      } else {
        setCurrentIndex(prev => prev % newPlaylist.length);
      }
    } else if (index < currentIndex) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  return (
    <div className={cn(
      "min-h-screen transition-colors duration-500 flex flex-col items-center p-4 py-4 overflow-hidden",
      isLearningMode ? "bg-black" : "bg-[#121212]"
    )}>
      <audio ref={audioRef} src={currentTrack?.url} />

      {/* Learning Mode Overlay */}
      <AnimatePresence>
        {isLearningMode && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsLearningMode(false)}
            className="fixed inset-0 z-50 bg-black flex items-center justify-center cursor-pointer"
          >
            <div className="text-zinc-800 text-xs font-mono animate-pulse">
              Learning Mode Active - Tap anywhere to exit
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full max-w-[340px] flex flex-col gap-3 h-full max-h-[95vh]">
        {/* Header & Persistent Selection Menu */}
        <div className="flex flex-col gap-3 px-2 shrink-0">
          <div className="flex justify-between items-center">
            <h1 className="text-xl font-bold text-white tracking-tight">Audio Player</h1>
            <div className="flex gap-2">
              <button 
                onClick={() => setIsPlaylistVisible(!isPlaylistVisible)}
                className={cn(
                  "p-2 rounded-full transition-colors",
                  isPlaylistVisible ? "bg-indigo-500 text-white" : "bg-zinc-800 text-zinc-400 hover:text-white"
                )}
                title="Toggle Playlist"
              >
                <ListMusic size={18} />
              </button>
              <button 
                onClick={() => setIsLearningMode(true)}
                className="p-2 rounded-full bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
                title="Learning Mode (L)"
              >
                <Moon size={18} />
              </button>
            </div>
          </div>
          
          <div className="flex gap-2">
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/20 transition-colors text-[10px] font-bold uppercase tracking-wider"
            >
              <FileAudio size={14} />
              Files
            </button>
            <button 
              onClick={() => folderInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-400 hover:bg-zinc-700 transition-colors text-[10px] font-bold uppercase tracking-wider"
            >
              <FolderOpen size={14} />
              Folder
            </button>
          </div>
        </div>

        {/* Playlist Accordion (Moved here) */}
        <AnimatePresence>
          {isPlaylistVisible && (
            <motion.div 
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              className="px-2 overflow-hidden shrink-0"
            >
              <div className="android-card overflow-hidden flex flex-col max-h-[220px] border border-zinc-800">
                <div className="p-2.5 border-b border-zinc-800 flex items-center justify-between text-zinc-400 shrink-0 bg-zinc-900/50">
                  <div className="flex items-center gap-2">
                    <ListMusic size={14} />
                    <span className="text-[9px] font-semibold uppercase tracking-wider">Playlist ({playlist.length})</span>
                  </div>
                </div>
                <div className="overflow-y-auto no-scrollbar flex-1 bg-zinc-900/20">
                  {playlist.length === 0 ? (
                    <div className="p-6 text-center flex flex-col items-center gap-2">
                      <Music size={16} className="text-zinc-700" />
                      <p className="text-zinc-600 text-[10px]">Playlist is empty</p>
                    </div>
                  ) : (
                    playlist.map((track, index) => (
                      <div 
                        key={track.id}
                        className={cn(
                          "group flex items-center gap-2.5 p-2.5 hover:bg-white/5 transition-colors cursor-pointer border-b border-zinc-800/50 last:border-0",
                          currentIndex === index && "bg-indigo-500/10"
                        )}
                        onClick={() => {
                          setCurrentIndex(index);
                          setPlaybackState(PlaybackState.PLAYING);
                        }}
                      >
                        <div className={cn(
                          "w-5 h-5 rounded flex items-center justify-center text-[8px] font-mono shrink-0",
                          currentIndex === index ? "bg-indigo-500 text-white" : "bg-zinc-800 text-zinc-500"
                        )}>
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            "text-[11px] truncate",
                            currentIndex === index ? "text-indigo-400 font-medium" : "text-zinc-300"
                          )}>
                            {track.name}
                          </p>
                        </div>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            removeTrack(index);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-zinc-600 hover:text-red-400 transition-all"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Now Playing Card */}
        <motion.div 
          layout
          className={cn(
            "android-card p-6 flex flex-col items-center gap-4 transition-all shrink-0",
            !currentTrack && "cursor-pointer hover:bg-zinc-800/50 border-2 border-dashed border-transparent hover:border-indigo-500/30"
          )}
          onClick={() => !currentTrack && fileInputRef.current?.click()}
        >
          <div className={cn(
            "w-32 h-32 rounded-2xl flex items-center justify-center shadow-xl transition-all duration-500",
            currentTrack 
              ? "bg-gradient-to-br from-indigo-500 to-purple-600" 
              : "bg-zinc-800 border-2 border-dashed border-zinc-700"
          )}>
            {currentTrack ? (
              <Music size={48} className="text-white/80" />
            ) : (
              <Plus size={40} className="text-zinc-600 group-hover:text-indigo-400" />
            )}
          </div>

          <div className="text-center w-full">
            <h2 className="text-lg font-semibold text-white truncate px-2">
              {currentTrack?.name || "No Track Selected"}
            </h2>
            <p className={cn(
              "text-xs mt-0.5 transition-colors",
              !currentTrack ? "text-indigo-400 font-medium animate-pulse" : "text-zinc-500"
            )}>
              {playlist.length > 0 ? `Track ${currentIndex + 1} of ${playlist.length}` : "Tap to add music"}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="w-full space-y-1.5">
            <div className="relative w-full h-1 bg-zinc-800 rounded-full overflow-hidden">
              <motion.div 
                className="absolute top-0 left-0 h-full bg-indigo-500"
                style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] font-mono text-zinc-500">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col items-center gap-4 w-full">
            {/* Volume & Skip Interval Sliders */}
            <div className="w-full space-y-3 px-1">
              {/* Volume Slider */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1.5">
                    {volume === 0 ? <VolumeX size={12} className="text-zinc-500" /> : <Volume2 size={12} className="text-zinc-500" />}
                    <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Volume</span>
                  </div>
                  <span className="text-[9px] font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-full">{Math.round(volume * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="1" 
                  step="0.01"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-full h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-indigo-500"
                />
              </div>

              {/* Skip Interval Slider */}
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Skip Interval</span>
                  <span className="text-[9px] font-mono text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-full">{skipInterval}s</span>
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="10" 
                  step="1"
                  value={skipInterval}
                  onChange={(e) => setSkipInterval(parseInt(e.target.value))}
                  className="w-full h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between w-full px-2">
              <button onClick={() => handleSeek(-skipInterval)} className="p-1.5 text-zinc-400 hover:text-white transition-colors">
                <Rewind size={20} />
              </button>
              <button onClick={handlePrev} className="p-1.5 text-zinc-400 hover:text-white transition-colors">
                <SkipBack size={24} />
              </button>
              
              <button 
                onClick={handlePlayPause}
                className="w-12 h-12 rounded-full bg-indigo-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20 hover:scale-105 active:scale-95 transition-transform"
              >
                {playbackState === PlaybackState.PLAYING ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
              </button>

              <button onClick={handleNext} className="p-1.5 text-zinc-400 hover:text-white transition-colors">
                <SkipForward size={24} />
              </button>
              <button onClick={() => handleSeek(skipInterval)} className="p-1.5 text-zinc-400 hover:text-white transition-colors">
                <FastForward size={20} />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Playlist Section (Hidden inputs) */}
        <div className="hidden">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            multiple 
            accept="audio/*" 
          />
          <input 
            type="file" 
            ref={folderInputRef} 
            onChange={handleFileSelect} 
            //@ts-ignore
            webkitdirectory="" 
            directory="" 
            multiple 
          />
        </div>

        {/* Remote Info */}
        <div className="px-3 py-1.5 rounded-xl bg-indigo-500/5 border border-indigo-500/10 shrink-0">
          <p className="text-[8px] text-indigo-400/60 font-mono uppercase tracking-widest text-center">
            [Space] Play • [Enter] Skip • [L] Learn
          </p>
        </div>
      </div>
    </div>
  );
}

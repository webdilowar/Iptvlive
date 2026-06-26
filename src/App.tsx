import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  Tv, 
  Activity, 
  Wifi, 
  Heart, 
  Globe,
  ChevronDown,
  ChevronUp,
  Settings,
  ListFilter
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import IPTVPlayer from "./components/IPTVPlayer";
import ChannelList from "./components/ChannelList";
import PlaylistSelector from "./components/PlaylistSelector";
import { IPTVChannel, PlaylistInfo } from "./types";

const DEFAULT_PLAYLIST_URL = "https://github.com/HasanC14/FIFA-LiveTV";

export default function App() {
  // Playlists and Channel States
  const [playlistUrl, setPlaylistUrl] = useState<string>(() => {
    return localStorage.getItem("iptv_playlist_url") || DEFAULT_PLAYLIST_URL;
  });
  const [playlist, setPlaylist] = useState<PlaylistInfo | null>(null);
  const [activeChannel, setActiveChannel] = useState<IPTVChannel | null>(null);
  
  // App States
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOfflineFile, setIsOfflineFile] = useState(false);
  const [showSources, setShowSources] = useState(false); // Collapsed by default for a simple layout

  // User Preferences
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("iptv_favorites");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Save favorites to LocalStorage
  useEffect(() => {
    localStorage.setItem("iptv_favorites", JSON.stringify(favorites));
  }, [favorites]);

  // Load Playlist Function
  const loadPlaylistFromUrl = async (url: string) => {
    setIsLoading(true);
    setError(null);
    setIsOfflineFile(false);

    try {
      const response = await fetch(`/api/playlist?url=${encodeURIComponent(url)}`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || `Server responded with status ${response.status}`);
      }

      // Unique Categories
      const categoriesSet = new Set<string>();
      data.channels.forEach((ch: IPTVChannel) => {
        if (ch.group) {
          categoriesSet.add(ch.group);
        }
      });
      const categories = Array.from(categoriesSet).sort();

      const playlistData: PlaylistInfo = {
        url: url,
        resolvedUrl: data.resolvedUrl,
        totalChannels: data.totalChannels,
        channels: data.channels,
        categories: categories,
      };

      setPlaylist(playlistData);
      setPlaylistUrl(url);
      localStorage.setItem("iptv_playlist_url", url);

      // Restore last watched channel if it exists in the new playlist, otherwise pick first
      const lastWatchedId = localStorage.getItem("iptv_last_channel_id");
      const matched = data.channels.find((c: IPTVChannel) => c.id === lastWatchedId);
      
      if (matched) {
        setActiveChannel(matched);
      } else if (data.channels.length > 0) {
        setActiveChannel(data.channels[0]);
      } else {
        setActiveChannel(null);
      }

      // Close sources accordion on successful remote load to keep UI uncluttered
      setShowSources(false);

    } catch (err: any) {
      console.error("Error loading playlist:", err);
      setError(err.message || "Failed to parse M3U playlist. Please check your URL/Internet connection.");
    } finally {
      setIsLoading(false);
    }
  };

  // Load local file content
  const loadLocalPlaylist = (fileName: string, content: string) => {
    setIsOfflineFile(true);
    setError(null);
    setPlaylistUrl(`local://${fileName}`);

    // Simple Client-side parser for uploaded files
    const lines = content.split(/\r?\n/);
    const channels: IPTVChannel[] = [];
    let currentChannel: Partial<IPTVChannel> | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith("#EXTINF:")) {
        currentChannel = {};
        
        const idMatch = line.match(/tvg-id="([^"]+)"/) || line.match(/tvg-id='([^']+)'/);
        currentChannel.id = idMatch ? idMatch[1] : "";

        const logoMatch = line.match(/tvg-logo="([^"]+)"/) || line.match(/tvg-logo='([^']+)'/);
        currentChannel.logo = logoMatch ? logoMatch[1] : "";

        const groupMatch = line.match(/group-title="([^"]+)"/) || line.match(/group-title='([^']+)'/);
        currentChannel.group = groupMatch ? groupMatch[1] : "Uploaded List";

        const nameMatch = line.match(/tvg-name="([^"]+)"/) || line.match(/tvg-name='([^']+)'/);
        let name = nameMatch ? nameMatch[1] : "";

        if (!name) {
          const commaIndex = line.lastIndexOf(",");
          if (commaIndex !== -1) {
            name = line.substring(commaIndex + 1).trim();
          }
        }
        currentChannel.name = name || "Local Channel";
      } else if (line.startsWith("#")) {
        // ignore other EXTM3U tags
      } else {
        if (currentChannel) {
          currentChannel.url = line;
          if (!currentChannel.id) {
            currentChannel.id = `${currentChannel.name.replace(/\s+/g, "-").toLowerCase()}-${channels.length}`;
          }
          channels.push(currentChannel as IPTVChannel);
          currentChannel = null;
        }
      }
    }

    const categoriesSet = new Set<string>();
    channels.forEach((ch) => {
      if (ch.group) {
        categoriesSet.add(ch.group);
      }
    });
    const categories = Array.from(categoriesSet).sort();

    const playlistData: PlaylistInfo = {
      url: `local://${fileName}`,
      resolvedUrl: `local://${fileName}`,
      totalChannels: channels.length,
      channels: channels,
      categories: categories,
    };

    setPlaylist(playlistData);
    if (channels.length > 0) {
      setActiveChannel(channels[0]);
    } else {
      setActiveChannel(null);
    }

    // Close sources accordion on successful upload
    setShowSources(false);
  };

  // Initial load
  useEffect(() => {
    loadPlaylistFromUrl(playlistUrl);
  }, []);

  // Update active channel and cache to localStorage
  const handleSelectChannel = (channel: IPTVChannel) => {
    setActiveChannel(channel);
    localStorage.setItem("iptv_last_channel_id", channel.id);
    
    // Smoothly scroll window back to top so player is in view
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Toggle favorite status
  const handleToggleFavorite = (channelId: string) => {
    setFavorites(prev => {
      if (prev.includes(channelId)) {
        return prev.filter(id => id !== channelId);
      } else {
        return [...prev, channelId];
      }
    });
  };

  // Prev / Next channel shortcuts inside playlist
  const currentChannelIndex = useMemo(() => {
    if (!playlist || !activeChannel) return -1;
    return playlist.channels.findIndex(c => c.id === activeChannel.id);
  }, [playlist, activeChannel]);

  const handlePrevChannel = () => {
    if (!playlist || currentChannelIndex <= 0) return;
    handleSelectChannel(playlist.channels[currentChannelIndex - 1]);
  };

  const handleNextChannel = () => {
    if (!playlist || currentChannelIndex === -1 || currentChannelIndex >= playlist.channels.length - 1) return;
    handleSelectChannel(playlist.channels[currentChannelIndex + 1]);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans overflow-x-hidden antialiased">
      {/* Background Accents */}
      <div className="absolute top-0 left-1/3 w-[500px] h-[500px] bg-teal-500/5 rounded-full blur-[130px] pointer-events-none -translate-y-1/2" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none translate-y-1/2" />

      {/* STICKY TOP CONTAINER: Video Player & Header Panel */}
      <div className="sticky top-0 z-40 bg-neutral-950/95 backdrop-blur-lg border-b border-neutral-900/80 shadow-2xl pb-4">
        <header className="px-4 lg:px-8 py-3.5 border-b border-neutral-900/60">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 p-2 flex items-center justify-center text-black shadow-lg shadow-teal-500/20">
                <Tv className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-extrabold text-white text-base tracking-tight leading-none">FIFA IPTV</h1>
                  <span className="text-[9px] font-bold bg-teal-500/10 text-teal-300 border border-teal-500/20 px-1.5 py-0.5 rounded-full leading-none">
                    Live
                  </span>
                </div>
              </div>
            </div>

            {/* Quick stats and toggle button */}
            <div className="flex items-center gap-3.5">
              <button
                onClick={() => setShowSources(!showSources)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer select-none ${
                  showSources 
                    ? "bg-teal-500 text-black border-teal-500" 
                    : "bg-neutral-900/80 hover:bg-neutral-850 text-neutral-300 border-neutral-800"
                }`}
              >
                <Settings className={`w-3.5 h-3.5 ${showSources ? "animate-spin" : ""}`} />
                <span>Configure Sources</span>
                {showSources ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              
              <div className="hidden sm:flex items-center gap-2 bg-neutral-900/80 border border-neutral-850 rounded-xl px-3 py-1.5 text-[11px] font-bold text-neutral-400">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>{playlist ? `${playlist.totalChannels} Live Streams` : "Connecting..."}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Collapsible Playlist Selector Source (Under Header, Sticky) */}
        <AnimatePresence>
          {showSources && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden bg-neutral-900/40 border-b border-neutral-900/80"
            >
              <div className="max-w-7xl mx-auto p-4 lg:p-6">
                <PlaylistSelector
                  currentPlaylistUrl={playlistUrl}
                  onLoadPlaylistUrl={loadPlaylistFromUrl}
                  onLoadLocalPlaylist={loadLocalPlaylist}
                  isLoading={isLoading}
                  error={error}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The Video Player Area */}
        <div className="max-w-7xl mx-auto px-4 lg:px-8 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Player */}
            <div className="lg:col-span-8">
              <IPTVPlayer
                channel={activeChannel}
                onPrevChannel={handlePrevChannel}
                onNextChannel={handleNextChannel}
                hasPrev={playlist ? currentChannelIndex > 0 : false}
                hasNext={playlist ? currentChannelIndex !== -1 && currentChannelIndex < playlist.channels.length - 1 : false}
              />
            </div>

            {/* Active Channel Details (Right Side on large screen, below on mobile) */}
            <div className="lg:col-span-4 h-full flex flex-col justify-center bg-neutral-900/25 border border-neutral-800/40 rounded-2xl p-4">
              {activeChannel ? (
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-center gap-3.5">
                    {activeChannel.logo ? (
                      <img
                        src={activeChannel.logo}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 object-contain rounded-xl bg-black/60 p-1.5 border border-neutral-800"
                        onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-neutral-950 border border-neutral-850 flex items-center justify-center text-neutral-500">
                        <Tv className="w-5 h-5" />
                      </div>
                    )}
                    <div className="overflow-hidden flex-1">
                      <span className="text-[10px] font-bold text-teal-400 uppercase tracking-widest block mb-0.5">
                        {activeChannel.group || "Broadcasting Now"}
                      </span>
                      <h3 className="font-extrabold text-white text-base leading-snug truncate">
                        {activeChannel.name}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-black/40 px-3 py-2 rounded-xl border border-neutral-900">
                    <span className="text-[11px] font-bold text-neutral-400">Stream status:</span>
                    <span className="flex items-center gap-1 text-[11px] font-extrabold text-emerald-400">
                      <Wifi className="w-3.5 h-3.5 animate-pulse" />
                      ONLINE (HLS)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleFavorite(activeChannel.id)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                        favorites.includes(activeChannel.id)
                          ? "bg-rose-950/30 border-rose-500/30 text-rose-300"
                          : "bg-neutral-950 hover:bg-neutral-900 text-neutral-400 border-neutral-850"
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${favorites.includes(activeChannel.id) ? "fill-rose-500 text-rose-500" : ""}`} />
                      <span>{favorites.includes(activeChannel.id) ? "Favorited" : "Add to Favorites"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-6 text-neutral-500">
                  <Tv className="w-8 h-8 mb-2 animate-pulse text-neutral-600" />
                  <p className="text-xs font-semibold">Select a live match stream from the channels grid below to start watching.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CHANNELS GRID SECTION (Scrolls below the sticky player area) */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 lg:p-8 z-10">
        <section aria-label="Available Channels Grid" className="flex flex-col gap-6">
          <ChannelList
            channels={playlist ? playlist.channels : []}
            categories={playlist ? playlist.categories : []}
            activeChannel={activeChannel}
            onSelectChannel={handleSelectChannel}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
          />
        </section>
      </main>

      {/* Bottom Footer */}
      <footer className="mt-auto border-t border-neutral-900 bg-neutral-950 py-5 px-4 text-center text-neutral-500 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="font-bold text-neutral-400">IPTV Web Player</p>
            <p className="text-[10px] text-neutral-500 mt-1">High-performance responsive streaming web app. Fast buffering & layout acceleration.</p>
          </div>
          <div className="flex gap-4 text-xs font-semibold text-neutral-400">
            <button
              onClick={() => {
                if (playlistUrl !== DEFAULT_PLAYLIST_URL) {
                  loadPlaylistFromUrl(DEFAULT_PLAYLIST_URL);
                }
              }}
              className="text-[11px] text-neutral-500 hover:text-teal-400 transition-colors bg-neutral-900 px-3 py-1.5 rounded-lg border border-neutral-850"
            >
              Reset to FIFA Feed
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

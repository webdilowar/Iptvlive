import React, { useState, useRef } from "react";
import { 
  Link, 
  Upload, 
  Play, 
  Tv, 
  CheckCircle2, 
  Loader2, 
  AlertCircle, 
  Database,
  Radio,
  FileCode
} from "lucide-react";

interface PlaylistSelectorProps {
  currentPlaylistUrl: string;
  onLoadPlaylistUrl: (url: string) => Promise<void>;
  onLoadLocalPlaylist: (name: string, content: string) => void;
  isLoading: boolean;
  error: string | null;
}

export default function PlaylistSelector({
  currentPlaylistUrl,
  onLoadPlaylistUrl,
  onLoadLocalPlaylist,
  isLoading,
  error,
}: PlaylistSelectorProps) {
  const [url, setUrl] = useState(currentPlaylistUrl);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const presets = [
    {
      name: "FIFA LiveTV (HasanC14)",
      description: "Live football matches, FIFA channels, and football broadcasts",
      url: "https://github.com/HasanC14/FIFA-LiveTV",
      badge: "Requested Playlist",
      badgeColor: "bg-teal-950/60 border-teal-850 text-teal-300",
    },
    {
      name: "Global IPTV (Sample News & Sports)",
      description: "Collection of international news, sports, and documentaries",
      url: "https://iptv-org.github.io/iptv/categories/news.m3u",
      badge: "Public Sample",
      badgeColor: "bg-indigo-950/60 border-indigo-900 text-indigo-300",
    }
  ];

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      onLoadPlaylistUrl(url.trim());
    }
  };

  const handlePresetSelect = (presetUrl: string) => {
    setUrl(presetUrl);
    onLoadPlaylistUrl(presetUrl);
  };

  // Local File Upload / FileReader logic
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const processFile = (file: File) => {
    if (!file.name.endsWith(".m3u") && !file.name.endsWith(".m3u8") && !file.name.endsWith(".txt")) {
      alert("Invalid file format. Please upload an M3U or M3U8 playlist file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content.includes("#EXTM3U")) {
        onLoadLocalPlaylist(file.name, content);
      } else {
        alert("The uploaded file is missing the required #EXTM3U header.");
      }
    };
    reader.readAsText(file);
  };

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div id="playlist-selector-panel" className="bg-neutral-900/60 backdrop-blur-xl border border-neutral-800 rounded-2xl p-5 flex flex-col gap-5 shadow-xl">
      
      {/* Panel title */}
      <div>
        <h3 className="font-bold text-white text-base flex items-center gap-2 mb-1">
          <Database className="w-5 h-5 text-teal-400" />
          Playlist Sources
        </h3>
        <p className="text-xs text-neutral-400">
          Load an IPTV playlist by providing an M3U link, selecting a preset, or dragging in a local file.
        </p>
      </div>

      {/* URL Submission Form */}
      <form onSubmit={handleSubmitUrl} id="playlist-url-form" className="flex flex-col gap-2">
        <label htmlFor="playlist-url-input" className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block px-1">
          Remote M3U / M3U8 Playlist URL
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
              <Link className="w-4 h-4" />
            </span>
            <input
              id="playlist-url-input"
              type="url"
              placeholder="https://example.com/playlist.m3u"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-neutral-950/80 border border-neutral-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-neutral-200 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all"
            />
          </div>
          <button
            id="load-url-btn"
            type="submit"
            disabled={isLoading || !url.trim()}
            className="bg-teal-500 hover:bg-teal-400 text-black px-5 py-2.5 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-1.5 shadow-md shadow-teal-500/10 disabled:opacity-40 disabled:cursor-not-allowed select-none shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            Load
          </button>
        </div>
      </form>

      {/* Quick Presets / Playlists */}
      <div id="presets-container" className="flex flex-col gap-2.5">
        <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block px-1">
          Curated Presets
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {presets.map((preset) => {
            const isCurrentlyActive = currentPlaylistUrl === preset.url;
            return (
              <button
                key={`preset-${preset.name}`}
                id={`preset-btn-${preset.name.replace(/\s+/g, "-").toLowerCase()}`}
                type="button"
                onClick={() => handlePresetSelect(preset.url)}
                disabled={isLoading}
                className={`group text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between items-start gap-1.5 select-none relative overflow-hidden shrink-0 cursor-pointer ${
                  isCurrentlyActive
                    ? "bg-teal-500/10 border-teal-500/30 text-teal-300"
                    : "bg-neutral-950/50 border-neutral-800 hover:bg-neutral-850 hover:border-neutral-700/80 text-neutral-400 hover:text-white"
                }`}
              >
                {/* Visual Accent */}
                {isCurrentlyActive && (
                  <div className="absolute top-0 right-0 h-1.5 w-1.5 bg-teal-400 rounded-bl-full" />
                )}

                <div className="w-full">
                  <div className="flex justify-between items-start gap-2 mb-1 w-full">
                    <span className="text-xs font-bold leading-normal truncate group-hover:text-teal-300 transition-colors">
                      {preset.name}
                    </span>
                    <span className={`text-[8px] font-bold border rounded px-1.5 py-0.5 whitespace-nowrap leading-none ${preset.badgeColor}`}>
                      {preset.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 leading-normal line-clamp-1 group-hover:text-neutral-400 transition-colors">
                    {preset.description}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 mt-1 text-[10px] font-semibold text-teal-500 group-hover:translate-x-1 transition-transform">
                  <span>Connect source</span>
                  <Play className="w-2.5 h-2.5 fill-current" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* File Drag & Drop Upload Zone */}
      <div id="file-dropzone-container" className="flex flex-col gap-2">
        <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block px-1">
          Local Playlist File
        </span>
        <div
          id="file-dropzone"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={triggerFileInput}
          className={`border border-dashed rounded-xl p-5 text-center flex flex-col items-center justify-center gap-2.5 cursor-pointer transition-all select-none ${
            dragActive
              ? "bg-teal-500/5 border-teal-400 text-teal-300 scale-[0.99]"
              : "bg-neutral-950/20 border-neutral-800 hover:bg-neutral-950/40 hover:border-neutral-750 text-neutral-400 hover:text-neutral-300"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".m3u,.m3u8,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-10 h-10 rounded-full bg-neutral-950/80 border border-neutral-800/80 flex items-center justify-center text-neutral-500 group-hover:text-neutral-400">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-neutral-300">
              Drag & drop .m3u file here
            </p>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              or click to browse from device (parsed fully offline)
            </p>
          </div>
        </div>
      </div>

      {/* Status Indicators (Errors or Success feedback) */}
      {error && (
        <div id="playlist-status-error" className="p-3 bg-red-950/30 border border-red-900/60 rounded-xl flex items-start gap-2.5 text-red-400 animate-fadeIn">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <h4 className="text-xs font-bold mb-0.5">Failed to Connect Source</h4>
            <p className="text-[11px] leading-normal text-red-300/90">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

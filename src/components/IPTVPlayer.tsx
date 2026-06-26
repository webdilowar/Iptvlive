import React, { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Minimize2, 
  RefreshCw, 
  Loader2, 
  Maximize, 
  ChevronLeft, 
  ChevronRight,
  Tv,
  Radio,
  Clock,
  ExternalLink,
  Info
} from "lucide-react";
import { IPTVChannel } from "../types";

interface IPTVPlayerProps {
  channel: IPTVChannel | null;
  onPrevChannel?: () => void;
  onNextChannel?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
}

export default function IPTVPlayer({
  channel,
  onPrevChannel,
  onNextChannel,
  hasPrev = false,
  hasNext = false,
}: IPTVPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  // States
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState<string | null>(null);
  const [showControls, setShowControls] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [qualities, setQualities] = useState<{ id: number; height: number; bitrate: number }[]>([]);
  const [currentQuality, setCurrentQuality] = useState<number>(-1); // -1 = Auto
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  // Hide controls after 3 seconds of inactivity
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const resetControlsTimeout = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
        setShowQualityMenu(false);
      }
    }, 3500);
  };

  useEffect(() => {
    const handleMouseMove = () => resetControlsTimeout();
    const handleMouseLeave = () => {
      if (isPlaying) {
        setShowControls(false);
        setShowQualityMenu(false);
      }
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("mousemove", handleMouseMove);
      container.addEventListener("mouseleave", handleMouseLeave);
    }

    resetControlsTimeout();

    return () => {
      if (container) {
        container.removeEventListener("mousemove", handleMouseMove);
        container.removeEventListener("mouseleave", handleMouseLeave);
      }
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [isPlaying]);

  // Load stream whenever channel changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !channel) return;

    // Reset state
    setHasError(null);
    setIsLoading(true);
    setIsPlaying(false);
    setQualities([]);
    setCurrentQuality(-1);

    const streamUrl = channel.url;

    // Clean up previous HLS instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        maxBufferSize: 30 * 1024 * 1024, // 30MB
        maxBufferLength: 15,
        lowLatencyMode: true,
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
        setIsLoading(false);
        // Play video
        video.play().then(() => {
          setIsPlaying(true);
        }).catch((err) => {
          console.warn("Autoplay was blocked or interrupted:", err);
        });

        // Parse qualities
        if (hls.levels && hls.levels.length > 0) {
          const parsedQualities = hls.levels.map((level, idx) => ({
            id: idx,
            height: level.height,
            bitrate: level.bitrate,
          }));
          setQualities(parsedQualities);
        }
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
        setCurrentQuality(hls.currentLevel);
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error("HLS error:", data);
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.log("Fatal network error encountered, trying to recover...");
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log("Fatal media error encountered, trying to recover...");
              hls.recoverMediaError();
              break;
            default:
              setIsLoading(false);
              setHasError("Unable to play this stream. The channel may be offline or link expired.");
              if (hlsRef.current) {
                hlsRef.current.destroy();
              }
              break;
          }
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Native HLS (for Safari)
      video.src = streamUrl;
      video.addEventListener("loadedmetadata", () => {
        setIsLoading(false);
        video.play().then(() => {
          setIsPlaying(true);
        }).catch((err) => {
          console.warn("Safari native autoplay blocked:", err);
        });
      });

      video.addEventListener("error", (e) => {
        setIsLoading(false);
        setHasError("Unable to load channel stream. It might be offline or unsupported by your browser.");
      });
    } else {
      setIsLoading(false);
      setHasError("Your browser does not support HLS (.m3u8) streaming. Please try Chrome, Firefox, or Safari.");
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [channel]);

  // Handle play/pause
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play().then(() => {
        setIsPlaying(true);
      }).catch((err) => {
        console.error("Error playing video:", err);
      });
    }
    resetControlsTimeout();
  };

  // Handle volume change
  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    setVolume(value);
    const video = videoRef.current;
    if (video) {
      video.volume = value;
      video.muted = value === 0;
      setIsMuted(value === 0);
    }
    resetControlsTimeout();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;

    const nextMute = !isMuted;
    setIsMuted(nextMute);
    video.muted = nextMute;
    if (!nextMute && volume === 0) {
      setVolume(0.5);
      video.volume = 0.5;
    }
    resetControlsTimeout();
  };

  // Handle Fullscreen
  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!isFullscreen) {
      if (container.requestFullscreen) {
        container.requestFullscreen();
      } else if ((container as any).webkitRequestFullscreen) {
        (container as any).webkitRequestFullscreen();
      } else if ((container as any).msRequestFullscreen) {
        (container as any).msRequestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
      setIsFullscreen(false);
    }
    resetControlsTimeout();
  };

  // Keep fullscreen state in sync with actual window fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      setIsFullscreen(isCurrentlyFullscreen);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  const changeQuality = (levelId: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelId;
      setCurrentQuality(levelId);
      setShowQualityMenu(false);
    }
  };

  const handleRetry = () => {
    if (!channel) return;
    setHasError(null);
    setIsLoading(true);
    const video = videoRef.current;
    if (video && hlsRef.current) {
      hlsRef.current.destroy();
    }
    // Re-trigger the loading useEffect by updating stream
    const tempChannel = { ...channel };
    // Triggering reload by resetting source
    if (video) {
      video.src = "";
    }
    // Let the main loading effect restart
    setTimeout(() => {
      if (video) {
        const streamUrl = tempChannel.url;
        if (Hls.isSupported()) {
          const hls = new Hls();
          hlsRef.current = hls;
          hls.loadSource(streamUrl);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            setIsLoading(false);
            video.play().then(() => setIsPlaying(true));
          });
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = streamUrl;
        }
      }
    }, 100);
  };

  return (
    <div 
      id="iptv-player-container"
      ref={containerRef}
      className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden group/player shadow-2xl border border-neutral-800 flex items-center justify-center select-none"
    >
      {/* Actual HTML5 Video Tag */}
      {channel && (
        <video
          ref={videoRef}
          id="iptv-html5-video"
          className="w-full h-full object-contain cursor-pointer"
          onClick={togglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={() => {
            if (videoRef.current) {
              setCurrentTime(videoRef.current.currentTime);
            }
          }}
          playsInline
        />
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div id="player-loading-overlay" className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-3 z-10">
          <Loader2 className="w-12 h-12 text-teal-400 animate-spin" />
          <span className="text-sm font-medium text-neutral-300">Establishing secure connection...</span>
        </div>
      )}

      {/* No Channel Selected State */}
      {!channel && (
        <div id="player-no-channel-overlay" className="absolute inset-0 bg-neutral-950/90 flex flex-col items-center justify-center text-center p-6 gap-4 z-10 border border-neutral-800">
          <div className="w-16 h-16 rounded-full bg-teal-500/10 flex items-center justify-center border border-teal-500/20 text-teal-400">
            <Tv className="w-8 h-8" />
          </div>
          <div className="max-w-md">
            <h3 className="text-xl font-bold text-white mb-2">No Channel Playing</h3>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Select a channel from the sidebar playlist or paste your custom M3U/M3U8 stream to begin watching live matches and broadcasts.
            </p>
          </div>
        </div>
      )}

      {/* Error Overlay */}
      {hasError && (
        <div id="player-error-overlay" className="absolute inset-0 bg-neutral-950/95 flex flex-col items-center justify-center text-center p-6 gap-4 z-10">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 text-red-400">
            <Radio className="w-8 h-8 animate-pulse" />
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold text-white mb-1">Playback Failed</h3>
            <p className="text-xs text-neutral-400 mb-4 line-clamp-3 bg-neutral-900/60 p-2.5 rounded border border-neutral-800/80 font-mono">
              {hasError}
            </p>
            <div className="flex justify-center gap-3">
              <button
                id="player-retry-btn"
                onClick={handleRetry}
                className="px-4 py-2 text-xs font-semibold bg-teal-500 hover:bg-teal-400 text-black rounded-lg transition-all duration-200 flex items-center gap-1.5 shadow-md shadow-teal-500/10"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Stream
              </button>
              <a
                id="player-open-external-btn"
                href={channel?.url}
                target="_blank"
                rel="noreferrer noopener"
                className="px-4 py-2 text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg transition-all duration-200 flex items-center gap-1.5 border border-neutral-700"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Directly
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Custom Overlay Controls */}
      {channel && !hasError && (
        <div 
          id="player-controls-container"
          className={`absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/80 via-black/10 to-black/70 z-10 transition-opacity duration-300 ${
            showControls ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Top Panel - Channel Details & Badges */}
          <div id="player-top-panel" className="p-4 flex items-start justify-between">
            <div className="flex gap-3 items-center">
              {channel.logo && (
                <img 
                  id="player-logo-display"
                  src={channel.logo} 
                  alt={channel.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 object-contain rounded-lg bg-neutral-900/80 p-1 border border-neutral-700/50 shadow"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
              <div>
                <span className="text-xs font-bold text-teal-400 uppercase tracking-wider bg-teal-950/60 border border-teal-800/50 px-2 py-0.5 rounded-full inline-flex items-center gap-1 mb-1 shadow-sm">
                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                  {channel.group || "Live Stream"}
                </span>
                <h2 className="text-base font-bold text-white line-clamp-1 filter drop-shadow-md">{channel.name}</h2>
              </div>
            </div>

            {/* Live Indicator */}
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
              </span>
              <span className="text-xs font-bold text-white bg-black/40 px-2 py-0.5 rounded backdrop-blur-sm border border-neutral-800">
                LIVE
              </span>
            </div>
          </div>

          {/* Center Playback Indicator (On-Click Hover) */}
          <div className="flex items-center justify-center">
            {/* Quick Next/Prev Buttons on Player Sides */}
            <div className="absolute left-2 top-1/2 -translate-y-1/2 flex gap-1 z-20">
              {onPrevChannel && (
                <button
                  id="player-side-prev"
                  disabled={!hasPrev}
                  onClick={(e) => { e.stopPropagation(); onPrevChannel(); }}
                  className={`p-3 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-teal-500 hover:text-black transition-all border border-neutral-800/80 ${
                    !hasPrev ? "opacity-35 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
            </div>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 z-20">
              {onNextChannel && (
                <button
                  id="player-side-next"
                  disabled={!hasNext}
                  onClick={(e) => { e.stopPropagation(); onNextChannel(); }}
                  className={`p-3 rounded-full bg-black/50 text-white backdrop-blur-sm hover:bg-teal-500 hover:text-black transition-all border border-neutral-800/80 ${
                    !hasNext ? "opacity-35 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Bottom Panel - Player Controls */}
          <div id="player-bottom-panel" className="p-4 bg-gradient-to-t from-black/95 via-black/80 to-transparent">
            <div className="flex items-center justify-between gap-4">
              {/* Play / Mute / Volume */}
              <div className="flex items-center gap-3.5">
                <button
                  id="player-play-btn"
                  onClick={togglePlay}
                  className="p-2.5 rounded-full bg-teal-500 hover:bg-teal-400 text-black hover:scale-105 transition-all shadow-lg shadow-teal-500/25 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                </button>

                <div className="flex items-center gap-2 group/volume">
                  <button
                    id="player-mute-btn"
                    onClick={toggleMute}
                    className="p-1.5 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
                  <input
                    id="player-volume-slider"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-16 md:w-24 h-1 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-teal-400 focus:outline-none"
                  />
                </div>

                <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono text-neutral-400 bg-neutral-900/80 px-2 py-0.5 rounded border border-neutral-800/50">
                  <Clock className="w-3 h-3 text-teal-400" />
                  Live Duration: {(currentTime / 60).toFixed(0)}m
                </span>
              </div>

              {/* Quality / Fullscreen Controls */}
              <div className="flex items-center gap-3 relative">
                {/* Quality Selection Menu */}
                {qualities.length > 0 && (
                  <div className="relative">
                    <button
                      id="player-quality-btn"
                      onClick={() => setShowQualityMenu(!showQualityMenu)}
                      className="px-2.5 py-1 text-xs font-mono font-semibold bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white rounded border border-neutral-700/60 shadow flex items-center gap-1 cursor-pointer transition-all"
                    >
                      <RefreshCw className="w-3 h-3 text-teal-500" />
                      {currentQuality === -1 ? "Auto" : `${qualities[currentQuality]?.height}p`}
                    </button>

                    {showQualityMenu && (
                      <div id="player-quality-dropdown" className="absolute bottom-full right-0 mb-2 w-32 bg-neutral-900 border border-neutral-800 rounded-lg shadow-xl overflow-hidden z-25 flex flex-col py-1 animate-fadeIn">
                        <button
                          onClick={() => changeQuality(-1)}
                          className={`px-3 py-1.5 text-left text-xs font-mono font-medium hover:bg-neutral-800 transition-colors ${
                            currentQuality === -1 ? "text-teal-400 bg-teal-500/5" : "text-neutral-400"
                          }`}
                        >
                          Auto Quality
                        </button>
                        {qualities.map((q) => (
                          <button
                            key={q.id}
                            onClick={() => changeQuality(q.id)}
                            className={`px-3 py-1.5 text-left text-xs font-mono font-medium hover:bg-neutral-800 transition-colors ${
                              currentQuality === q.id ? "text-teal-400 bg-teal-500/5" : "text-neutral-400"
                            }`}
                          >
                            {q.height}p ({Math.round(q.bitrate / 1000)}k)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Open Externally Option */}
                <a
                  id="player-external-link-icon"
                  href={channel.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  title="Open stream in native tab"
                  className="p-1.5 text-neutral-300 hover:text-teal-400 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>

                {/* Fullscreen Button */}
                <button
                  id="player-fullscreen-btn"
                  onClick={toggleFullscreen}
                  className="p-1.5 text-neutral-300 hover:text-white hover:scale-105 transition-all cursor-pointer"
                  title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                >
                  {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

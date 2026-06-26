import React, { useState, useMemo } from "react";
import { 
  Search, 
  Heart, 
  Tv, 
  AlertCircle,
  Sparkles,
  TrendingUp,
  X,
  Radio
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { IPTVChannel } from "../types";

interface ChannelListProps {
  channels: IPTVChannel[];
  categories: string[];
  activeChannel: IPTVChannel | null;
  onSelectChannel: (channel: IPTVChannel) => void;
  favorites: string[];
  onToggleFavorite: (channelId: string) => void;
}

export default function ChannelList({
  channels,
  categories,
  activeChannel,
  onSelectChannel,
  favorites,
  onToggleFavorite,
}: ChannelListProps) {
  // Local state for searching & filtering
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [renderLimit, setRenderLimit] = useState(60);

  // Filter channels based on search, category, and favorites
  const filteredChannels = useMemo(() => {
    let result = channels;

    // Filter by favorites
    if (showFavoritesOnly) {
      result = result.filter(ch => favorites.includes(ch.id));
    }

    // Filter by category
    if (selectedCategory !== "All") {
      result = result.filter(ch => ch.group === selectedCategory);
    }

    // Filter by search text
    if (search.trim()) {
      const query = search.toLowerCase();
      result = result.filter(
        ch => 
          ch.name.toLowerCase().includes(query) || 
          ch.group.toLowerCase().includes(query)
      );
    }

    return result;
  }, [channels, search, selectedCategory, showFavoritesOnly, favorites]);

  // Limit displayed channels for extreme rendering performance
  const displayedChannels = useMemo(() => {
    return filteredChannels.slice(0, renderLimit);
  }, [filteredChannels, renderLimit]);

  const hasMore = filteredChannels.length > renderLimit;

  const handleLoadMore = () => {
    setRenderLimit(prev => prev + 60);
  };

  const handleCategoryChange = (category: string) => {
    setSelectedCategory(category);
    setRenderLimit(60);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setRenderLimit(60);
  };

  const handleToggleFavoritesOnly = () => {
    setShowFavoritesOnly(!showFavoritesOnly);
    setRenderLimit(60);
  };

  return (
    <div id="channel-grid-panel" className="flex flex-col gap-5 w-full">
      {/* Search and Filters Strip */}
      <div id="grid-filters-container" className="flex flex-col md:flex-row gap-3 items-center justify-between bg-neutral-900/40 border border-neutral-800/80 p-4 rounded-2xl backdrop-blur-md">
        
        {/* Left Side: Search Bar */}
        <div className="relative w-full md:max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
            <Search className="w-4 h-4" />
          </span>
          <input
            id="channel-search-input"
            type="text"
            placeholder="Search matching channels, leagues, sports..."
            value={search}
            onChange={handleSearchChange}
            className="w-full bg-neutral-950/95 border border-neutral-800 rounded-xl py-2.5 pl-10 pr-10 text-sm text-neutral-200 placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-teal-500/50 focus:border-teal-500/50 transition-all font-medium"
          />
          {search && (
            <button
              id="clear-search-btn"
              onClick={() => setSearch("")}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Right Side: Fast Filters & Category Pill Wrapper */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-start md:justify-end">
          {/* Favorites Only toggle */}
          <button
            id="filter-favorites-btn"
            onClick={handleToggleFavoritesOnly}
            className={`py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
              showFavoritesOnly 
                ? "bg-rose-950/40 border-rose-500/30 text-rose-300 shadow-md shadow-rose-500/5" 
                : "bg-neutral-950/80 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-200"
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${showFavoritesOnly ? "fill-rose-500 text-rose-500" : ""}`} />
            <span>Favorites ({favorites.length})</span>
          </button>

          <span className="text-xs font-semibold text-neutral-600 px-1 hidden sm:inline">|</span>

          {/* Quick total count */}
          <div className="text-xs bg-teal-950/40 text-teal-300 font-bold border border-teal-500/20 px-3.5 py-2 rounded-xl">
            {filteredChannels.length} Channels
          </div>
        </div>
      </div>

      {/* Categories Horizontal Scroll Strip */}
      <div id="categories-strip" className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-neutral-800 scroll-smooth">
        <button
          onClick={() => handleCategoryChange("All")}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer select-none shrink-0 ${
            selectedCategory === "All"
              ? "bg-teal-500 text-black border-teal-500 shadow-lg shadow-teal-500/10"
              : "bg-neutral-900/40 hover:bg-neutral-850 text-neutral-400 hover:text-neutral-200 border-neutral-800"
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={`category-tab-${cat}`}
            onClick={() => handleCategoryChange(cat)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer select-none shrink-0 ${
              selectedCategory === cat
                ? "bg-teal-500 text-black border-teal-500 shadow-lg shadow-teal-500/10"
                : "bg-neutral-900/40 hover:bg-neutral-850 text-neutral-400 hover:text-neutral-200 border-neutral-800"
          }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Main Grid display of channels */}
      <div id="channels-grid-container" className="w-full">
        {displayedChannels.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center text-center p-12 gap-4 bg-neutral-900/20 rounded-2xl border border-dashed border-neutral-800"
          >
            <AlertCircle className="w-12 h-12 text-neutral-700 animate-pulse" />
            <div>
              <p className="text-base font-bold text-neutral-300">No channels found</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                No matching feeds found inside this playlist category. Try clearing your search or removing your Favorites filter.
              </p>
            </div>
            {search && (
              <button
                onClick={() => setSearch("")}
                className="px-4 py-2 bg-neutral-850 text-neutral-300 hover:text-white rounded-lg border border-neutral-800 text-xs font-semibold"
              >
                Clear Search Query
              </button>
            )}
          </motion.div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4">
            <AnimatePresence mode="popLayout">
              {displayedChannels.map((ch, idx) => {
                const isActive = activeChannel?.id === ch.id;
                const isFav = favorites.includes(ch.id);

                return (
                  <motion.div
                    key={`channel-card-${ch.id}-${idx}`}
                    layoutId={`card-${ch.id}`}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.22, delay: Math.min(idx * 0.015, 0.3) }}
                    onClick={() => onSelectChannel(ch)}
                    className={`group relative flex flex-col p-3 rounded-2xl border transition-all cursor-pointer aspect-square justify-between overflow-hidden bg-gradient-to-b ${
                      isActive
                        ? "from-teal-500/10 to-emerald-500/5 border-teal-500/50 shadow-[0_0_20px_rgba(20,184,166,0.15)] scale-[1.02]"
                        : "from-neutral-900/60 to-neutral-950/80 border-neutral-800/80 hover:border-neutral-700/80 hover:scale-[1.03] hover:shadow-xl hover:shadow-black/50"
                    }`}
                  >
                    {/* Glowing highlight ring for Active Channel */}
                    {isActive && (
                      <div className="absolute inset-0 border border-teal-400/30 rounded-2xl animate-pulse pointer-events-none" />
                    )}

                    {/* Top Row: Category tag & Favorite button */}
                    <div className="flex items-center justify-between gap-2 w-full z-10">
                      <span className="text-[9px] font-extrabold text-neutral-500 group-hover:text-neutral-400 transition-colors uppercase tracking-wider truncate bg-black/40 px-2 py-0.5 rounded-md leading-none border border-neutral-800/40">
                        {ch.group}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(ch.id);
                        }}
                        className={`p-1.5 rounded-lg bg-black/40 text-neutral-500 hover:text-rose-400 hover:bg-neutral-900 border border-neutral-800/20 transition-all ${
                          isFav ? "text-rose-500 scale-110 bg-rose-950/20 border-rose-900/40" : ""
                        }`}
                        title={isFav ? "Remove from Favorites" : "Add to Favorites"}
                      >
                        <Heart className={`w-3 h-3 ${isFav ? "fill-rose-500 text-rose-500" : ""}`} />
                      </button>
                    </div>

                    {/* Middle Row: Centered Channel Logo */}
                    <div className="flex-1 flex items-center justify-center p-3.5 min-h-0 w-full relative">
                      {ch.logo ? (
                        <img
                          src={ch.logo}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="max-h-16 max-w-full object-contain filter drop-shadow-md group-hover:scale-110 transition-transform duration-300"
                          onError={(e) => {
                            // Clear src on failure
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-neutral-950 border border-neutral-800/80 flex items-center justify-center text-neutral-600 group-hover:text-neutral-400 transition-colors">
                          <Tv className="w-6 h-6" />
                        </div>
                      )}

                      {/* Small Live status badge inside the active logo container */}
                      {isActive && (
                        <div className="absolute bottom-0 flex items-center gap-1 bg-teal-500 text-black font-extrabold text-[8px] px-1.5 py-0.5 rounded-full uppercase tracking-widest shadow-lg">
                          <span className="h-1 w-1 bg-black rounded-full animate-ping" />
                          <span>Playing</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Row: Title with elegant display */}
                    <div className="w-full text-center mt-1 z-10">
                      <h4 className={`text-xs font-bold leading-normal truncate px-1 transition-colors ${
                        isActive ? "text-teal-300" : "text-neutral-200 group-hover:text-white"
                      }`}>
                        {ch.name}
                      </h4>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* Load More Button */}
        {hasMore && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-center mt-8"
          >
            <button
              id="load-more-channels-btn"
              onClick={handleLoadMore}
              className="px-6 py-3 text-xs font-bold bg-neutral-900 hover:bg-neutral-850 text-teal-400 hover:text-teal-300 rounded-xl border border-neutral-800 hover:border-neutral-750 transition-all text-center flex items-center gap-2 cursor-pointer shadow-lg shadow-black/40"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Load More Channels ({filteredChannels.length - renderLimit} remaining)</span>
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}

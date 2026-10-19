import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Calendar,
  MapPin,
  Users,
  Volume2,
  VolumeX,
  BookOpen,
  X,
  Sparkles,
  Heart,
  Clock,
  ArrowRight,
  PlusCircle,
  Mic,
  Play,
  Pause,
  Music,
} from 'lucide-react';
import { formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function MemoryTimeline({
  memories = [],
  selectedCategory,
  setSelectedCategory,
  selectedEra,
  setSelectedEra,
  searchQuery,
  setSearchQuery,
  onOpenAddModal,
  voiceEnabled = true,
}) {
  const [activeStoryMemory, setActiveStoryMemory] = useState(null);
  const [speakingMemoryId, setSpeakingMemoryId] = useState(null);
  const [playingAudioMemoryId, setPlayingAudioMemoryId] = useState(null);
  const currentAudioElementRef = useRef(null);

  const eras = [
    'All',
    'This Week & Recent Days',
    'Last Summer & 2025',
    'Family Years (1980s-1990s)',
    'College & Youth (1970s)',
  ];

  const categories = ['All', 'Family', 'Travel', 'Milestones', 'Daily Joy'];

  const stopAllAudio = () => {
    stopSpeech();
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current = null;
    }
    setSpeakingMemoryId(null);
    setPlayingAudioMemoryId(null);
  };

  // Automatically read memory story out loud when opened (Auto-TTS)
  const handleOpenStory = (memory) => {
    stopAllAudio();
    setActiveStoryMemory(memory);

    if (voiceEnabled) {
      const speechContent = `This is ${memory.title}. ${
        memory.tagged_people ? `With you was ${memory.tagged_people}.` : ''
      } ${memory.location ? `At ${memory.location}.` : ''} ${
        memory.ai_story || memory.description || ''
      }`;

      speakText(
        speechContent,
        () => setSpeakingMemoryId(memory.id),
        () => setSpeakingMemoryId(null)
      );
    }
  };

  const handleCloseStory = () => {
    stopAllAudio();
    setActiveStoryMemory(null);
  };

  const handleToggleAudio = (memory, e) => {
    if (e) e.stopPropagation();

    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current = null;
      setPlayingAudioMemoryId(null);
    }

    if (speakingMemoryId === memory.id) {
      stopSpeech();
      setSpeakingMemoryId(null);
    } else {
      const speechContent = `${memory.title}. ${
        memory.tagged_people ? `With ${memory.tagged_people}.` : ''
      } ${memory.ai_story || memory.description || ''}`;

      speakText(
        speechContent,
        () => setSpeakingMemoryId(memory.id),
        () => setSpeakingMemoryId(null)
      );
    }
  };

  const handleToggleRecordedVoice = (memory, e) => {
    if (e) e.stopPropagation();
    stopSpeech();
    setSpeakingMemoryId(null);

    if (playingAudioMemoryId === memory.id) {
      if (currentAudioElementRef.current) {
        currentAudioElementRef.current.pause();
        currentAudioElementRef.current = null;
      }
      setPlayingAudioMemoryId(null);
    } else {
      if (currentAudioElementRef.current) {
        currentAudioElementRef.current.pause();
      }
      const audio = new Audio(formatImageUrl(memory.audio_url));
      currentAudioElementRef.current = audio;
      audio.onended = () => {
        setPlayingAudioMemoryId(null);
        currentAudioElementRef.current = null;
      };
      audio.onerror = () => {
        setPlayingAudioMemoryId(null);
        currentAudioElementRef.current = null;
      };
      audio.play();
      setPlayingAudioMemoryId(memory.id);
    }
  };

  // Group memories into human-anchored chronological sections
  const groupMemoriesByTimeAnchor = (items) => {
    const anchors = {
      'This Week & Recent Days': {
        title: '🌸 This Week & Recent Days',
        subtitle: 'Warm visits, tea time, and moments from recent days',
        items: [],
      },
      'Last Summer & Recent Trips (2025–2026)': {
        title: '☀️ Last Summer & Recent Trips (2025–2026)',
        subtitle: 'Lush tea plantations, sunflower harvesting, and mountain breezes',
        items: [],
      },
      'When The Kids Were Growing Up (Family Years)': {
        title: '🏡 When The Kids Were Growing Up (Family Years)',
        subtitle: 'Homemade apple pies, school days, and laughing in the kitchen',
        items: [],
      },
      'From Your College & Youth Days (1970s)': {
        title: '🎓 From Your College & Youth Days (1970s)',
        subtitle: 'Cherry blossoms at graduation, weddings by Puget Sound, and new beginnings',
        items: [],
      },
    };

    items.forEach((mem) => {
      const era = (mem.era || '').toLowerCase();
      const date = (mem.date_occurred || '').toLowerCase();

      if (era.includes('week') || era.includes('recent') && date.includes('2026')) {
        if (mem.title.includes('Sunflower') || mem.title.includes('Munnar')) {
          anchors['Last Summer & Recent Trips (2025–2026)'].items.push(mem);
        } else {
          anchors['This Week & Recent Days'].items.push(mem);
        }
      } else if (era.includes('family') || date.includes('199') || date.includes('198')) {
        anchors['When The Kids Were Growing Up (Family Years)'].items.push(mem);
      } else if (era.includes('college') || era.includes('youth') || date.includes('197')) {
        anchors['From Your College & Youth Days (1970s)'].items.push(mem);
      } else {
        anchors['Last Summer & Recent Trips (2025–2026)'].items.push(mem);
      }
    });

    return Object.values(anchors).filter((group) => group.items.length > 0);
  };

  const timeAnchorGroups = groupMemoriesByTimeAnchor(memories);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm tracking-tight">
            Your Life Story & Cherished Memories
          </h1>
          <p className="text-base text-slate-600 mt-1">
            Browse your life in gentle, human chapters. Tap any photo to hear what happened.
          </p>
        </div>

        {/* Search & Add Memory Button */}
        <div className="flex items-center gap-3 max-w-lg w-full">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search memories, loved ones, places..."
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400 shadow-xs text-base"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {onOpenAddModal && (
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm shadow-sm hover:shadow-md transition shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Add Memory</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bars */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-amber-100 shadow-xs space-y-3">
        {/* Categories */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            Focus:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Time-Anchor Chronological Feed */}
      {timeAnchorGroups.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-300 max-w-lg mx-auto">
          <span className="text-5xl mb-3 block">🌸</span>
          <h3 className="text-2xl font-bold text-slate-800 font-serif-warm">
            {memories.length === 0 ? 'No memories have been added yet.' : 'No Memories Found'}
          </h3>
          <p className="text-slate-500 text-sm mt-1 mb-6">
            {memories.length === 0
              ? 'Add your first memory to get started.'
              : 'Try clearing your search or category filter.'}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {memories.length > 0 && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition"
              >
                Show All Memories
              </button>
            )}
            {onOpenAddModal && (
              <button
                onClick={onOpenAddModal}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Your First Memory</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-12">
          {timeAnchorGroups.map((group, groupIdx) => (
            <section key={groupIdx} className="space-y-5">
              {/* Time-Anchor Section Header */}
              <div className="border-b-2 border-amber-200/70 pb-3">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-serif-warm">
                  {group.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 mt-0.5 font-medium">
                  {group.subtitle}
                </p>
              </div>

              {/* Cards in this Anchor */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {group.items.map((mem) => {
                  const isPlayingTTS = speakingMemoryId === mem.id;
                  const isPlayingVoice = playingAudioMemoryId === mem.id;
                  return (
                    <div
                      key={mem.id}
                      onClick={() => handleOpenStory(mem)}
                      className="bg-white rounded-3xl overflow-hidden border-2 border-slate-200/80 hover:border-rose-400 hover:shadow-xl transition-all duration-300 flex flex-col cursor-pointer group"
                    >
                      {/* Oversized Image */}
                      <div className="relative h-64 sm:h-72 w-full overflow-hidden bg-slate-100">
                        <img
                          src={formatImageUrl(mem.image_url)}
                          alt={mem.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />

                        {/* Top Badges */}
                        <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                          {mem.date_occurred && (
                            <span className="px-3.5 py-1 rounded-full bg-slate-900/85 backdrop-blur text-white text-xs font-bold shadow-xs">
                              {mem.date_occurred}
                            </span>
                          )}
                        </div>

                        {/* Authentic Voice Recording Button (if audio attached) */}
                        {mem.audio_url && (
                          <button
                            onClick={(e) => handleToggleRecordedVoice(mem, e)}
                            className={`absolute bottom-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur text-xs font-bold shadow-md transition ${
                              isPlayingVoice
                                ? 'bg-rose-600 text-white animate-pulse ring-2 ring-white'
                                : 'bg-white/95 text-rose-700 hover:bg-white hover:text-rose-800'
                            }`}
                            title={isPlayingVoice ? 'Pause loved one voice' : 'Listen to loved one voice'}
                          >
                            <Mic className="w-3.5 h-3.5 text-rose-500" />
                            <span>{isPlayingVoice ? 'Playing Voice...' : "Loved One's Voice"}</span>
                          </button>
                        )}

                        {/* Audio Speak TTS Quick Button */}
                        <button
                          onClick={(e) => handleToggleAudio(mem, e)}
                          className={`absolute bottom-4 right-4 p-3 rounded-full backdrop-blur shadow-md transition ${
                            isPlayingTTS
                              ? 'bg-rose-500 text-white animate-pulse'
                              : 'bg-white/95 text-slate-800 hover:bg-white hover:text-rose-600'
                          }`}
                          title={isPlayingTTS ? 'Stop Audio' : 'Listen out loud'}
                        >
                          {isPlayingTTS ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                        </button>
                      </div>

                      {/* Content */}
                      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <h3 className="text-2xl font-bold text-slate-900 font-serif-warm group-hover:text-rose-600 transition leading-tight">
                            {mem.title}
                          </h3>

                          {mem.location && (
                            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 font-medium mt-1.5">
                              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>{mem.location}</span>
                            </div>
                          )}

                          <p className="text-base text-slate-700 mt-3 line-clamp-3 leading-relaxed font-serif-warm">
                            {mem.ai_story || mem.description}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                          {mem.tagged_people ? (
                            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-xl truncate max-w-[200px]">
                              <Users className="w-4 h-4 shrink-0" />
                              <span className="truncate">{mem.tagged_people}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-300" />
                              <span>Core Memory</span>
                            </span>
                          )}

                          <span className="text-xs sm:text-sm font-extrabold text-rose-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform shrink-0">
                            <span>Open Story</span>
                            <span>→</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Full Story Modal with Voice-Assisted Auto-Play */}
      {activeStoryMemory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-fade-in"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-rose-200 relative text-slate-800">
            {/* Close Button */}
            <button
              onClick={handleCloseStory}
              className="absolute top-4 right-4 z-20 p-3 rounded-full bg-black/50 hover:bg-black/70 text-white transition"
              aria-label="Close story"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Oversized Photo */}
            <div className="relative h-72 sm:h-80 w-full overflow-hidden">
              <img
                src={formatImageUrl(activeStoryMemory.image_url)}
                alt={activeStoryMemory.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent" />
            </div>

            {/* Modal Body */}
            <div className="p-6 sm:p-8 -mt-8 relative space-y-6">
              {/* Title & Metadata */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  {activeStoryMemory.date_occurred && (
                    <span className="px-3.5 py-1 rounded-full bg-rose-100 text-rose-800 text-sm">
                      {activeStoryMemory.date_occurred}
                    </span>
                  )}
                  {activeStoryMemory.location && (
                    <span className="px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-sm flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{activeStoryMemory.location}</span>
                    </span>
                  )}
                </div>

                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm leading-tight">
                  {activeStoryMemory.title}
                </h2>

                {activeStoryMemory.tagged_people && (
                  <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-100 flex items-center gap-2 text-indigo-900 font-bold text-sm">
                    <Users className="w-5 h-5 text-indigo-600" />
                    <span>With you in this memory: {activeStoryMemory.tagged_people}</span>
                  </div>
                )}
              </div>

              {/* Authentic Family Voice Player Banner (if audio attached) */}
              {activeStoryMemory.audio_url && (
                <div className="p-4 sm:p-5 bg-gradient-to-r from-rose-50 via-amber-50 to-orange-50 rounded-2xl border border-rose-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
                      <Mic className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-slate-900 font-serif-warm">
                        Hear Loved One's Authentic Voice
                      </h4>
                      <p className="text-xs text-slate-600">
                        A real voice recording of family sharing this special moment.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={(e) => handleToggleRecordedVoice(activeStoryMemory, e)}
                    className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm shadow-md transition shrink-0 ${
                      playingAudioMemoryId === activeStoryMemory.id
                        ? 'bg-rose-600 text-white ring-2 ring-rose-300 animate-pulse'
                        : 'bg-rose-500 hover:bg-rose-600 text-white'
                    }`}
                  >
                    {playingAudioMemoryId === activeStoryMemory.id ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause Voice Note</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Play Voice Clip</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Story Narrative Box */}
              <div className="bg-amber-50/70 p-6 sm:p-7 rounded-3xl border-l-6 border-rose-500 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-rose-500" />
                    <span>What Happened In This Memory</span>
                  </span>

                  <button
                    onClick={() => handleToggleAudio(activeStoryMemory)}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-rose-200 text-xs sm:text-sm font-bold text-rose-700 hover:bg-rose-50 shadow-xs transition"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{speakingMemoryId === activeStoryMemory.id ? 'Pause Narration' : 'Listen Narration'}</span>
                  </button>
                </div>

                <p className="text-lg sm:text-xl text-slate-800 font-serif-warm leading-relaxed">
                  {activeStoryMemory.ai_story || activeStoryMemory.description}
                </p>
              </div>

              {/* Reassurance Footer in Modal */}
              <div className="text-center pt-2">
                <button
                  onClick={handleCloseStory}
                  className="px-8 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-md transition"
                >
                  Return to Memories
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

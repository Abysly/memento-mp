import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  MapPin,
  Users,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  Heart,
  PlusCircle,
  Mic,
  Play,
  Pause,
  Pencil,
  Trash2,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';
import { deleteMemory, formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';
import EditMemoryModal from './EditMemoryModal';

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
  focusMemoryId,
  canPatientEditMemories = false,
  canPatientDeleteMemories = false,
  onMemoryUpdated,
}) {
  const [activeStoryMemory, setActiveStoryMemory] = useState(null);
  const [speakingMemoryId, setSpeakingMemoryId] = useState(null);
  const [playingAudioMemoryId, setPlayingAudioMemoryId] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [deletingMemoryId, setDeletingMemoryId] = useState(null);
  const [memoryActionError, setMemoryActionError] = useState('');
  const currentAudioElementRef = useRef(null);
  useEffect(() => {
    if (!focusMemoryId) return;
    const memory = memories.find((item) => Number(item.id) === Number(focusMemoryId));
    if (memory) handleOpenStory(memory);
  }, [focusMemoryId, memories]);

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

  const handleDeleteMemory = async (event, memory) => {
    event.stopPropagation();
    if (!canPatientDeleteMemories || !window.confirm(`Delete “${memory.title}” from the Memory Vault? This cannot be undone.`)) return;

    setDeletingMemoryId(memory.id);
    setMemoryActionError('');
    try {
      await deleteMemory(memory.id);
      if (Number(activeStoryMemory?.id) === Number(memory.id)) handleCloseStory();
      await onMemoryUpdated?.();
    } catch (error) {
      console.error('Could not delete memory:', error);
      setMemoryActionError('Could not delete this memory. Please try again.');
    } finally {
      setDeletingMemoryId(null);
    }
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
        title: 'Recent Days & Moments',
        subtitle: 'Visits, gentle tea time, and moments from recent days',
        items: [],
      },
      'Recent Years & Trips': {
        title: 'Recent Trips & Gatherings',
        subtitle: 'Scenic vacations, gardens, and family outings',
        items: [],
      },
      'Family Years': {
        title: 'Family Years & Milestones',
        subtitle: 'Holidays, school celebrations, and laughing together',
        items: [],
      },
      'Youth & Early Life': {
        title: 'Youth & Early Life',
        subtitle: 'Graduations, weddings, and memorable beginnings',
        items: [],
      },
      'Treasured Moments': {
        title: 'Treasured Moments',
        subtitle: 'Precious memories saved across the years',
        items: [],
      },
    };

    items.forEach((mem) => {
      const era = mem.era || '';
      if (era.includes('Week') || era.includes('Recent Days')) {
        anchors['This Week & Recent Days'].items.push(mem);
      } else if (era.includes('Recent') || era.includes('Summer') || era.includes('2025') || era.includes('2026')) {
        anchors['Recent Years & Trips'].items.push(mem);
      } else if (era.includes('Family') || era.includes('Kids') || era.includes('1980') || era.includes('1990')) {
        anchors['Family Years'].items.push(mem);
      } else if (era.includes('College') || era.includes('Youth') || era.includes('1970')) {
        anchors['Youth & Early Life'].items.push(mem);
      } else {
        anchors['Treasured Moments'].items.push(mem);
      }
    });

    return Object.values(anchors).filter((group) => group.items.length > 0);
  };

  const filteredMemories = memories.filter((mem) => {
    const matchesCategory =
      selectedCategory === 'All' || mem.category?.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      mem.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mem.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mem.tagged_people?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mem.location?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const timeAnchorGroups = groupMemoriesByTimeAnchor(filteredMemories);

  return (
    <div className="space-y-6 animate-fade-in select-none">
      {memoryActionError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {memoryActionError}
        </p>
      )}
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#89BE88]" />
            <span>Memory Vault</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
            Past Memories & Milestones
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5">
            Cherished photos, loved ones, stories, and voice notes.
          </p>
        </div>

        {/* Action Button: Add Memory */}
        {onOpenAddModal && (
          <button
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs sm:text-sm shadow-xs transition shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Memory</span>
          </button>
        )}
      </div>

      {/* Category Filter Bar */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex items-center gap-2 overflow-x-auto custom-scrollbar">
        <span className="text-xs font-bold uppercase tracking-wider text-[#9AA5B5] shrink-0 mr-2">
          Category:
        </span>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              selectedCategory === cat
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'bg-[#F7F7F5] border border-[#EAEAEC] text-[#37384F] hover:bg-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Memories Feed */}
      {timeAnchorGroups.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-[#EAEAEC] max-w-md mx-auto space-y-3">
          <span className="text-4xl block">🌸</span>
          <h3 className="text-lg font-bold text-[#37384F]">
            {memories.length === 0 ? 'No memories added yet.' : 'No memories match your filter.'}
          </h3>
          <p className="text-xs text-[#9AA5B5]">
            {memories.length === 0
              ? 'Add your first memory with photos and loved ones.'
              : 'Try selecting All categories or clearing your search.'}
          </p>
          {onOpenAddModal && (
            <button
              onClick={onOpenAddModal}
              className="px-4 py-2 rounded-xl bg-[#89BE88] text-white font-bold text-xs hover:bg-[#7FAF7E] transition inline-flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Memory</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {timeAnchorGroups.map((group, groupIdx) => (
            <section key={groupIdx} className="space-y-4">
              <div className="border-b border-[#EAEAEC] pb-2">
                <h3 className="text-lg font-bold text-[#37384F]">{group.title}</h3>
                <p className="text-xs text-[#9AA5B5]">{group.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {group.items.map((mem) => {
                  const isPlayingTTS = speakingMemoryId === mem.id;
                  const isPlayingVoice = playingAudioMemoryId === mem.id;

                  return (
                    <div
                      key={mem.id}
                      onClick={() => handleOpenStory(mem)}
                      className="bg-white rounded-2xl overflow-hidden border border-[#EAEAEC] hover:border-[#89BE88]/50 shadow-[0_2px_12px_rgba(55,56,79,0.02)] hover:shadow-md transition-all flex flex-col cursor-pointer group"
                    >
                      {/* Photo Header */}
                      <div className="relative h-56 w-full overflow-hidden bg-[#EEF2EE]">
                        {mem.image_url ? (
                          <img
                            src={formatImageUrl(mem.image_url)}
                            alt={mem.title}
                            className="w-full h-full object-contain transition-transform duration-500"
                          />
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center gap-2 text-[#87908A]">
                            <ImageIcon className="h-9 w-9 opacity-60" aria-hidden="true" />
                            <span className="text-xs font-medium">No photo</span>
                          </div>
                        )}

                        {mem.date_occurred && (
                          <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur text-white text-[11px] font-bold">
                            {mem.date_occurred}
                          </span>
                        )}

                        {(canPatientEditMemories || canPatientDeleteMemories) && (
                          <div className="absolute right-3 top-3 flex items-center gap-1.5">
                            {canPatientEditMemories && (
                              <button
                                type="button"
                                onClick={(event) => { event.stopPropagation(); setEditingMemory(mem); }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/95 px-2.5 py-1.5 text-xs font-bold text-[#37384F] shadow-sm transition hover:bg-white"
                                title={`Edit ${mem.title}`}
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#4A7B49]" />
                                <span>Edit</span>
                              </button>
                            )}
                            {canPatientDeleteMemories && (
                              <button
                                type="button"
                                onClick={(event) => handleDeleteMemory(event, mem)}
                                disabled={deletingMemoryId === mem.id}
                                className="inline-flex items-center justify-center rounded-xl border border-white/70 bg-white/95 p-2 text-rose-700 shadow-sm transition hover:bg-rose-50 disabled:opacity-60"
                                title={`Delete ${mem.title}`}
                                aria-label={`Delete ${mem.title}`}
                              >
                                {deletingMemoryId === mem.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Recorded Voice Badge / Button */}
                        {mem.audio_url && (
                          <button
                            onClick={(e) => handleToggleRecordedVoice(mem, e)}
                            className={`absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition shadow-xs ${
                              isPlayingVoice
                                ? 'bg-[#89BE88] text-white animate-pulse'
                                : 'bg-white/95 text-[#37384F] hover:bg-white'
                            }`}
                            title="Listen to family voice recording"
                          >
                            <Mic className="w-3.5 h-3.5 text-[#89BE88]" />
                            <span>{isPlayingVoice ? 'Playing...' : "Loved One's Voice"}</span>
                          </button>
                        )}

                        {/* TTS Audio Speak Button */}
                        <button
                          onClick={(e) => handleToggleAudio(mem, e)}
                          className={`absolute bottom-3 right-3 p-2 rounded-full shadow-xs transition ${
                            isPlayingTTS
                              ? 'bg-[#89BE88] text-white animate-pulse'
                              : 'bg-white/95 text-[#37384F] hover:bg-white'
                          }`}
                          title="Listen narration"
                        >
                          {isPlayingTTS ? (
                            <VolumeX className="w-4 h-4" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {/* Content Body */}
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <h4 className="text-base font-bold text-[#37384F] group-hover:text-[#89BE88] transition leading-snug">
                            {mem.title}
                          </h4>

                          {mem.location && (
                            <div className="flex items-center gap-1.5 text-xs text-[#9AA5B5] mt-1">
                              <MapPin className="w-3.5 h-3.5 text-[#89BE88] shrink-0" />
                              <span>{mem.location}</span>
                            </div>
                          )}

                          <p className="text-xs text-[#37384F] mt-2 line-clamp-2 leading-relaxed">
                            {mem.ai_story || mem.description}
                          </p>
                        </div>

                        {/* Footer Badges */}
                        <div className="pt-3 border-t border-[#EAEAEC] flex items-center justify-between gap-2 text-xs">
                          {mem.tagged_people ? (
                            <div className="flex items-center gap-1.5 font-bold text-[#4A7B49] bg-[#89BE88]/15 px-2.5 py-1 rounded-lg truncate max-w-[180px]">
                              <Users className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{mem.tagged_people}</span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#9AA5B5] flex items-center gap-1">
                              <Heart className="w-3 h-3 text-[#89BE88]" />
                              <span>Core Memory</span>
                            </span>
                          )}

                          <span className="text-xs font-bold text-[#89BE88] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                            <span>Open</span>
                            <span>&rarr;</span>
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

      {/* Full Story Modal */}
      {activeStoryMemory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in"
        >
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[88vh] overflow-y-auto custom-scrollbar shadow-2xl border border-[#EAEAEC] relative text-[#37384F]">
            <button
              onClick={handleCloseStory}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white transition"
              aria-label="Close story"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative h-64 w-full overflow-hidden bg-[#EEF2EE]">
              {activeStoryMemory.image_url ? (
                <img
                  src={formatImageUrl(activeStoryMemory.image_url)}
                  alt={activeStoryMemory.title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-[#87908A]">
                  <ImageIcon className="h-10 w-10 opacity-60" aria-hidden="true" />
                  <span className="text-sm font-medium">No photo for this memory</span>
                </div>
              )}
            </div>

            <div className="p-6 relative space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  {activeStoryMemory.date_occurred && (
                    <span className="px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49]">
                      {activeStoryMemory.date_occurred}
                    </span>
                  )}
                  {activeStoryMemory.location && (
                    <span className="px-3 py-1 rounded-full bg-[#F7F7F5] border border-[#EAEAEC] text-[#37384F] flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#89BE88]" />
                      <span>{activeStoryMemory.location}</span>
                    </span>
                  )}
                </div>

                <h3 className="text-2xl font-extrabold text-[#37384F] tracking-tight">
                  {activeStoryMemory.title}
                </h3>

                {activeStoryMemory.tagged_people && (
                  <div className="p-3 bg-[#F7F7F5] rounded-xl border border-[#EAEAEC] flex items-center gap-2 text-xs font-bold text-[#37384F]">
                    <Users className="w-4 h-4 text-[#89BE88]" />
                    <span>With you in this memory: {activeStoryMemory.tagged_people}</span>
                  </div>
                )}
              </div>

              {/* Family Voice Clip Player */}
              {activeStoryMemory.audio_url && (
                <div className="p-4 bg-[#89BE88]/10 rounded-2xl border border-[#89BE88]/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#89BE88] text-white flex items-center justify-center shrink-0">
                      <Mic className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#37384F]">Loved One's Voice Note</h4>
                      <p className="text-[11px] text-[#9AA5B5]">Real family recording</p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleToggleRecordedVoice(activeStoryMemory, e)}
                    className="px-4 py-2 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    {playingAudioMemoryId === activeStoryMemory.id ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Play</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Narrative Box */}
              <div className="bg-[#F7F7F5] p-5 rounded-2xl border border-[#EAEAEC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#9AA5B5] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#89BE88]" />
                    <span>Story Narrative</span>
                  </span>
                  <button
                    onClick={() => handleToggleAudio(activeStoryMemory)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-[#EAEAEC] text-xs font-bold text-[#37384F] hover:bg-[#F7F7F5] transition"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#89BE88]" />
                    <span>{speakingMemoryId === activeStoryMemory.id ? 'Pause' : 'Listen'}</span>
                  </button>
                </div>
                <p className="text-sm text-[#37384F] leading-relaxed">
                  {activeStoryMemory.ai_story || activeStoryMemory.description}
                </p>
              </div>

              <div className="text-center pt-2">
                <button
                  onClick={handleCloseStory}
                  className="px-6 py-2.5 rounded-xl bg-[#37384F] hover:bg-[#28293B] text-white font-bold text-xs transition"
                >
                  Close Story
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {editingMemory && (
        <EditMemoryModal
          memory={editingMemory}
          onClose={() => setEditingMemory(null)}
          onSaved={onMemoryUpdated}
        />
      )}
    </div>
  );
}

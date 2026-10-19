import React, { useState, useEffect } from 'react';
import {
  Users,
  Phone,
  Calendar,
  Volume2,
  Heart,
  MessageCircle,
  Sparkles,
  Search,
  BookOpen,
  GitFork,
  LayoutGrid,
} from 'lucide-react';
import { formatImageUrl, getFamilyTree } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';
import FamilyTreeGraph from './FamilyTreeGraph';

export default function FamiliarPeople({ people = [], patientProfile, onFilterMemoriesByPerson }) {
  const [speakingPersonId, setSpeakingPersonId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState('tree'); // 'tree' | 'grid'
  const [treeData, setTreeData] = useState(null);
  const [isLoadingTree, setIsLoadingTree] = useState(true);

  useEffect(() => {
    loadTreeData();
  }, []);

  const loadTreeData = async () => {
    setIsLoadingTree(true);
    try {
      const data = await getFamilyTree();
      setTreeData(data);
    } catch (err) {
      console.error('Error fetching family tree data:', err);
    } finally {
      setIsLoadingTree(false);
    }
  };

  const handleListen = (person) => {
    if (speakingPersonId === person.id) {
      stopSpeech();
      setSpeakingPersonId(null);
      return;
    }

    const narration = `${person.name} is ${person.relationship}. ${person.bio || ''} ${person.key_memories_summary || ''} You last saw them ${person.last_seen || 'recently'}.`;
    speakText(
      narration,
      () => setSpeakingPersonId(person.id),
      () => setSpeakingPersonId(null)
    );
  };

  const filteredPeople = people.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.relationship.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header & View Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold mb-2">
            <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
            <span>Loving Circle & Family Bonds</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm tracking-tight">
            Who's Who: Your Family & Companions
          </h1>
          <p className="text-base text-slate-600 mt-1 max-w-2xl">
            Explore your family tree to visualize how everyone is connected, or browse individual profiles.
          </p>
        </div>

        {/* View Switcher Toggle & Search */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-white p-1 rounded-2xl border border-amber-200 shadow-xs text-xs font-extrabold">
            <button
              onClick={() => setActiveView('tree')}
              className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
                activeView === 'tree'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Family Tree</span>
            </button>
            <button
              onClick={() => setActiveView('grid')}
              className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
                activeView === 'grid'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards ({people.length})</span>
            </button>
          </div>

          {activeView === 'grid' && (
            <div className="relative max-w-xs w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search loved ones..."
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-2xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400 shadow-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Main View: Empty state OR Interactive Family Tree OR Cards Grid */}
      {people.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-300 max-w-lg mx-auto space-y-3">
          <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-2">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-2xl font-bold text-slate-800 font-serif-warm">No people have been added yet.</h3>
          <p className="text-slate-500 text-sm">
            Family members and loved ones added by your caregiver will appear here in your family tree and care circle.
          </p>
        </div>
      ) : activeView === 'tree' ? (
        <FamilyTreeGraph
          people={people}
          treeData={treeData}
          patientProfile={patientProfile}
          onFilterMemoriesByPerson={onFilterMemoriesByPerson}
        />
      ) : (
        /* People Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPeople.map((person) => {
          const isNarrating = speakingPersonId === person.id;
          return (
            <div
              key={person.id}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 hover:border-amber-300 hover:shadow-lg transition-all duration-300 flex flex-col justify-between space-y-5 relative overflow-hidden"
            >
              {/* Top Row: Photo, Name & Relation */}
              <div className="flex items-start gap-4">
                <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border-2 border-amber-200 shadow-xs">
                  <img
                    src={formatImageUrl(person.photo_url)}
                    alt={person.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src =
                        'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';
                    }}
                  />
                </div>

                <div className="space-y-1 flex-1 min-w-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold truncate max-w-full">
                    {person.relationship}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 font-serif-warm truncate">
                    {person.name}
                  </h3>
                  {(person.gender || person.age) && (
                    <div className="inline-block text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                      {person.gender}{person.gender && person.age ? ' • ' : ''}{person.age ? `${person.age} yrs` : ''}
                    </div>
                  )}
                  {person.last_seen && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Last seen: {person.last_seen}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bio & Key Memories */}
              <div className="space-y-2 text-sm">
                <p className="text-slate-700 leading-relaxed font-medium">
                  {person.bio}
                </p>

                {person.key_memories_summary && (
                  <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-100/80 space-y-1">
                    <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block">
                      Things You Love Together:
                    </span>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {person.key_memories_summary}
                    </p>
                  </div>
                )}
              </div>

              {/* Actions: Call, Listen & Memories */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {/* Listen button */}
                <button
                  onClick={() => handleListen(person)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    isNarrating
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                  }`}
                  title="Listen about this person"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{isNarrating ? 'Speaking...' : 'Listen'}</span>
                </button>

                <div className="flex items-center gap-2">
                  {/* Filter memories button */}
                  <button
                    onClick={() => onFilterMemoriesByPerson(person.name)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                    title={`View memories with ${person.name}`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                    <span>Memories</span>
                  </button>

                  {/* Call button */}
                  {person.phone_number && (
                    <a
                      href={`tel:${person.phone_number}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-bold transition"
                      title={`Call ${person.name}`}
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
}

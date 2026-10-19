import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Volume2,
  VolumeX,
  Heart,
  Bot,
  User,
  HelpCircle,
  Clock,
  Tag,
  Pill,
  MapPin,
  Users,
  Calendar,
  Info,
  ExternalLink,
  X,
  ShieldCheck,
  Check,
  Compass,
} from 'lucide-react';
import { chatWithCompanion, getCompanionKnowledgeTags } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function AskMemento({ patientName = null, onNavigateTab }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      text: patientName
        ? `Hello ${patientName}! 🌸 I am your gentle Memento guide. Every piece of your story—your family, daily medications, home, safe zones, and memories—is linked and accessible to me. Ask me anything, or tap a topic below.`
        : `Hello! 🌸 I am your gentle Memento companion. I am here to help you recall your loved ones, daily medications, routines, safe locations, and memories. Ask me anything you'd like to know.`,
      tone: 'comforting',
      tags: [],
      suggestedQuestions: [
        'Where am I right now?',
        'What medications do I take?',
        'What is on my schedule today?',
      ],
      time: 'Just now',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [knowledgeData, setKnowledgeData] = useState(null);
  const [isTagsModalOpen, setIsTagsModalOpen] = useState(false);
  const [activeCategoryTab, setActiveCategoryTab] = useState('all');
  const chatBottomRef = useRef(null);

  // Load linked knowledge tags from backend
  useEffect(() => {
    const fetchKnowledge = async () => {
      try {
        const data = await getCompanionKnowledgeTags();
        setKnowledgeData(data);
      } catch (err) {
        console.warn('Could not load knowledge tags:', err);
      }
    };
    fetchKnowledge();
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (queryText) => {
    const textToSend = queryText || inputText;
    if (!textToSend.trim() || isLoading) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);
    stopSpeech();

    try {
      const response = await chatWithCompanion(textToSend);
      const aiMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        text: response.reply,
        tone: response.tone || 'comforting',
        suggestedQuestions: response.suggested_questions || [],
        tags: response.tags || [],
        relatedMemoryId: response.related_memory_id,
        relatedPersonId: response.related_person_id,
        relatedMedicationId: response.related_medication_id,
        relatedLocationName: response.related_location_name,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);

      // Auto-narrate reply
      speakText(
        response.reply,
        () => setSpeakingMsgId(aiMsg.id),
        () => setSpeakingMsgId(null)
      );
    } catch (err) {
      console.error('Companion chat error:', err);
      const errorMsg = {
        id: Date.now() + 1,
        sender: 'ai',
        text: `You are safe with me, ${patientName}. Everything is okay. Sarah loves you very much, and you are resting peacefully at home.`,
        tone: 'comforting',
        tags: ['Home: Safe Area', 'Family: Sarah Vance'],
        suggestedQuestions: ['Where am I right now?', 'Who is Sarah?'],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleSpeak = (msg) => {
    if (speakingMsgId === msg.id) {
      stopSpeech();
      setSpeakingMsgId(null);
    } else {
      speakText(
        msg.text,
        () => setSpeakingMsgId(msg.id),
        () => setSpeakingMsgId(null)
      );
    }
  };

  const getTagBadgeIcon = (tagStr = '') => {
    const lower = tagStr.toLowerCase();
    if (lower.includes('medication') || lower.includes('pill') || lower.includes('dose') || lower.includes('health')) {
      return <Pill className="w-3 h-3 text-emerald-600" />;
    }
    if (lower.includes('location') || lower.includes('home') || lower.includes('zone') || lower.includes('journey')) {
      return <MapPin className="w-3 h-3 text-rose-500" />;
    }
    if (lower.includes('family') || lower.includes('doctor') || lower.includes('contact') || lower.includes('daughter') || lower.includes('grandson')) {
      return <Users className="w-3 h-3 text-indigo-600" />;
    }
    if (lower.includes('memory') || lower.includes('milestone')) {
      return <Sparkles className="w-3 h-3 text-amber-600" />;
    }
    if (lower.includes('routine') || lower.includes('schedule') || lower.includes('time')) {
      return <Clock className="w-3 h-3 text-blue-600" />;
    }
    return <Tag className="w-3 h-3 text-slate-500" />;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Header with Linked Knowledge Tags Quick Access */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 to-rose-400 text-white flex items-center justify-center shadow-md shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-extrabold text-slate-900 font-serif-warm">
                Ask Memento
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>Gemini API Linked</span>
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Grounded across all your family members, memories, medications, safe locations, and routines.
            </p>
          </div>
        </div>

        {/* Linked Knowledge Tags Button */}
        <button
          onClick={() => setIsTagsModalOpen(true)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-indigo-200 hover:border-indigo-400 text-indigo-800 text-xs font-bold shadow-xs hover:shadow transition flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <Tag className="w-4 h-4 text-indigo-600" />
          <span>
            {knowledgeData?.total_tags ? `${knowledgeData.total_tags} Data Tags Linked` : 'View Linked Data Tags'}
          </span>
        </button>
      </div>

      {/* Main Chat Container */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col h-[600px] overflow-hidden">
        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-amber-50/20">
          {messages.map((msg) => {
            const isAi = msg.sender === 'ai';
            const isSpeaking = speakingMsgId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex gap-3.5 ${isAi ? 'justify-start' : 'justify-end'}`}
              >
                {isAi && (
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 shadow-xs mt-1">
                    <Bot className="w-5 h-5" />
                  </div>
                )}

                <div className={`max-w-xl space-y-3 ${isAi ? 'items-start' : 'items-end'}`}>
                  {/* Message Bubble */}
                  <div
                    className={`p-5 rounded-3xl shadow-xs leading-relaxed text-base ${
                      isAi
                        ? 'bg-white border border-rose-100 text-slate-800 font-serif-warm'
                        : 'bg-rose-500 text-white font-medium'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>

                    {/* Linked Knowledge Tags Displayed on AI Response */}
                    {isAi && msg.tags && msg.tags.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                          <Tag className="w-2.5 h-2.5" />
                          <span>Linked Data:</span>
                        </span>
                        {msg.tags.map((t, tidx) => (
                          <span
                            key={tidx}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100/90 text-slate-700 text-xs font-semibold border border-slate-200/60 shadow-2xs"
                          >
                            {getTagBadgeIcon(t)}
                            <span>{t}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Related Section Quick Navigation */}
                    {isAi && onNavigateTab && (
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        {msg.relatedPersonId && (
                          <button
                            onClick={() => onNavigateTab('people')}
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-bold underline"
                          >
                            <Users className="w-3 h-3" />
                            <span>View Family Tree</span>
                          </button>
                        )}
                        {msg.relatedMemoryId && (
                          <button
                            onClick={() => onNavigateTab('memories')}
                            className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-bold underline"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Open in Memories</span>
                          </button>
                        )}
                        {msg.relatedMedicationId && (
                          <button
                            onClick={() => onNavigateTab('today')}
                            className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-800 font-bold underline"
                          >
                            <Pill className="w-3 h-3" />
                            <span>Check Medication Tracker</span>
                          </button>
                        )}
                        {msg.relatedLocationName && (
                          <button
                            onClick={() => onNavigateTab('journey')}
                            className="inline-flex items-center gap-1 text-amber-700 hover:text-amber-900 font-bold underline"
                          >
                            <MapPin className="w-3 h-3" />
                            <span>View on Journey Map</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-xs opacity-75 pt-1">
                      <span className="flex items-center gap-1 text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{msg.time}</span>
                      </span>

                      {isAi && (
                        <button
                          onClick={() => handleToggleSpeak(msg)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                            isSpeaking
                              ? 'bg-rose-500 text-white animate-pulse'
                              : 'bg-amber-100 hover:bg-amber-200 text-slate-800'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>{isSpeaking ? 'Speaking...' : 'Listen'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Suggested Follow-up Questions (AI only) */}
                  {isAi && msg.suggestedQuestions?.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1 pl-2">
                      {msg.suggestedQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSendMessage(q)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 shadow-xs transition"
                        >
                          "{q}"
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isAi && (
                  <div className="w-10 h-10 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 shadow-xs mt-1">
                    <User className="w-5 h-5" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex gap-3 items-center text-slate-500 text-sm italic pl-12 animate-pulse">
              <Sparkles className="w-4 h-4 text-rose-500" />
              <span>Memento is recalling through your linked tags...</span>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-3"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask anything (e.g. 'Where am I right now?', 'What is on my schedule today?')..."
              className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-400 font-medium text-base shadow-inner"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isLoading}
              className="px-6 py-3.5 rounded-2xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-bold text-base shadow-md transition flex items-center gap-2"
            >
              <span>Ask</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Linked Knowledge Tags Modal */}
      {isTagsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 font-serif-warm">
                    Linked Memory & Profile Tags
                  </h2>
                  <p className="text-xs text-slate-500">
                    All personal data connected and readable by Google Gemini API
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsTagsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              {[
                { id: 'all', label: 'All Tags', icon: Tag },
                { id: 'medications', label: 'Medications', icon: Pill },
                { id: 'family', label: 'Family & Care', icon: Users },
                { id: 'locations', label: 'Locations & Safe Zones', icon: MapPin },
                { id: 'memories', label: 'Memories', icon: Sparkles },
                { id: 'routines', label: 'Daily Routine', icon: Clock },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveCategoryTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 ${
                      activeCategoryTab === tab.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tags Grid / List */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {knowledgeData?.all_tags && knowledgeData.all_tags.length > 0 ? (
                Object.entries(knowledgeData.categories)
                  .filter(([cat]) => activeCategoryTab === 'all' || activeCategoryTab === cat)
                  .filter(([, items]) => items && items.length > 0)
                  .map(([catName, tagItems]) => (
                    <div key={catName} className="space-y-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 capitalize">
                        {catName} Domain
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {tagItems.map((item, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setIsTagsModalOpen(false);
                              handleSendMessage(`Tell me about: ${item.tag}`);
                            }}
                            className="p-3 rounded-2xl bg-slate-50 hover:bg-indigo-50/70 border border-slate-200 hover:border-indigo-300 text-left transition space-y-1 group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-900 group-hover:text-indigo-800 flex items-center gap-1.5">
                                {getTagBadgeIcon(item.tag)}
                                <span>{item.tag}</span>
                              </span>
                              <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 shrink-0" />
                            </div>
                            {item.details && (
                              <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                                {item.details}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
              ) : (
                <div className="py-12 text-center text-slate-500 text-sm space-y-2">
                  <Tag className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">No linked data tags yet</p>
                  <p className="text-xs text-slate-400">Add a patient profile, medications, family members, or memories to see them linked here.</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                <Check className="w-3.5 h-3.5" />
                <span>Tagged & grounded in Google Gemini</span>
              </span>
              <button
                onClick={() => setIsTagsModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

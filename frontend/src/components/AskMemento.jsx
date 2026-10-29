import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Send,
  Volume2,
  VolumeX,
  Bot,
  User,
  Clock,
  Tag,
  Pill,
  MapPin,
  Users,
  ExternalLink,
  X,
  ShieldCheck,
  Check,
  Mic,
  MicOff,
} from 'lucide-react';
import { chatWithCompanion, getCompanionKnowledgeTags } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';
import { useSpeechRecognition } from '../utils/useSpeechRecognition';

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
  const textBeforeDictationRef = useRef('');

  const handleSpeechResult = useCallback((spokenText) => {
    const prefix = textBeforeDictationRef.current;
    setInputText([prefix, spokenText].filter(Boolean).join(' '));
  }, []);

  const {
    isSupported: isSpeechSupported,
    isListening,
    startListening,
    stopListening,
    resetTranscript,
    interimTranscript,
    error: speechError,
  } = useSpeechRecognition({ onResult: handleSpeechResult });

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
    if (isListening) {
      stopListening();
      return;
    }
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
        text: `You are safe with me, ${patientName || 'friend'}. Everything is okay. You are resting peacefully at home.`,
        tone: 'comforting',
        tags: ['Home: Safe Area'],
        suggestedQuestions: ['Where am I right now?'],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleDictation = () => {
    if (isListening) {
      stopListening();
      return;
    }

    textBeforeDictationRef.current = inputText.trim();
    resetTranscript();
    startListening();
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
    if (lower.includes('medication') || lower.includes('pill') || lower.includes('dose')) {
      return <Pill className="w-3 h-3 text-[#89BE88]" />;
    }
    if (lower.includes('location') || lower.includes('home') || lower.includes('zone')) {
      return <MapPin className="w-3 h-3 text-[#89BE88]" />;
    }
    if (lower.includes('family') || lower.includes('doctor') || lower.includes('contact')) {
      return <Users className="w-3 h-3 text-[#89BE88]" />;
    }
    if (lower.includes('memory') || lower.includes('milestone')) {
      return <Sparkles className="w-3 h-3 text-[#89BE88]" />;
    }
    return <Tag className="w-3 h-3 text-[#89BE88]" />;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in select-none">
      {/* Header with Linked Knowledge Tags Quick Access */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#89BE88] text-white flex items-center justify-center shadow-xs shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-extrabold text-[#37384F] tracking-tight">
                Ask Memento
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-[11px] font-bold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#89BE88]" />
                <span>Grounded AI Guide</span>
              </span>
            </div>
            <p className="text-xs text-[#9AA5B5]">
              Connected across your loved ones, medications, safe locations, and memories.
            </p>
          </div>
        </div>

        {/* Linked Knowledge Tags Button */}
        <button
          onClick={() => setIsTagsModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-white border border-[#EAEAEC] hover:border-[#89BE88]/40 text-[#37384F] text-xs font-bold shadow-xs transition flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <Tag className="w-3.5 h-3.5 text-[#89BE88]" />
          <span>
            {knowledgeData?.total_tags ? `${knowledgeData.total_tags} Data Tags` : 'View Data Tags'}
          </span>
        </button>
      </div>

      {/* Main Chat Container */}
      <div className="bg-white rounded-2xl border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col h-[min(560px,calc(100dvh-12rem))] min-h-[320px] overflow-hidden">
        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 bg-[#F7F7F5] custom-scrollbar">
          {messages.map((msg) => {
            const isAi = msg.sender === 'ai';
            const isSpeaking = speakingMsgId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isAi ? 'justify-start' : 'justify-end'}`}
              >
                {isAi && (
                  <div className="w-8 h-8 rounded-xl bg-[#89BE88] text-white flex items-center justify-center shrink-0 shadow-xs mt-1">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div className={`max-w-lg space-y-2 ${isAi ? 'items-start' : 'items-end'}`}>
                  {/* Message Bubble (Matching screenshot chat styling!) */}
                  <div
                    className={`p-4 rounded-2xl shadow-xs leading-relaxed text-xs sm:text-sm ${
                      isAi
                        ? 'bg-[#89BE88] text-white rounded-tl-xs'
                        : 'bg-white text-[#37384F] border border-[#EAEAEC] rounded-tr-xs'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.text}</p>

                    {/* Linked Knowledge Tags Displayed on AI Response */}
                    {isAi && msg.tags && msg.tags.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-white/20 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/80 mr-1 flex items-center gap-1">
                          <Tag className="w-2.5 h-2.5" />
                          <span>Linked:</span>
                        </span>
                        {msg.tags.map((t, tidx) => (
                          <span
                            key={tidx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-semibold"
                          >
                            <span>{t}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Related Section Quick Navigation */}
                    {isAi && onNavigateTab && (
                      <div className="mt-2 flex flex-wrap gap-2 text-xs pt-1 border-t border-white/20">
                        {msg.relatedPersonId && (
                          <button
                            onClick={() => onNavigateTab('people')}
                            className="inline-flex items-center gap-1 text-white hover:underline font-bold"
                          >
                            <Users className="w-3 h-3" />
                            <span>Family Tree</span>
                          </button>
                        )}
                        {msg.relatedMemoryId && (
                          <button
                            onClick={() => onNavigateTab('memories')}
                            className="inline-flex items-center gap-1 text-white hover:underline font-bold"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Past Memories</span>
                          </button>
                        )}
                        {msg.relatedMedicationId && (
                          <button
                            onClick={() => onNavigateTab('today')}
                            className="inline-flex items-center gap-1 text-white hover:underline font-bold"
                          >
                            <Pill className="w-3 h-3" />
                            <span>Medications</span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between text-[11px] opacity-80 pt-1">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{msg.time}</span>
                      </span>

                      {isAi && (
                        <button
                          onClick={() => handleToggleSpeak(msg)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white font-bold transition"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>{isSpeaking ? 'Speaking...' : 'Listen'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Suggested Follow-up Questions */}
                  {isAi && msg.suggestedQuestions?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 pl-1">
                      {msg.suggestedQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSendMessage(q)}
                          className="text-xs font-semibold px-3 py-1 rounded-full bg-white border border-[#EAEAEC] text-[#37384F] hover:bg-[#F7F7F5] hover:border-[#89BE88]/40 shadow-xs transition"
                        >
                          "{q}"
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isAi && (
                  <div className="w-8 h-8 rounded-xl bg-[#EDEDED] text-[#37384F] flex items-center justify-center shrink-0 shadow-xs mt-1">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex gap-2 items-center text-[#9AA5B5] text-xs italic pl-11 animate-pulse">
              <Sparkles className="w-3.5 h-3.5 text-[#89BE88]" />
              <span>Memento is recalling through your memories & routines...</span>
            </div>
          )}

          <div ref={chatBottomRef} />
        </div>

        {/* Input Bar */}
        <div className="p-3.5 bg-white border-t border-[#EAEAEC]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2.5"
          >
            <div className="relative min-w-0 flex-1">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={isListening ? 'Listening… speak your question' : 'Ask Memento a question...'}
                aria-label="Ask Memento a question"
                className="w-full px-4 py-2.5 pr-11 bg-[#F7F7F5] border border-[#EAEAEC] rounded-xl text-xs sm:text-sm text-[#37384F] placeholder-[#9AA5B5] focus:outline-none focus:ring-1 focus:ring-[#89BE88] focus:bg-white"
              />
              <button
                type="button"
                onClick={handleToggleDictation}
                disabled={!isSpeechSupported || isLoading}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={isListening}
                title={!isSpeechSupported ? 'Voice input is not supported in this browser' : isListening ? 'Stop listening' : 'Speak your question'}
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  isListening
                    ? 'bg-rose-100 text-rose-700 animate-pulse'
                    : 'text-[#5F965E] hover:bg-[#EDF5EB]'
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={!inputText.trim() || isLoading || isListening}
              className="px-4 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-xs transition flex items-center gap-1.5 shrink-0"
            >
              <span>Ask</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
          {(speechError || (isSpeechSupported && isListening && interimTranscript)) && (
            <p className={`mt-2 px-1 text-[11px] ${speechError ? 'text-rose-600' : 'text-[#5F965E]'}`} role="status">
              {speechError
                ? speechError === 'not-allowed' || speechError === 'service-not-allowed'
                  ? 'Allow microphone access in your browser to use voice input.'
                  : `Voice input stopped: ${speechError}.`
                : `Hearing: ${interimTranscript}`}
            </p>
          )}
        </div>
      </div>

      {/* Linked Knowledge Tags Modal */}
      {isTagsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl border border-[#EAEAEC] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-[#EAEAEC]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#89BE88]/15 text-[#4A7B49] flex items-center justify-center">
                  <Tag className="w-4 h-4 text-[#89BE88]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#37384F]">
                    Linked Memory & Profile Tags
                  </h3>
                  <p className="text-[11px] text-[#9AA5B5]">
                    Personal data connected and readable by companion AI
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsTagsModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F7F7F5] hover:bg-[#EDEDED] flex items-center justify-center text-[#9AA5B5] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5 text-xs font-bold">
              {[
                { id: 'all', label: 'All Tags', icon: Tag },
                { id: 'medications', label: 'Medications', icon: Pill },
                { id: 'family', label: 'Family & Care', icon: Users },
                { id: 'locations', label: 'Locations', icon: MapPin },
                { id: 'memories', label: 'Memories', icon: Sparkles },
                { id: 'routines', label: 'Routines', icon: Clock },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveCategoryTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl transition text-xs font-bold ${
                    activeCategoryTab === tab.id
                      ? 'bg-[#89BE88] text-white shadow-xs'
                      : 'bg-[#F7F7F5] border border-[#EAEAEC] text-[#37384F] hover:bg-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tags Grid */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
              {knowledgeData?.all_tags && knowledgeData.all_tags.length > 0 ? (
                Object.entries(knowledgeData.categories)
                  .filter(([cat]) => activeCategoryTab === 'all' || activeCategoryTab === cat)
                  .filter(([, items]) => items && items.length > 0)
                  .map(([catName, tagItems]) => (
                    <div key={catName} className="space-y-1.5">
                      <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-[#9AA5B5] capitalize">
                        {catName} Domain
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {tagItems.map((item, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setIsTagsModalOpen(false);
                              handleSendMessage(`Tell me about: ${item.tag}`);
                            }}
                            className="p-2.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] hover:border-[#89BE88]/40 text-left transition space-y-0.5 group shadow-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#37384F] flex items-center gap-1.5">
                                {getTagBadgeIcon(item.tag)}
                                <span>{item.tag}</span>
                              </span>
                              <ExternalLink className="w-3 h-3 text-[#9AA5B5] group-hover:text-[#89BE88] shrink-0" />
                            </div>
                            {item.details && (
                              <p className="text-[11px] text-[#9AA5B5] line-clamp-1">
                                {item.details}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
              ) : (
                <div className="py-8 text-center text-[#9AA5B5] text-xs">
                  No linked data tags yet.
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#EAEAEC] flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-[#4A7B49] font-semibold text-[11px]">
                <Check className="w-3.5 h-3.5 text-[#89BE88]" />
                <span>Grounded with Google Gemini API</span>
              </span>
              <button
                onClick={() => setIsTagsModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-[#37384F] text-white font-bold text-xs hover:bg-[#28293B] transition"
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

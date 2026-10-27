import React, { useEffect, useState } from 'react';
import {
  Bell,
  ArrowRight,
  Send,
  Sparkles,
  Phone,
  HeartHandshake,
  CheckCircle2,
  X,
  Volume2,
} from 'lucide-react';
import { formatImageUrl, chatWithCompanion } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function ContextualRightPanel({
  orientation,
  activeReminders = [],
  onDismissReminder,
  onNavigateTab,
  onOpenGrounding,
  voiceEnabled,
}) {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showRemindersDropdown, setShowRemindersDropdown] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    {
      id: 1,
      sender: 'assistant',
      text: orientation?.preferred_name
        ? `Hello ${orientation.preferred_name}! I am here to help you remember your day, family, and home.`
        : 'Hello! I am your gentle Memento guide. How can I help you right now?',
      time: 'Now',
    },
  ]);

  const patientName = orientation?.preferred_name || 'Patient';
  const avatarUrl = orientation?.avatar_url ? formatImageUrl(orientation.avatar_url) : null;

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [orientation?.avatar_url]);

  // Calculate routine completion percentage from real data
  const routines = orientation?.routines || [];
  const completedCount = routines.filter((r) => r.completed).length;
  const totalCount = routines.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  const handleSendChat = async (e) => {
    e?.preventDefault();
    const query = inputText.trim();
    if (!query || isSending) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const res = await chatWithCompanion(query);
      const reply = res.reply || `You are safe, ${patientName}. Everything is taken care of.`;
      const aiMsg = {
        id: Date.now() + 1,
        sender: 'assistant',
        text: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, aiMsg]);
      if (voiceEnabled) {
        speakText(reply);
      }
    } catch {
      const fallbackMsg = {
        id: Date.now() + 1,
        sender: 'assistant',
        text: `You are resting peacefully at home, ${patientName}. Your family loves you deeply.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <aside
      aria-label="Contextual Information Panel"
      className="w-full h-full xl:w-[340px] bg-white border-t xl:border-t-0 xl:border-l border-[#EAEAEC] flex flex-col justify-between p-6 overflow-y-auto custom-scrollbar shrink-0 select-none z-10 rounded-none"
    >
      {/* Top Header: Notifications & Patient Care Activity Ring */}
      <div className="space-y-6">
        {/* Notification Bell Row */}
        <div className="flex items-center justify-end relative">
          <button
            onClick={() => setShowRemindersDropdown(!showRemindersDropdown)}
            className="w-10 h-10 rounded-full hover:bg-[#F7F7F5] border border-transparent hover:border-[#EAEAEC] flex items-center justify-center text-[#37384F] transition relative focus:outline-none"
            title="Schedule Reminders"
            aria-label="View schedule reminders"
          >
            <Bell className="w-5 h-5 text-[#37384F]" />
            {activeReminders.length > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#89BE88] ring-2 ring-white animate-pulse" />
            )}
          </button>

          {/* Reminders Dropdown Popup */}
          {showRemindersDropdown && (
            <div className="absolute right-0 top-12 w-72 bg-white rounded-2xl shadow-xl border border-[#EAEAEC] p-4 z-50 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between border-b border-[#EAEAEC] pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#37384F]">
                  Reminders ({activeReminders.length})
                </span>
                <button
                  onClick={() => setShowRemindersDropdown(false)}
                  className="text-[#9AA5B5] hover:text-[#37384F]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {activeReminders.length > 0 ? (
                <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar">
                  {activeReminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="p-2.5 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC] text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-[#37384F] block">{rem.title}</span>
                        {(rem.reminder_time || rem.scheduled_time) && (
                          <span className="text-[11px] text-[#89BE88] font-semibold block">
                            {rem.reminder_time || rem.scheduled_time}
                          </span>
                        )}
                        {(rem.message || rem.description) && (
                          <p className="text-[11px] text-[#9AA5B5] line-clamp-2 mt-0.5">
                            {rem.message || rem.description}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => onDismissReminder(rem.id)}
                        className="text-[#9AA5B5] hover:text-[#37384F] p-1"
                        title="Dismiss"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#89BE88]" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#9AA5B5] text-center py-4">No active reminders right now.</p>
              )}
            </div>
          )}
        </div>

        {/* Profile Avatar with Segmented Care Ring (Exact visual language from screenshot) */}
        <div className="flex flex-col items-center text-center pt-2">
          {/* Segmented Ring Around Avatar */}
          <div className="relative w-24 h-24 flex items-center justify-center">
            {/* SVG Segmented / Dashed Ring */}
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="transparent"
                stroke="#EAEAEC"
                strokeWidth="3.5"
                strokeDasharray="6 4"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="transparent"
                stroke="#89BE88"
                strokeWidth="4"
                strokeDasharray="6 4"
                strokeDashoffset={276 - (276 * progressPercent) / 100}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>

            {/* Profile Avatar inside ring */}
            <div className="absolute w-[68px] h-[68px] rounded-full overflow-hidden border-2 border-white shadow-sm">
              {avatarUrl && !avatarLoadFailed ? (
                <img
                  src={avatarUrl}
                  alt={patientName}
                  className="w-full h-full object-cover"
                  onError={() => setAvatarLoadFailed(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#89BE88]/15 text-[#4A7B49] text-2xl font-extrabold uppercase">
                  {patientName.slice(0, 1)}
                </div>
              )}
            </div>
          </div>

          {/* Activity Progress Subtitle & Big Metric */}
          <span className="text-xs font-semibold text-[#9AA5B5] mt-3">
            Your routine today
          </span>
          <div className="text-4xl font-extrabold text-[#37384F] tracking-tight mt-1">
            {totalCount > 0 ? `${progressPercent}%` : '100%'}
          </div>

          {/* All Activity / Routine Pill Button */}
          <button
            onClick={() => onNavigateTab('calendar')}
            className="mt-4 inline-flex items-center justify-between w-full max-w-[220px] px-4 py-2.5 rounded-full border border-[#EAEAEC] hover:border-[#89BE88]/50 bg-white hover:bg-[#F7F7F5] transition-all group"
          >
            <span className="text-xs font-bold text-[#37384F]">
              All routines
            </span>
            <div className="w-6 h-6 rounded-full bg-[#89BE88] text-white flex items-center justify-center group-hover:scale-105 transition-transform">
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>
      </div>

      {/* Middle/Bottom Widget: "Ask Memento" Interactive Companion (Matching "Support Chat" in screenshot) */}
      <div className="mt-6 pt-4 border-t border-[#EAEAEC]">
        <div className="bg-[#F7F7F5] rounded-3xl p-4 border border-[#EAEAEC] flex flex-col space-y-3">
          {/* Support Chat / Companion Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-[#89BE88]/20 flex items-center justify-center text-[#89BE88]">
                <Sparkles className="w-4 h-4 text-[#89BE88]" />
              </div>
              <span className="text-xs font-bold text-[#37384F]">Ask Memento</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#89BE88]" />
              <span className="text-[11px] font-semibold text-[#9AA5B5]">Active Guide</span>
            </div>
          </div>

          {/* Chat Messages Stream */}
          <div className="space-y-2.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`p-3 rounded-2xl text-xs max-w-[92%] leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-white text-[#37384F] border border-[#EAEAEC] rounded-tr-xs'
                      : 'bg-[#89BE88] text-white rounded-tl-xs shadow-xs'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="text-[10px] text-[#9AA5B5] mt-1 px-1">
                  {msg.time}
                </span>
              </div>
            ))}
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setInputText('Where am I right now?');
              }}
              className="text-[10px] px-2 py-1 rounded-lg bg-white border border-[#EAEAEC] text-[#37384F] hover:bg-[#89BE88]/10 hover:border-[#89BE88]/30 transition"
            >
              Where am I?
            </button>
            <button
              type="button"
              onClick={() => {
                setInputText('What medications do I have?');
              }}
              className="text-[10px] px-2 py-1 rounded-lg bg-white border border-[#EAEAEC] text-[#37384F] hover:bg-[#89BE88]/10 hover:border-[#89BE88]/30 transition"
            >
              My medicines?
            </button>
          </div>

          {/* Input Bar with Send Paper Plane (Matching screenshot) */}
          <form onSubmit={handleSendChat} className="relative mt-1">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Your message ..."
              disabled={isSending}
              className="w-full bg-white rounded-xl border border-[#EAEAEC] px-3.5 py-2 text-xs text-[#37384F] placeholder-[#9AA5B5] focus:outline-none focus:ring-1 focus:ring-[#89BE88] pr-9"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#89BE88] hover:text-[#76AE75] disabled:text-[#CBD5E1] p-1 transition"
              title="Send question"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Emergency & Caregiver Contact Footer */}
        {orientation?.emergency_contact_phone && (
          <div className="mt-4 pt-3 border-t border-[#EAEAEC] flex items-center justify-between text-xs">
            <a
              href={`tel:${orientation.emergency_contact_phone}`}
              className="flex items-center gap-1.5 text-[#37384F] hover:text-[#89BE88] font-bold transition"
            >
              <Phone className="w-3.5 h-3.5 text-[#89BE88]" />
              <span>Call {orientation.emergency_contact_name || 'Caregiver'}</span>
            </a>
            <button
              onClick={onOpenGrounding}
              className="text-[11px] font-bold text-[#89BE88] hover:underline"
            >
              Need Calm?
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

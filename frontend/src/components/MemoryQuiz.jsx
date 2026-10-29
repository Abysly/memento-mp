import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Sparkles,
  Heart,
  HelpCircle,
  Lightbulb,
  Eye,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  Users,
  BookOpen,
  MapPin,
  Compass,
  AlertCircle,
  Clock,
  Award,
  ChevronRight,
  Smile,
  ShieldAlert,
} from 'lucide-react';
import {
  getQuizAvailability,
  createQuizSession,
  getQuizSession,
  submitQuizAnswer,
  requestQuizHint,
  revealQuizAnswer,
  skipQuizQuestion,
  nextQuizQuestion,
  getQuizHistory,
  formatImageUrl,
} from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function MemoryQuiz({
  onNavigateTab,
  onOpenAddModal,
  voiceEnabled = true,
  patientProfile = null,
  onBackToHub = null,
}) {
  // Session lifecycle state: 'home' | 'playing' | 'results'
  const [viewState, setViewState] = useState('home');

  // Setup options
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState('gentle');
  const [sessionLength, setSessionLength] = useState(5);

  // Availability & loading
  const [availability, setAvailability] = useState(null);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(true);
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [history, setHistory] = useState([]);

  // Active quiz session state
  const [currentSession, setCurrentSession] = useState(null);
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [openRecallInput, setOpenRecallInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  // 1. Load availability & past history on mount
  const loadInitialData = useCallback(async () => {
    setIsLoadingAvailability(true);
    setErrorMessage('');
    try {
      const [availData, histData] = await Promise.all([
        getQuizAvailability(),
        getQuizHistory(5),
      ]);
      setAvailability(availData);
      setHistory(histData || []);

      // If available count is less than 5, adjust default session length
      if (availData?.total_eligible_questions && availData.total_eligible_questions < 5) {
        setSessionLength(availData.total_eligible_questions);
      }
    } catch (err) {
      console.error('Error loading quiz availability:', err);
      setErrorMessage('Could not load quiz details. Please ensure the backend is connected.');
    } finally {
      setIsLoadingAvailability(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Read question text aloud when voiceEnabled
  useEffect(() => {
    if (voiceEnabled && activeQuestion && !feedback) {
      const textToSpeak = `${activeQuestion.prompt_text}. ${
        activeQuestion.unlocked_hints && activeQuestion.unlocked_hints.length > 0
          ? `Hint: ${activeQuestion.unlocked_hints[activeQuestion.unlocked_hints.length - 1]}`
          : ''
      }`;
      speakText(textToSpeak);
    }
    return () => {
      stopSpeech();
    };
  }, [activeQuestion, feedback, voiceEnabled]);

  // 2. Start new quiz session
  const handleStartQuiz = async () => {
    setIsStartingSession(true);
    setErrorMessage('');
    try {
      const session = await createQuizSession({
        category: selectedCategory,
        difficulty: selectedDifficulty,
        requested_length: Number(sessionLength) || 5,
      });
      setCurrentSession(session);
      setActiveQuestion(session.current_question);
      setFeedback(null);
      setOpenRecallInput('');
      setSelectedChoice(null);
      setViewState('playing');
    } catch (err) {
      console.error('Error starting quiz:', err);
      setErrorMessage(err.response?.data?.detail || 'Unable to start session right now.');
    } finally {
      setIsStartingSession(false);
    }
  };

  // 3. Submit an answer (multiple-choice option or typed text)
  const handleSubmitAnswer = async (answerText) => {
    if (!currentSession || !activeQuestion || isSubmitting) return;
    const finalAnswer = answerText || openRecallInput;
    if (!finalAnswer || !finalAnswer.trim()) return;

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const res = await submitQuizAnswer(currentSession.session_id, finalAnswer.trim());
      setFeedback(res);

      // Positive celebration for correct answers
      if (res.is_correct === true) {
        confetti({
          particleCount: 75,
          spread: 60,
          origin: { y: 0.65 },
          colors: ['#10b981', '#34d399', '#fbbf24', '#f43f5e'],
        });
      }

      if (voiceEnabled && res.feedback_message) {
        speakText(res.feedback_message);
      }
    } catch (err) {
      console.error('Error submitting answer:', err);
      setErrorMessage(err.response?.data?.detail || 'Failed to submit response.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 4. Request a progressive hint
  const handleRequestHint = async () => {
    if (!currentSession || !activeQuestion || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await requestQuizHint(currentSession.session_id);
      setActiveQuestion((prev) => ({
        ...prev,
        unlocked_hints: [...(prev.unlocked_hints || []), res.hint_text],
        hints_available: res.hints_remaining,
        hints_used: (prev.hints_used || 0) + 1,
      }));
      if (voiceEnabled && res.hint_text) {
        speakText(`Clue: ${res.hint_text}`);
      }
    } catch (err) {
      console.error('Error getting hint:', err);
      setErrorMessage('Could not load hint right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 5. Reveal answer
  const handleRevealAnswer = async () => {
    if (!currentSession || !activeQuestion || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await revealQuizAnswer(currentSession.session_id);
      setFeedback({
        is_correct: null,
        is_uncertain: false,
        correct_answer: res.correct_answer,
        explanation: res.explanation,
        feedback_message: res.feedback_message,
        session_completed: res.session_completed,
      });
      if (voiceEnabled && res.feedback_message) {
        speakText(res.feedback_message);
      }
    } catch (err) {
      console.error('Error revealing answer:', err);
      setErrorMessage('Could not reveal answer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 6. Skip question
  const handleSkipQuestion = async () => {
    if (!currentSession || !activeQuestion || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await skipQuizQuestion(currentSession.session_id);
      setFeedback({
        is_correct: null,
        is_uncertain: false,
        correct_answer: '',
        explanation: '',
        feedback_message: res.feedback_message,
        session_completed: res.session_completed,
        skipped: true,
      });
      if (voiceEnabled && res.feedback_message) {
        speakText(res.feedback_message);
      }
    } catch (err) {
      console.error('Error skipping question:', err);
      setErrorMessage('Could not skip question.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 7. Advance to Next Question or Complete
  const handleNextQuestion = async () => {
    if (!currentSession) return;
    setIsSubmitting(true);
    try {
      const updated = await nextQuizQuestion(currentSession.session_id);
      setCurrentSession(updated);

      if (updated.is_completed) {
        setViewState('results');
        loadInitialData(); // Refresh history
      } else {
        setActiveQuestion(updated.current_question);
        setFeedback(null);
        setOpenRecallInput('');
        setSelectedChoice(null);
      }
    } catch (err) {
      console.error('Error advancing to next question:', err);
      setErrorMessage('Could not advance. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================================
  // VIEW 1: HOME & SETUP SCREEN
  // =========================================================================
  if (viewState === 'home') {
    const hasRecords = availability && availability.has_enough_content;
    const patientName = availability?.patient_name || patientProfile?.preferred_name || 'Friend';

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-12 select-none">
        {onBackToHub && (
          <div>
            <button
              onClick={() => {
                stopSpeech();
                onBackToHub();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors shadow-sm"
            >
              <ArrowLeft className="w-4 h-4 text-[#9AA5B5]" />
              Back to Games Hub
            </button>
          </div>
        )}

        {/* Welcome & Intro Header */}
        <div className="bg-white rounded-2xl p-6 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#89BE88]" />
              <span>Cognitive Recall & Exercise</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#37384F] tracking-tight">
              Memory Quiz for {patientName}
            </h2>
            <p className="text-xs sm:text-sm text-[#9AA5B5] max-w-xl leading-relaxed">
              A warm, gentle way to revisit beloved family members, cherished milestones, and familiar places.
            </p>
          </div>

          <div className="hidden sm:flex shrink-0 w-12 h-12 rounded-2xl bg-[#89BE88] text-white items-center justify-center shadow-xs">
            <Sparkles className="w-6 h-6" />
          </div>
        </div>

        {/* Error banner */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Empty State when no verified data exists */}
        {!isLoadingAvailability && !hasRecords && (
          <div className="bg-white rounded-2xl p-8 sm:p-10 border border-[#EAEAEC] shadow-xs text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#89BE88]/15 text-[#89BE88] flex items-center justify-center mx-auto">
              <Heart className="w-6 h-6 text-[#89BE88] fill-[#89BE88]/30" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-lg font-extrabold text-[#37384F]">
                No Saved Memories or People Yet
              </h3>
              <p className="text-xs text-[#9AA5B5] leading-relaxed">
                {availability?.empty_reason ||
                  "The Memory Quiz uses real, verified memories and loved ones from your records. Ask your caregiver or family to add a few stories or familiar faces to get started!"}
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              {onOpenAddModal && (
                <button
                  onClick={onOpenAddModal}
                  className="px-4 py-2 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs shadow-xs transition"
                >
                  Add a Memory
                </button>
              )}
              {onNavigateTab && (
                <button
                  onClick={() => onNavigateTab('people')}
                  className="px-4 py-2 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] font-bold text-xs transition"
                >
                  Visit Who's Who
                </button>
              )}
            </div>
          </div>
        )}

        {/* Setup Form when content exists */}
        {!isLoadingAvailability && hasRecords && (
          <div className="space-y-6">
            {/* Step 1: Category selection */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 font-serif-warm">
                  What would you like to explore today?
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {(availability?.categories || []).map((cat) => {
                  const isSelected = selectedCategory === cat.category;
                  const isEligible = cat.is_eligible;

                  return (
                    <button
                      key={cat.category}
                      type="button"
                      disabled={!isEligible}
                      onClick={() => setSelectedCategory(cat.category)}
                      className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50/50 ring-2 ring-amber-400'
                          : isEligible
                          ? 'border-slate-200 hover:border-amber-300 hover:bg-slate-50/60'
                          : 'border-slate-100 bg-slate-50 opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-sm text-slate-900">
                            {cat.label}
                          </span>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              isEligible
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {cat.content_count ?? cat.available_count} saved
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          {cat.description}
                        </p>
                        <p className="text-[10px] font-medium text-slate-400">
                          Up to {cat.available_count} quiz questions
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Difficulty & Assistance selection */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 font-serif-warm">
                  Choose your comfort level
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {/* Gentle Mode */}
                <button
                  type="button"
                  onClick={() => setSelectedDifficulty('gentle')}
                  className={`p-4 rounded-2xl border text-left transition ${
                    selectedDifficulty === 'gentle'
                      ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-400'
                      : 'border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Smile className="w-4 h-4 text-emerald-600" />
                    <span className="font-extrabold text-sm text-slate-900">Gentle Mode</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Supported recognition with gentle cues, multiple-choice options, and calm guidance.
                  </p>
                  <span className="mt-2 inline-block text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                    Recommended
                  </span>
                </button>

                {/* Standard Mode */}
                <button
                  type="button"
                  onClick={() => setSelectedDifficulty('standard')}
                  className={`p-4 rounded-2xl border text-left transition ${
                    selectedDifficulty === 'standard'
                      ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-400'
                      : 'border-slate-200 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <HelpCircle className="w-4 h-4 text-amber-600" />
                    <span className="font-extrabold text-sm text-slate-900">Standard Mode</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Balanced mix of recognition and recall questions with helpful hints on request.
                  </p>
                </button>

                {/* Challenge Mode */}
                <button
                  type="button"
                  onClick={() => setSelectedDifficulty('challenge')}
                  className={`p-4 rounded-2xl border text-left transition ${
                    selectedDifficulty === 'challenge'
                      ? 'border-purple-500 bg-purple-50/60 ring-2 ring-purple-400'
                      : 'border-slate-200 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span className="font-extrabold text-sm text-slate-900">Challenge Mode</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Open recall with fewer initial clues, but hints and reveals always remain available.
                  </p>
                </button>
              </div>
            </div>

            {/* Step 3: Session length selection */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">
                    3
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 font-serif-warm">
                    How many questions would you like?
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {[3, 5, 10].map((count) => {
                  const isAvailable =
                    availability && availability.total_eligible_questions >= count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setSessionLength(count)}
                      className={`px-5 py-2.5 rounded-2xl text-sm font-bold border transition ${
                        sessionLength === count
                          ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      {count} Questions
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400">
                Session length is naturally adapted to your verified records. We never repeat or invent items.
              </p>
            </div>

            {/* Start Button */}
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={isStartingSession}
                onClick={handleStartQuiz}
                className="w-full sm:w-auto px-10 py-4 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-lg shadow-lg shadow-rose-500/25 transition flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {isStartingSession ? (
                  <>
                    <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Preparing Your Quiz...</span>
                  </>
                ) : (
                  <>
                    <span>Begin Memory Quiz</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Recent Session History Card */}
        {history.length > 0 && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-3">
            <h4 className="text-base font-extrabold text-slate-900 font-serif-warm flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Recent Memory Sessions</span>
            </h4>
            <div className="divide-y divide-slate-100">
              {history.map((h) => (
                <div key={h.session_id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-800">{h.summary_headline}</span>
                    <p className="text-slate-500">{h.summary_message}</p>
                  </div>
                  <span className="text-slate-400 shrink-0">
                    {h.completed_at ? new Date(h.completed_at).toLocaleDateString() : 'Completed'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ACTIVE QUESTION SCREEN
  // =========================================================================
  if (viewState === 'playing' && activeQuestion) {
    const totalQ = currentSession?.total_questions || 1;
    const currentQIdx = (currentSession?.current_question_index || 0) + 1;
    const progressPercent = Math.round((currentQIdx / totalQ) * 100);

    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in pb-12">
        {onBackToHub && (
          <div>
            <button
              onClick={() => {
                stopSpeech();
                onBackToHub();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors shadow-sm"
            >
              <ArrowLeft className="w-4 h-4 text-[#9AA5B5]" />
              Back to Games Hub
            </button>
          </div>
        )}

        {/* Progress header */}
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 uppercase tracking-wider text-[10px]">
                {activeQuestion.category}
              </span>
              <span className="capitalize">{currentSession?.difficulty} Mode</span>
            </div>
            <span>
              Question {currentQIdx} of {totalQ}
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-rose-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Main Question Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-6">
          {/* Photograph / Media Display if available */}
          {activeQuestion.media_url && (
            <div className="flex justify-center">
              <div className="relative rounded-2xl overflow-hidden border-4 border-amber-100 shadow-md max-h-72 w-full max-w-md bg-slate-100">
                <img
                  src={formatImageUrl(activeQuestion.media_url)}
                  alt={activeQuestion.media_caption || 'Cherished memory'}
                  className="w-full h-full object-cover object-center max-h-72"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            </div>
          )}

          {/* Prompt text */}
          <div className="text-center space-y-2">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-serif-warm leading-snug">
              {activeQuestion.prompt_text}
            </h3>
            {activeQuestion.media_caption && !activeQuestion.media_url && (
              <p className="text-xs text-slate-500 italic">{activeQuestion.media_caption}</p>
            )}
          </div>

          {/* Unlocked Hints Section */}
          {activeQuestion.unlocked_hints && activeQuestion.unlocked_hints.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                <Lightbulb className="w-4 h-4 text-amber-600" />
                <span>Helpful Clues</span>
              </div>
              <ul className="space-y-1 text-sm text-slate-700 pl-4 list-disc">
                {activeQuestion.unlocked_hints.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Answer Controls: Depending on Question Format */}
          {!feedback && (
            <div className="pt-2 space-y-4">
              {/* FORMAT 1 & 4: Multiple Choice / Photo Matching */}
              {activeQuestion.options && Array.isArray(activeQuestion.options) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeQuestion.options.map((opt, idx) => {
                    const letters = ['A', 'B', 'C', 'D'];
                    const isSelected = selectedChoice === opt;

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setSelectedChoice(opt);
                          handleSubmitAnswer(opt);
                        }}
                        className={`p-4 rounded-2xl border text-left text-base font-bold transition flex items-center gap-3 ${
                          isSelected
                            ? 'border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-400'
                            : 'border-slate-200 bg-white hover:border-rose-400 hover:bg-rose-50/30 text-slate-800'
                        }`}
                      >
                        <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 font-extrabold flex items-center justify-center shrink-0">
                          {letters[idx] || idx + 1}
                        </span>
                        <span className="flex-1">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* FORMAT 3: Open Recall input */}
              {(!activeQuestion.options || activeQuestion.options.length === 0) && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmitAnswer(openRecallInput);
                  }}
                  className="space-y-3"
                >
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Your Response
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      autoFocus
                      value={openRecallInput}
                      onChange={(e) => setOpenRecallInput(e.target.value)}
                      placeholder="Type the name, relationship, or place..."
                      className="flex-1 px-4 py-3 rounded-2xl border border-slate-200 text-base focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <button
                      type="submit"
                      disabled={isSubmitting || !openRecallInput.trim()}
                      className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm shadow-md transition disabled:opacity-40"
                    >
                      Submit
                    </button>
                  </div>
                </form>
              )}

              {/* Action Buttons: Hint, Not Sure, Reveal, Skip */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {/* Hint Button */}
                  {activeQuestion.hints_available > 0 && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleRequestHint}
                      className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold transition flex items-center gap-1.5"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      <span>Clue ({activeQuestion.hints_available} left)</span>
                    </button>
                  )}

                  {/* "I'm not sure" Button */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSubmitAnswer("I'm not sure")}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                  >
                    I'm not sure
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {/* Show Answer Reveal */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleRevealAnswer}
                    className="px-3.5 py-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Show Answer</span>
                  </button>

                  {/* Skip Button */}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSkipQuestion}
                    className="px-3.5 py-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  >
                    Skip
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* FEEDBACK STATE: Displayed after answering / revealing */}
          {feedback && (
            <div className="pt-4 border-t border-slate-100 space-y-4 animate-fade-in">
              <div
                className={`p-5 rounded-2xl border ${
                  feedback.is_correct === true
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                    : feedback.is_uncertain
                    ? 'bg-purple-50/80 border-purple-200 text-purple-900'
                    : feedback.skipped
                    ? 'bg-slate-50 border-slate-200 text-slate-800'
                    : 'bg-amber-50/80 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex items-start gap-3">
                  {feedback.is_correct === true && (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  {feedback.is_correct === false && (
                    <Smile className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  {feedback.is_uncertain && (
                    <Heart className="w-6 h-6 text-purple-600 shrink-0 mt-0.5" />
                  )}

                  <div className="space-y-1">
                    <p className="font-extrabold text-base leading-snug">
                      {feedback.feedback_message}
                    </p>
                    {feedback.explanation && (
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                        {feedback.explanation}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Continue button */}
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleNextQuestion}
                  className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-sm shadow-md transition flex items-center gap-2"
                >
                  <span>
                    {currentQIdx >= totalQ ? 'See Session Summary' : 'Next Question'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: RESULTS & SESSION SUMMARY SCREEN
  // =========================================================================
  if (viewState === 'results') {
    const summary = currentSession?.summary || {};
    const total = currentSession?.total_questions || 1;
    const answered = summary.answered_count ?? (currentSession?.answered_count || 0);
    const correct = summary.correct_count ?? (currentSession?.correct_count || 0);
    const hints = summary.hints_used_count ?? 0;
    const revealed = summary.revealed_count ?? 0;
    const skipped = summary.skipped_count ?? 0;

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in pb-12">
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/80 shadow-sm text-center space-y-6">
          <div className="w-20 h-20 rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
            <Award className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-serif-warm">
              {summary.summary_headline || `You explored ${total} cherished memories today!`}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto leading-relaxed">
              {summary.summary_message ||
                "Thank you for spending time revisiting your stories. Every memory explored brings warmth and connection."}
            </p>
          </div>

          {/* Breakdown cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="block text-2xl font-extrabold text-slate-800">{answered}</span>
              <span className="text-xs font-semibold text-slate-500">Answered</span>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
              <span className="block text-2xl font-extrabold text-emerald-800">{correct}</span>
              <span className="text-xs font-semibold text-emerald-600">Recognized</span>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100">
              <span className="block text-2xl font-extrabold text-amber-800">{hints}</span>
              <span className="text-xs font-semibold text-amber-600">Clues Used</span>
            </div>
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100">
              <span className="block text-2xl font-extrabold text-purple-800">{revealed}</span>
              <span className="text-xs font-semibold text-purple-600">Explored</span>
            </div>
          </div>

          {/* Medical & Diagnostic Disclaimer */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/60 text-xs text-slate-500 text-left flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              {summary.disclaimer ||
                "This memory quiz is a supportive cognitive reminiscence feature, not a medical or diagnostic evaluation. Results reflect a gentle exercise in remembering personal milestones."}
            </p>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewState('home');
                loadInitialData();
              }}
              className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-sm shadow-md transition flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Another Memory Quiz</span>
            </button>
            {onBackToHub && (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  onBackToHub();
                }}
                className="px-6 py-3 rounded-2xl bg-[#89BE88] hover:bg-[#7EAF7D] text-white font-bold text-sm shadow-sm transition flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Games Hub</span>
              </button>
            )}
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('today')}
                className="px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition"
              >
                Return to Today's Compass
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

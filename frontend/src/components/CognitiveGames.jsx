import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Gamepad2,
  Sparkles,
  Heart,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Eye,
  HelpCircle,
  Volume2,
  Smile,
  Users,
  MapPin,
  Calendar,
  Award,
} from 'lucide-react';
import { formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function CognitiveGames({ people = [], memories = [] }) {
  const [activeQuizType, setActiveQuizType] = useState('faces'); // 'faces' or 'memories'
  const [personIndex, setPersonIndex] = useState(0);
  const [memoryIndex, setMemoryIndex] = useState(0);
  const [showClue, setShowClue] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [isCorrect, setIsCorrect] = useState(null); // true, false, or null (revealed directly)
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);

  const validPeople = people.filter((p) => p.photo_url);
  const currentPerson = validPeople[personIndex % (validPeople.length || 1)];

  const validMemories = memories.filter((m) => m.image_url);
  const currentMemory = validMemories[memoryIndex % (validMemories.length || 1)];

  // Generate 3 choices for the current person
  const [choices, setChoices] = useState([]);
  useEffect(() => {
    if (currentPerson && validPeople.length > 0) {
      const others = validPeople
        .filter((p) => p.name !== currentPerson.name)
        .sort(() => 0.5 - Math.random())
        .slice(0, 2);
      setChoices([currentPerson, ...others].sort(() => 0.5 - Math.random()));
    }
  }, [personIndex, people]);

  // Generate 3 location choices for the current memory
  const [memoryChoices, setMemoryChoices] = useState([]);
  useEffect(() => {
    if (currentMemory && validMemories.length > 0) {
      const otherLocs = validMemories
        .filter((m) => m.location && m.location !== currentMemory.location)
        .map((m) => m.location);
      const uniqueOthers = Array.from(new Set(otherLocs)).sort(() => 0.5 - Math.random()).slice(0, 2);
      const fallbackOptions = ['Seattle Waterfront', 'Lavender Cottage Garden', 'Mount Rainier Foothills'];
      while (uniqueOthers.length < 2) {
        const fallback = fallbackOptions.find((f) => f !== currentMemory.location && !uniqueOthers.includes(f));
        if (fallback) uniqueOthers.push(fallback);
        else break;
      }
      const targetLoc = currentMemory.location || 'Maplewood Garden';
      setMemoryChoices([targetLoc, ...uniqueOthers].sort(() => 0.5 - Math.random()));
    }
  }, [memoryIndex, memories]);

  const handleChoiceSelect = (choiceText) => {
    setSelectedChoice(choiceText);
    setIsRevealed(true);
    setTotalAttempts((prev) => prev + 1);

    if (activeQuizType === 'faces') {
      const isRight = choiceText.trim().toLowerCase() === currentPerson.name.trim().toLowerCase();
      setIsCorrect(isRight);

      if (isRight) {
        setCorrectCount((prev) => prev + 1);
        confetti({
          particleCount: 80,
          spread: 65,
          origin: { y: 0.6 },
          colors: ['#10b981', '#34d399', '#f43f5e', '#fbbf24'],
        });
        const speech = `Wonderful! That is right! This is ${currentPerson.name}, your ${currentPerson.relationship}. ${currentPerson.bio || ''}`;
        speakText(speech);
      } else {
        const speech = `That was a great guess! This is actually ${currentPerson.name}, your ${currentPerson.relationship}. ${currentPerson.bio || ''}`;
        speakText(speech);
      }
    } else {
      // Memory location quiz
      const isRight = choiceText.trim().toLowerCase() === (currentMemory.location || '').trim().toLowerCase();
      setIsCorrect(isRight);

      if (isRight) {
        setCorrectCount((prev) => prev + 1);
        confetti({
          particleCount: 80,
          spread: 65,
          origin: { y: 0.6 },
          colors: ['#10b981', '#34d399', '#6366f1', '#fbbf24'],
        });
        const speech = `You remembered! This took place in ${currentMemory.location}. ${currentMemory.title}. ${currentMemory.ai_story || currentMemory.description || ''}`;
        speakText(speech);
      } else {
        const speech = `Close! That was a lovely guess. This memorable day actually took place in ${currentMemory.location || 'a special place'}. ${currentMemory.ai_story || currentMemory.description || ''}`;
        speakText(speech);
      }
    }
  };

  const handleRevealDirectly = () => {
    setSelectedChoice(null);
    setIsCorrect(null);
    setIsRevealed(true);

    if (activeQuizType === 'faces' && currentPerson) {
      const speech = `Here is ${currentPerson.name}, your ${currentPerson.relationship}. ${currentPerson.bio || ''} ${currentPerson.key_memories_summary || ''}`;
      speakText(speech);
    } else if (activeQuizType === 'memories' && currentMemory) {
      const speech = `This wonderful moment is ${currentMemory.title}. It took place in ${currentMemory.location || 'a beautiful place'}. ${currentMemory.ai_story || currentMemory.description || ''}`;
      speakText(speech);
    }
  };

  const handleNextQuiz = () => {
    stopSpeech();
    setShowClue(false);
    setIsRevealed(false);
    setSelectedChoice(null);
    setIsCorrect(null);

    if (activeQuizType === 'faces') {
      setPersonIndex((prev) => prev + 1);
    } else {
      setMemoryIndex((prev) => prev + 1);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold mb-2">
            <Sparkles className="w-4 h-4 text-rose-500" />
            <span>Interactive Reminiscence Quiz</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm">
            Gentle Memory Recall & Reminiscence
          </h1>
          <p className="text-base text-slate-600 mt-1">
            A relaxing, pressure-free way to explore familiar faces and milestones. Take a gentle guess or reveal anytime.
          </p>
        </div>

        {/* Gentle Score / Encouragement Badge */}
        {totalAttempts > 0 && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-bold shadow-xs">
            <Award className="w-4 h-4 text-amber-600" />
            <span>
              {correctCount} / {totalAttempts} Remembered Today
            </span>
          </div>
        )}
      </div>

      {/* Quiz Type Selector */}
      <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs max-w-md">
        <button
          onClick={() => {
            stopSpeech();
            setActiveQuizType('faces');
            setShowClue(false);
            setIsRevealed(false);
            setSelectedChoice(null);
            setIsCorrect(null);
          }}
          className={`flex-1 py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 ${
            activeQuizType === 'faces'
              ? 'bg-rose-500 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Who Is In This Photo?</span>
        </button>

        <button
          onClick={() => {
            stopSpeech();
            setActiveQuizType('memories');
            setShowClue(false);
            setIsRevealed(false);
            setSelectedChoice(null);
            setIsCorrect(null);
          }}
          className={`flex-1 py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 ${
            activeQuizType === 'memories'
              ? 'bg-rose-500 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Remember This Moment</span>
        </button>
      </div>

      {/* Quiz Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-10 border-2 border-amber-100 shadow-md space-y-8 text-slate-800">
        {/* Face Recall Mode */}
        {activeQuizType === 'faces' && currentPerson && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm">
                Who is in this photo with you?
              </h2>
              <p className="text-base text-slate-600 font-medium">
                Take a calm look at this dear face. You can guess, ask for a hint, or reveal who it is.
              </p>
            </div>

            {/* Oversized Photo */}
            <div className="flex justify-center">
              <div className="relative w-full max-w-[18rem] sm:max-w-[20rem] aspect-square rounded-3xl overflow-hidden border-4 border-amber-200 shadow-xl bg-slate-100">
                <img
                  src={formatImageUrl(currentPerson.photo_url)}
                  alt="Loved one"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Gentle Clue Banner */}
            {showClue && !isRevealed && (
              <div className="max-w-xl mx-auto p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-base text-center font-medium animate-fade-in space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block">
                  💡 Gentle Clue
                </span>
                <p>
                  {currentPerson.bio || 'This person loves visiting you and sharing sweet memories.'}
                </p>
              </div>
            )}

            {/* Choices & Buttons */}
            {!isRevealed ? (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {choices.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleChoiceSelect(c.name)}
                      className="p-4 rounded-2xl border-2 border-slate-200 hover:border-rose-400 bg-amber-50/40 hover:bg-rose-50 font-bold text-lg text-slate-800 transition shadow-xs hover:shadow"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => setShowClue(!showClue)}
                    className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm transition flex items-center justify-center gap-2"
                  >
                    <HelpCircle className="w-4 h-4 text-amber-700" />
                    <span>{showClue ? 'Hide Clue' : 'Need a Gentle Clue?'}</span>
                  </button>

                  <button
                    onClick={handleRevealDirectly}
                    className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Reveal Who This Is</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Revealed Answer Card with Accurate Correct / Gentle Incorrect / Direct Reveal Feedback */
              <div
                className={`max-w-xl mx-auto p-6 sm:p-7 rounded-3xl border-2 space-y-4 text-center animate-fade-in shadow-sm ${
                  isCorrect === true
                    ? 'bg-emerald-50 border-emerald-300'
                    : isCorrect === false
                    ? 'bg-rose-50/90 border-rose-300'
                    : 'bg-indigo-50/80 border-indigo-200'
                }`}
              >
                {/* Status Icon */}
                <div
                  className={`inline-flex items-center justify-center w-14 h-14 rounded-full mx-auto ${
                    isCorrect === true
                      ? 'bg-emerald-100 text-emerald-700'
                      : isCorrect === false
                      ? 'bg-rose-100 text-rose-600'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {isCorrect === true ? (
                    <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                  ) : isCorrect === false ? (
                    <Heart className="w-8 h-8 text-rose-500 fill-rose-500" />
                  ) : (
                    <Sparkles className="w-8 h-8 text-indigo-600" />
                  )}
                </div>

                {/* Heading & Person Recognition */}
                <div className="space-y-1">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider block ${
                      isCorrect === true
                        ? 'text-emerald-800'
                        : isCorrect === false
                        ? 'text-rose-700'
                        : 'text-indigo-800'
                    }`}
                  >
                    {isCorrect === true
                      ? 'You Remembered! 🎉'
                      : isCorrect === false
                      ? `Close! A Gentle Reminder ❤️`
                      : 'Memory Refreshed 🌸'}
                  </span>

                  {isCorrect === false && selectedChoice && (
                    <p className="text-xs text-rose-600 font-medium">
                      You guessed <span className="font-bold underline">{selectedChoice}</span> — that was a great try!
                    </p>
                  )}

                  <h3 className="text-3xl font-extrabold text-slate-900 font-serif-warm pt-1">
                    {currentPerson.name}
                  </h3>

                  <div
                    className={`inline-block px-4 py-1 rounded-full font-bold text-sm mt-1 shadow-xs ${
                      isCorrect === true
                        ? 'bg-emerald-600 text-white'
                        : isCorrect === false
                        ? 'bg-rose-500 text-white'
                        : 'bg-indigo-600 text-white'
                    }`}
                  >
                    {currentPerson.relationship}
                  </div>
                </div>

                <p className="text-base text-slate-800 font-medium leading-relaxed pt-1">
                  {currentPerson.bio}
                </p>

                {currentPerson.key_memories_summary && (
                  <p className="text-sm text-slate-700 bg-white/80 p-3.5 rounded-2xl border border-slate-200/80 italic">
                    "{currentPerson.key_memories_summary}"
                  </p>
                )}

                <div className="pt-3">
                  <button
                    onClick={handleNextQuiz}
                    className={`px-8 py-3.5 rounded-2xl text-white font-bold text-base shadow-md transition inline-flex items-center gap-2 ${
                      isCorrect === true
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : isCorrect === false
                        ? 'bg-rose-500 hover:bg-rose-600'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    <span>Next Loved One</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Memory Milestone Mode */}
        {activeQuizType === 'memories' && currentMemory && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm">
                Do you remember where this happy day happened?
              </h2>
              <p className="text-base text-slate-600 font-medium">
                A cherished chapter in your life story.
              </p>
            </div>

            <div className="flex justify-center">
              <div className="relative w-full max-w-lg h-72 sm:h-80 rounded-3xl overflow-hidden border-4 border-amber-200 shadow-xl bg-slate-100">
                <img
                  src={formatImageUrl(currentMemory.image_url)}
                  alt="Memory milestone"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Gentle Clue Banner */}
            {showClue && !isRevealed && (
              <div className="max-w-xl mx-auto p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-base text-center font-medium animate-fade-in space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block">
                  💡 Gentle Clue
                </span>
                <p>
                  {currentMemory.tagged_people
                    ? `You were enjoying this moment with ${currentMemory.tagged_people} during ${currentMemory.date_occurred || 'a special season'}.`
                    : `This memorable day took place during ${currentMemory.date_occurred || 'a wonderful time'}.`}
                </p>
              </div>
            )}

            {/* Choices for Memory Location */}
            {!isRevealed ? (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {memoryChoices.map((loc, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleChoiceSelect(loc)}
                      className="p-4 rounded-2xl border-2 border-slate-200 hover:border-rose-400 bg-amber-50/40 hover:bg-rose-50 font-bold text-base text-slate-800 transition shadow-xs hover:shadow text-center flex items-center justify-center gap-1.5"
                    >
                      <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>{loc}</span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => setShowClue(!showClue)}
                    className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm transition flex items-center justify-center gap-2"
                  >
                    <HelpCircle className="w-4 h-4 text-amber-700" />
                    <span>{showClue ? 'Hide Clue' : 'Need a Gentle Clue?'}</span>
                  </button>

                  <button
                    onClick={handleRevealDirectly}
                    className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Reveal What Happened</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Revealed Story Card with Proper Correct/Incorrect Feedback */
              <div
                className={`max-w-xl mx-auto p-6 sm:p-7 rounded-3xl border-2 space-y-4 text-center animate-fade-in shadow-sm ${
                  isCorrect === true
                    ? 'bg-emerald-50 border-emerald-300'
                    : isCorrect === false
                    ? 'bg-rose-50/90 border-rose-300'
                    : 'bg-amber-50/80 border-amber-200'
                }`}
              >
                <div
                  className={`inline-flex items-center justify-center w-14 h-14 rounded-full mx-auto ${
                    isCorrect === true
                      ? 'bg-emerald-100 text-emerald-700'
                      : isCorrect === false
                      ? 'bg-rose-100 text-rose-600'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {isCorrect === true ? (
                    <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                  ) : isCorrect === false ? (
                    <Heart className="w-8 h-8 text-rose-500 fill-rose-500" />
                  ) : (
                    <Sparkles className="w-8 h-8 text-amber-600" />
                  )}
                </div>

                <div className="space-y-1">
                  <span
                    className={`text-xs font-bold uppercase tracking-wider block ${
                      isCorrect === true
                        ? 'text-emerald-800'
                        : isCorrect === false
                        ? 'text-rose-700'
                        : 'text-amber-800'
                    }`}
                  >
                    {isCorrect === true
                      ? 'You Remembered! 🎉'
                      : isCorrect === false
                      ? 'Close! A Gentle Reminder ❤️'
                      : 'Memory Refreshed 🌸'}
                  </span>

                  {isCorrect === false && selectedChoice && (
                    <p className="text-xs text-rose-600 font-medium">
                      You guessed <span className="font-bold underline">{selectedChoice}</span> — this actually occurred in:
                    </p>
                  )}

                  <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-serif-warm">
                    {currentMemory.title}
                  </h3>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold text-slate-600 pt-1">
                    <span>{currentMemory.date_occurred}</span>
                    <span>•</span>
                    <span className="text-rose-600">{currentMemory.location}</span>
                    {currentMemory.tagged_people && (
                      <>
                        <span>•</span>
                        <span className="text-indigo-700">With {currentMemory.tagged_people}</span>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-base sm:text-lg text-slate-800 font-serif-warm leading-relaxed pt-2">
                  {currentMemory.ai_story || currentMemory.description}
                </p>

                <div className="pt-3">
                  <button
                    onClick={handleNextQuiz}
                    className={`px-8 py-3.5 rounded-2xl text-white font-bold text-base shadow-md transition inline-flex items-center gap-2 ${
                      isCorrect === true
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : isCorrect === false
                        ? 'bg-rose-500 hover:bg-rose-600'
                        : 'bg-rose-500 hover:bg-rose-600'
                    }`}
                  >
                    <span>Explore Another Memory</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  Gamepad2,
  Sparkles,
  Heart,
  Users,
  Grid,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
  Volume2,
  CheckCircle2,
} from 'lucide-react';

import MemoryQuiz from './MemoryQuiz';
import MemoryPairGame from './MemoryPairGame';
import SlidingPuzzle from './SlidingPuzzle';
import DementiaSudoku from './DementiaSudoku';

export default function MemoryGamesHub({
  onNavigateTab,
  onOpenAddModal,
  voiceEnabled = true,
  patientProfile = null,
  initialGame = null,
}) {
  // Current active game: null | 'quiz' | 'pairs' | 'sliding' | 'sudoku'
  const [selectedGame, setSelectedGame] = useState(initialGame);

  const games = [
    {
      id: 'pairs',
      title: 'Family Memory Match',
      badge: 'Pair Matching (6–16 Cards)',
      badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
      icon: Users,
      iconBg: 'bg-rose-100 text-rose-600',
      description:
        'Flip and pair cards featuring familiar family faces and soothing garden scenery. Each match plays a warm voice memory.',
      features: ['Up to 16 Cards', 'Family Photos & Fallbacks', 'Voice Narration', 'Zero Timers'],
      buttonText: 'Play Memory Match',
      buttonBg: 'bg-[#89BE88] hover:bg-[#7EAF7D]',
    },
    {
      id: 'sliding',
      title: 'Memory Sliding Puzzle',
      badge: 'Visual Picture Assembly (3×3 to 5×5)',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
      icon: Grid,
      iconBg: 'bg-blue-100 text-blue-600',
      description:
        'Slide tiles gently into place to reveal cherished family moments. Guaranteed solvable across 3×3, 4×4, and 5×5 challenges.',
      features: ['3×3, 4×4 & 5×5 Boards', 'Memories & Fallback Scenes', 'Guaranteed Solvable', 'Celebratory Confetti'],
      buttonText: 'Play Sliding Puzzle',
      buttonBg: 'bg-[#89BE88] hover:bg-[#7EAF7D]',
    },
    {
      id: 'sudoku',
      title: 'Gentle Picture Sudoku',
      badge: 'Mini-Sudoku (4×4 & 6×6)',
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
      icon: Sparkles,
      iconBg: 'bg-amber-100 text-amber-600',
      description:
        'An adapted mini-puzzle with family photos, sunflowers, and teacups. Solvable logic puzzles across 4×4 and 6×6 grids.',
      features: ['4×4 & 6×6 Grids', 'Photo & Fallback Images', 'Standard to Master Tiers', 'Gentle Voice Hints'],
      buttonText: 'Play Picture Sudoku',
      buttonBg: 'bg-[#89BE88] hover:bg-[#7EAF7D]',
    },
    {
      id: 'quiz',
      title: 'Gentle Memory Quiz',
      badge: 'Cognitive Recall & Trivia',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: HelpCircle,
      iconBg: 'bg-emerald-100 text-emerald-600',
      description:
        'A warm, gentle way to revisit beloved family members, cherished milestones, and familiar places with helpful hints.',
      features: ['Real Patient Records', 'Multiple Choice & Clues', 'Voice Readout', 'Unlimited Clues'],
      buttonText: 'Play Memory Quiz',
      buttonBg: 'bg-[#89BE88] hover:bg-[#7EAF7D]',
    },
  ];

  // Render individual game views when selected
  if (selectedGame === 'quiz') {
    return (
      <MemoryQuiz
        onBackToHub={() => setSelectedGame(null)}
        onNavigateTab={onNavigateTab}
        onOpenAddModal={onOpenAddModal}
        voiceEnabled={voiceEnabled}
        patientProfile={patientProfile}
      />
    );
  }

  if (selectedGame === 'pairs') {
    return <MemoryPairGame onBackToHub={() => setSelectedGame(null)} />;
  }

  if (selectedGame === 'sliding') {
    return <SlidingPuzzle onBackToHub={() => setSelectedGame(null)} />;
  }

  if (selectedGame === 'sudoku') {
    return <DementiaSudoku onBackToHub={() => setSelectedGame(null)} />;
  }

  // Otherwise, render the Central Games Hub
  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fade-in pb-12 select-none">
      {/* Welcome Banner */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#89BE88]" />
            <span>Cognitive Wellness & Familiar Joy</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
            Memento Memory Games Hub
          </h1>
          <p className="text-sm text-[#9AA5B5] max-w-2xl leading-relaxed">
            Calm, joyful, and dementia-friendly activities designed to spark fond memories, encourage gentle focus, and bring a smile to your day.
          </p>
        </div>

        <div className="hidden md:flex shrink-0 w-16 h-16 rounded-2xl bg-[#89BE88]/15 text-[#89BE88] items-center justify-center border border-[#89BE88]/20 shadow-xs">
          <Gamepad2 className="w-8 h-8 text-[#89BE88]" />
        </div>
      </div>

      {/* 4 Games Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {games.map((game) => {
          const Icon = game.icon;
          return (
            <div
              key={game.id}
              className="bg-white rounded-2xl p-6 sm:p-7 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] hover:border-[#89BE88]/50 hover:shadow-md transition-all flex flex-col justify-between group"
            >
              <div className="space-y-4">
                {/* Header row: Icon & Badge */}
                <div className="flex items-center justify-between">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${game.iconBg}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${game.badgeColor}`}
                  >
                    {game.badge}
                  </span>
                </div>

                {/* Title & Description */}
                <div>
                  <h2 className="text-xl font-bold text-[#37384F] group-hover:text-[#4A7B49] transition-colors">
                    {game.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#9AA5B5] mt-1.5 leading-relaxed">
                    {game.description}
                  </p>
                </div>

                {/* Features pills */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {game.features.map((feat, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#F7F7F5] text-[#37384F] border border-[#EAEAEC]"
                    >
                      <CheckCircle2 className="w-3 h-3 text-[#89BE88]" />
                      {feat}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-6 mt-4 border-t border-[#EAEAEC]">
                <button
                  onClick={() => setSelectedGame(game.id)}
                  className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-sm shadow-sm transition-all flex items-center justify-center gap-2 group-hover:translate-x-0.5 ${game.buttonBg}`}
                >
                  <span>{game.buttonText}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gentle Caregiver / Patient Reassurance Banner */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAEAEC] shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-[#37384F] uppercase tracking-wider mb-3">
          <ShieldCheck className="w-4 h-4 text-[#89BE88]" />
          <span>Our Dementia-Friendly Promise</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#9AA5B5]">
          <div className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC]/60 space-y-1">
            <span className="font-semibold text-[#37384F] block">Zero Time Limits</span>
            <p className="leading-relaxed">
              No countdown clocks or rushing. Patients can take all the quiet time they need to observe and enjoy.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC]/60 space-y-1">
            <span className="font-semibold text-[#37384F] block">No Failure Feedback</span>
            <p className="leading-relaxed">
              No buzzers, negative red crosses, or score penalties. Every attempt is met with warmth and encouragement.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC]/60 space-y-1">
            <span className="font-semibold text-[#37384F] block">Voice & Story Narration</span>
            <p className="leading-relaxed">
              Recognizable family memories and gentle steps can be read aloud automatically using warm Web Speech audio.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

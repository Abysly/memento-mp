import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Sparkles,
  Heart,
  Volume2,
  VolumeX,
  RotateCcw,
  CheckCircle2,
  Users,
  Grid,
} from 'lucide-react';
import { getPeople, getMemories, formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

// Fallback high-contrast, peaceful, high-res stock assets if no user uploads exist
const DEFAULT_STOCK_PAIRS = [
  {
    key: 'sunflower',
    name: 'Golden Sunflower',
    relationship: 'Bright Summer Blossom',
    image: 'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Golden Sunflower! A warm, bright summer flower.',
  },
  {
    key: 'teacup',
    name: 'Warm Cup of Tea',
    relationship: 'Cozy Afternoon Comfort',
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Cup of Tea! Warm, comforting, and cozy.',
  },
  {
    key: 'robin',
    name: 'Garden Songbird',
    relationship: 'Friendly Feathered Visitor',
    image: 'https://images.unsplash.com/photo-1555169062-013468b47731?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Garden Songbird! Singing gently in the garden.',
  },
  {
    key: 'cottage',
    name: 'Peaceful Home',
    relationship: 'Safe & Loved Haven',
    image: 'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Peaceful Home! You are always safe, loved, and at home.',
  },
  {
    key: 'lavender',
    name: 'Calming Lavender',
    relationship: 'Gentle Garden Herbs',
    image: 'https://images.unsplash.com/photo-1528183429752-a97d0bf99b5a?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Calming Lavender! Sweet and peaceful.',
  },
  {
    key: 'puppy',
    name: 'Golden Retriever Pup',
    relationship: 'Playful Faithful Friend',
    image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Golden Puppy! A loyal and loving friend.',
  },
  {
    key: 'orchard',
    name: 'Country Apple Orchard',
    relationship: 'Autumn Harvest Bounty',
    image: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Apple Orchard! Fresh, crisp, and sweet.',
  },
  {
    key: 'fireplace',
    name: 'Cozy Library Fireplace',
    relationship: 'Warm Fireside Reading',
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Fireside Library! Warm, quiet, and comforting.',
  },
  {
    key: 'roses',
    name: 'Blooming Pink Roses',
    relationship: 'Fragrant Garden Trellis',
    image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Blooming Roses! Delicate and beautiful.',
  },
  {
    key: 'lake',
    name: 'Peaceful Mountain Lake',
    relationship: 'Serene Nature Walk',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Peaceful Lake! Fresh morning air and calm waters.',
  },
  {
    key: 'gramophone',
    name: 'Vintage Gramophone',
    relationship: 'Cherished Melodies',
    image: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Vintage Music Box! Playing beloved songs of the past.',
  },
  {
    key: 'maple',
    name: 'Golden Maple Tree',
    relationship: 'Gentle Autumn Sunlight',
    image: 'https://images.unsplash.com/photo-1507721999472-8ed4421c4af2?auto=format&fit=crop&w=600&q=80',
    type: 'stock',
    narration: 'You found the Golden Maple! Shimmering with warm autumn gold.',
  },
];

// Helper to play a soft, reassuring chime using Web Audio API
const playWarmChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.1);
      gain.gain.setValueAtTime(0, now + idx * 0.1);
      gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.1 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.6);
    });
  } catch (e) {
    // Audio context not allowed or unsupported; safe fallback
  }
};

export default function MemoryPairGame({ onBackToHub, voiceEnabled = true }) {
  // Grid size options:
  // '2x3' (3 pairs / 6 cards - Gentle)
  // '2x4' (4 pairs / 8 cards - Standard)
  // '3x4' (6 pairs / 12 cards - Challenging)
  // '4x4' (8 pairs / 16 cards - Master)
  const [gridSize, setGridSize] = useState('2x4');
  const [cards, setCards] = useState([]);
  const [flippedIndices, setFlippedIndices] = useState([]);
  const [matchedItemIds, setMatchedItemIds] = useState(new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [availableItems, setAvailableItems] = useState([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [currentMatchNarrative, setCurrentMatchNarrative] = useState('');

  // 1. Fetch people and memories from backend
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [peopleData, memoriesData] = await Promise.all([
        getPeople().catch(() => []),
        getMemories().catch(() => []),
      ]);

      const items = [];

      // Prioritize family members with photos
      if (Array.isArray(peopleData)) {
        peopleData
          .filter((p) => p.photo_url)
          .forEach((p) => {
            items.push({
              id: `person-${p.id}`,
              name: p.name,
              relationship: p.relationship || 'Loved One',
              image: formatImageUrl(p.photo_url),
              type: 'person',
              narration: `You found ${p.name}! ${p.name} is your ${p.relationship || 'loved one'}.`,
            });
          });
      }

      // Add memory photos
      if (Array.isArray(memoriesData)) {
        memoriesData
          .filter((m) => m.image_url)
          .forEach((m) => {
            items.push({
              id: `memory-${m.id}`,
              name: m.title || 'Family Memory',
              relationship: m.era || m.location || 'Cherished Memory',
              image: formatImageUrl(m.image_url),
              type: 'memory',
              narration: `You found ${m.title || 'a special memory'}! What a wonderful moment.`,
            });
          });
      }

      setAvailableItems(items);
    } catch (err) {
      console.warn('Could not load people or memories for pair game:', err);
      setAvailableItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    return () => stopSpeech();
  }, [loadData]);

  // Determine pair count based on grid size
  const getPairsCount = (size) => {
    switch (size) {
      case '2x3':
        return 3;
      case '2x4':
        return 4;
      case '3x4':
        return 6;
      case '4x4':
        return 8;
      default:
        return 4;
    }
  };

  // 2. Initialize Game Board when data or gridSize changes
  const startNewGame = useCallback(() => {
    stopSpeech();
    setFlippedIndices([]);
    setMatchedItemIds(new Set());
    setIsProcessing(false);
    setIsCompleted(false);
    setCurrentMatchNarrative('');

    const targetPairsCount = getPairsCount(gridSize);

    // Shuffle and pick real items first
    const shuffledReal = [...availableItems].sort(() => 0.5 - Math.random());
    const selectedPairs = shuffledReal.slice(0, targetPairsCount);

    // Supplement with friendly stock items if fewer real photos exist (or if 0 user uploads)
    if (selectedPairs.length < targetPairsCount) {
      const needed = targetPairsCount - selectedPairs.length;
      const shuffledStock = [...DEFAULT_STOCK_PAIRS].sort(() => 0.5 - Math.random());
      for (let i = 0; i < needed; i++) {
        const stockItem = shuffledStock[i % shuffledStock.length];
        selectedPairs.push({
          id: `stock-${stockItem.key}-${Date.now()}-${i}`,
          ...stockItem,
        });
      }
    }

    // Duplicate each item to create pairs and assign unique card identifiers
    const boardCards = [];
    selectedPairs.forEach((item, pairIdx) => {
      boardCards.push({
        cardUid: `pair-${pairIdx}-card-A`,
        pairId: item.id,
        item,
      });
      boardCards.push({
        cardUid: `pair-${pairIdx}-card-B`,
        pairId: item.id,
        item,
      });
    });

    // Shuffle the deck thoroughly
    boardCards.sort(() => 0.5 - Math.random());
    setCards(boardCards);
  }, [availableItems, gridSize]);

  useEffect(() => {
    if (!isLoading) {
      startNewGame();
    }
  }, [isLoading, gridSize, startNewGame]);

  // 3. Card click handler
  const handleCardClick = (index) => {
    if (isProcessing) return;
    if (flippedIndices.includes(index)) return;
    if (matchedItemIds.has(cards[index]?.pairId)) return;

    const newFlipped = [...flippedIndices, index];
    setFlippedIndices(newFlipped);

    if (newFlipped.length === 2) {
      setIsProcessing(true);
      const [firstIdx, secondIdx] = newFlipped;
      const firstCard = cards[firstIdx];
      const secondCard = cards[secondIdx];

      if (firstCard.pairId === secondCard.pairId) {
        // MATCH FOUND!
        const matchedItem = firstCard.item;
        const newMatched = new Set(matchedItemIds);
        newMatched.add(firstCard.pairId);
        setMatchedItemIds(newMatched);
        setFlippedIndices([]);
        setIsProcessing(false);

        // Positive Celebrations
        playWarmChime();
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });

        setCurrentMatchNarrative(matchedItem.narration);
        if (voiceEnabled) {
          speakText(matchedItem.narration);
        }

        // Check if all pairs are matched
        const totalPairs = cards.length / 2;
        if (newMatched.size >= totalPairs) {
          setIsCompleted(true);
          confetti({
            particleCount: 100,
            spread: 90,
            origin: { y: 0.5 },
          });
          const winMessage = `Wonderful job! You found all ${totalPairs} matching pairs of loved ones and peaceful memories!`;
          setTimeout(() => {
            if (voiceEnabled) speakText(winMessage);
          }, 800);
        }
      } else {
        // NO MATCH - Gentle reset, zero penalty or buzzer
        setTimeout(() => {
          setFlippedIndices([]);
          setIsProcessing(false);
        }, 1100);
      }
    }
  };

  const totalPairsCount = cards.length / 2;
  const currentMatchedPairs = matchedItemIds.size;

  // Grid styling based on dimensions
  const getGridColsClass = () => {
    switch (gridSize) {
      case '2x3':
        return 'grid-cols-3 max-w-xl';
      case '2x4':
        return 'grid-cols-2 sm:grid-cols-4 max-w-2xl';
      case '3x4':
        return 'grid-cols-3 sm:grid-cols-4 max-w-2xl';
      case '4x4':
        return 'grid-cols-2 sm:grid-cols-4 max-w-2xl';
      default:
        return 'grid-cols-2 sm:grid-cols-4 max-w-2xl';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-12 select-none">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {onBackToHub && (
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
        )}

        {/* Controls: Difficulty & Reset */}
        <div className="flex items-center gap-2.5">
          {/* Difficulty selector (easiest 2x2 removed, 2x3, 2x4, 3x4, 4x4 available) */}
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#EAEAEC] shadow-sm">
            {[
              { id: '2x3', label: 'Gentle (6 Cards)' },
              { id: '2x4', label: 'Standard (8 Cards)' },
              { id: '3x4', label: 'Challenging (12 Cards)' },
              { id: '4x4', label: 'Master (16 Cards)' },
            ].map((mode) => (
              <button
                key={mode.id}
                onClick={() => setGridSize(mode.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  gridSize === mode.id
                    ? 'bg-[#89BE88] text-white shadow-xs'
                    : 'text-[#9AA5B5] hover:text-[#37384F]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            onClick={startNewGame}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors shadow-sm"
            title="Shuffle & Play Again"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#9AA5B5]" />
            Shuffle
          </button>
        </div>
      </div>

      {/* Main Game Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)]">
        {/* Title & Reassurance */}
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Family & Memory Pairing</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#37384F]">
              Family Memory Match
            </h2>
            <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5">
              Tap any two cards to reveal familiar faces and cherished moments.
            </p>
          </div>

          {/* Progress pill */}
          <div className="px-4 py-2 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC] text-xs font-semibold text-[#37384F] flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#89BE88] fill-[#89BE88]" />
            <span>
              Pairs Matched: {currentMatchedPairs} / {totalPairsCount}
            </span>
          </div>
        </div>

        {/* Narrative Banner when a match is found */}
        {currentMatchNarrative && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 text-emerald-900 text-sm font-medium flex items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{currentMatchNarrative}</span>
            </div>
            <button
              onClick={() => speakText(currentMatchNarrative)}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors"
              title="Repeat story"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 3D Flip Card Board */}
        <div className={`grid gap-3 sm:gap-4 mx-auto ${getGridColsClass()}`}>
          {cards.map((card, idx) => {
            const isFlipped = flippedIndices.includes(idx);
            const isMatched = matchedItemIds.has(card.pairId);
            const isRevealed = isFlipped || isMatched;

            return (
              <div
                key={card.cardUid}
                onClick={() => handleCardClick(idx)}
                className={`relative aspect-square cursor-pointer transition-transform duration-200 active:scale-95 ${
                  isMatched ? 'cursor-default' : 'hover:scale-[1.02]'
                }`}
                style={{ perspective: '1000px' }}
              >
                {/* Inner flipper container */}
                <div
                  className="w-full h-full relative rounded-2xl transition-transform duration-500 shadow-sm"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isRevealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {/* FACE DOWN (Card Back) */}
                  <div
                    className="absolute inset-0 w-full h-full rounded-2xl bg-gradient-to-br from-[#89BE88]/90 to-[#7EAF7D] p-3 flex flex-col items-center justify-center text-white border-2 border-[#89BE88]/40 shadow-xs select-none"
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/20 flex items-center justify-center mb-1.5">
                      <Heart className="w-5 h-5 sm:w-6 sm:h-6 text-white fill-white/40" />
                    </div>
                    <span className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase opacity-90">
                      Memento
                    </span>
                  </div>

                  {/* FACE UP (Card Front) */}
                  <div
                    className={`absolute inset-0 w-full h-full rounded-2xl bg-white border-2 overflow-hidden flex flex-col select-none ${
                      isMatched
                        ? 'border-emerald-400 ring-2 ring-emerald-200'
                        : 'border-[#89BE88]'
                    }`}
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    {/* Photo with Fallback handler */}
                    <div className="relative flex-1 w-full bg-[#F7F7F5] overflow-hidden">
                      <img
                        src={card.item.image}
                        alt={card.item.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src =
                            'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=600&q=80';
                        }}
                      />
                      {isMatched && (
                        <div className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    {/* Card Title & Relationship */}
                    <div className="p-2 sm:p-2.5 bg-white text-center border-t border-[#EAEAEC]">
                      <h4 className="text-xs sm:text-sm font-bold text-[#37384F] truncate">
                        {card.item.name}
                      </h4>
                      <p className="text-[10px] sm:text-xs text-[#9AA5B5] truncate">
                        {card.item.relationship}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Completion Modal / Victory Banner */}
        {isCompleted && (
          <div className="mt-8 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center animate-fade-in max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-emerald-900 mb-1">
              Splendid Job! You Solved the Pairs!
            </h3>
            <p className="text-xs text-emerald-700 mb-4">
              All {totalPairsCount} pairs found smoothly. Reconnecting with familiar memories brings peace and joy.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={startNewGame}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#89BE88] hover:bg-[#7EAF7D] transition-colors shadow-sm"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              {onBackToHub && (
                <button
                  onClick={onBackToHub}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors"
                >
                  Games Hub
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dementia Friendly Reassurance Footer */}
      <div className="bg-white rounded-2xl p-5 border border-[#EAEAEC] shadow-xs">
        <h4 className="text-xs font-bold text-[#37384F] uppercase tracking-wider mb-2 flex items-center gap-2">
          <Heart className="w-3.5 h-3.5 text-[#89BE88]" />
          Caregiver & Patient Comfort
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#9AA5B5]">
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Real Family Focus</span>
            Real faces of children, spouses, and memories are shown first to foster loving recognition.
          </div>
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Calming Fallback Gallery</span>
            Comforting gardens, teacups, and songbirds appear automatically if photos are needed.
          </div>
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Zero Frustration</span>
            No timers, scores, or buzzers. Take all the peaceful time you need.
          </div>
        </div>
      </div>
    </div>
  );
}

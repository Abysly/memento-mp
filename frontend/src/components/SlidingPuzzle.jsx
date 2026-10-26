import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Sparkles,
  Heart,
  Volume2,
  RotateCcw,
  CheckCircle2,
  HelpCircle,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Eye,
} from 'lucide-react';
import { getMemories, formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

// Fallback high-res warm memory scenes if no user memories exist
const DEFAULT_MEMORY_IMAGES = [
  {
    id: 'default-garden',
    title: 'Sunny Garden Gazebo',
    location: 'Lavender Garden',
    era: 'Peaceful Morning',
    image_url: 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=800&q=80',
    story: 'A sunny afternoon walking through fragrant purple lavender and peaceful garden gazebos.',
  },
  {
    id: 'default-lake',
    title: 'Peaceful Mountain Lake Cabin',
    location: 'Emerald Lake',
    era: 'Summer Getaway',
    image_url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
    story: 'Fresh mountain air, sparkling blue water, and cozy memories by the tall evergreen pines.',
  },
  {
    id: 'default-cottage',
    title: 'Cozy Countryside Porch',
    location: 'Rosewood Cottage',
    era: 'Spring Blossom',
    image_url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
    story: 'Warm sunshine on the wooden porch enjoying tea, potted flowers, and quiet bird songs.',
  },
  {
    id: 'default-sunset',
    title: 'Golden Sunset Beach Walk',
    location: 'Pacific Shoreline',
    era: 'Golden Hour',
    image_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    story: 'The sound of gentle ocean waves rolling on the soft sand beneath a shimmering amber sunset.',
  },
  {
    id: 'default-autumn',
    title: 'Autumn Maple Forest Trail',
    location: 'Maple Valley Path',
    era: 'Autumn Harmony',
    image_url: 'https://images.unsplash.com/photo-1507721999472-8ed4421c4af2?auto=format&fit=crop&w=800&q=80',
    story: 'Walking along golden red leaves rustling softly in the crisp, refreshing autumn breeze.',
  },
  {
    id: 'default-fireplace',
    title: 'Cozy Hearthside Reading',
    location: 'Home Fireside',
    era: 'Winter Warmth',
    image_url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80',
    story: 'Curled up by the crackling brick fireplace with a hot cup of cider and a favorite book.',
  },
];

// Helper to play a soft, reassuring chime using Web Audio API
const playWarmChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.1);
      gain.gain.setValueAtTime(0, now + idx * 0.1);
      gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.1 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.65);
    });
  } catch (e) {
    // Audio unsupported; safe fallback
  }
};

export default function SlidingPuzzle({ onBackToHub, voiceEnabled = true }) {
  // Grid dimension options:
  // 3 for 3x3 (8 tiles + 1 blank - Standard)
  // 4 for 4x4 (15 tiles + 1 blank - Challenging)
  // 5 for 5x5 (24 tiles + 1 blank - Master)
  const [gridDim, setGridDim] = useState(3);
  const [memoriesList, setMemoriesList] = useState([]);
  const [selectedMemoryIndex, setSelectedMemoryIndex] = useState(0);
  const [board, setBoard] = useState([]); // Array of tile original indices (blank is gridDim*gridDim - 1)
  const [blankIndex, setBlankIndex] = useState(8);
  const [isCompleted, setIsCompleted] = useState(false);
  const [moveCount, setMoveCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [showOriginalPreview, setShowOriginalPreview] = useState(false);

  const totalTiles = gridDim * gridDim;
  const blankValue = totalTiles - 1;

  // 1. Fetch memories from backend with automatic fallback gallery
  const loadMemories = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getMemories().catch(() => []);
      const valid = Array.isArray(data)
        ? data
            .filter((m) => m.image_url)
            .map((m) => ({
              id: m.id,
              title: m.title || 'Beloved Memory',
              location: m.location || 'Familiar Place',
              era: m.era || 'Cherished Times',
              image_url: formatImageUrl(m.image_url),
              story: m.description || m.title || 'A beautiful memory to treasure.',
            }))
        : [];

      // If user uploaded memories exist, prioritize them, followed by default stock fallbacks
      if (valid.length > 0) {
        setMemoriesList([...valid, ...DEFAULT_MEMORY_IMAGES]);
      } else {
        // Zero user uploads: use complete rich scenic fallback gallery
        setMemoriesList(DEFAULT_MEMORY_IMAGES);
      }
    } catch (err) {
      console.warn('Error loading memories for puzzle:', err);
      setMemoriesList(DEFAULT_MEMORY_IMAGES);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMemories();
    return () => stopSpeech();
  }, [loadMemories]);

  // Current active memory photo
  const currentMemory = memoriesList[selectedMemoryIndex] || DEFAULT_MEMORY_IMAGES[0];

  // Helper to check valid adjacent tiles
  const getAdjacentIndices = useCallback(
    (idx, dim) => {
      const adj = [];
      const row = Math.floor(idx / dim);
      const col = idx % dim;

      if (row > 0) adj.push(idx - dim); // Up
      if (row < dim - 1) adj.push(idx + dim); // Down
      if (col > 0) adj.push(idx - 1); // Left
      if (col < dim - 1) adj.push(idx + 1); // Right

      return adj;
    },
    []
  );

  // 2. Guaranteed Solvable Shuffle via Backward Moves from Solved State
  const initBoard = useCallback(() => {
    stopSpeech();
    setIsCompleted(false);
    setMoveCount(0);

    const solved = Array.from({ length: totalTiles }, (_, i) => i);
    let curBlank = totalTiles - 1;
    let prevMove = -1;

    // Number of shuffle moves scaled to difficulty
    // 3x3: 16-22 moves
    // 4x4: 32-42 moves
    // 5x5: 50-65 moves
    const shuffleSteps = gridDim === 3 ? 18 : gridDim === 4 ? 36 : 56;

    for (let step = 0; step < shuffleSteps; step++) {
      const neighbors = getAdjacentIndices(curBlank, gridDim).filter((n) => n !== prevMove);
      const nextMove = neighbors[Math.floor(Math.random() * neighbors.length)];
      // Swap blank with chosen neighbor
      solved[curBlank] = solved[nextMove];
      solved[nextMove] = blankValue;
      prevMove = curBlank;
      curBlank = nextMove;
    }

    setBoard(solved);
    setBlankIndex(curBlank);
  }, [totalTiles, blankValue, gridDim, getAdjacentIndices]);

  useEffect(() => {
    if (!isLoading && memoriesList.length > 0) {
      initBoard();
    }
  }, [gridDim, selectedMemoryIndex, isLoading, memoriesList, initBoard]);

  // 3. Tile Click & Slide
  const handleTileClick = (clickedIndex) => {
    if (isCompleted) return;
    if (clickedIndex === blankIndex) return;

    const neighbors = getAdjacentIndices(blankIndex, gridDim);
    if (!neighbors.includes(clickedIndex)) return; // Only allow sliding adjacent tiles

    // Slide tile into blank space
    const newBoard = [...board];
    newBoard[blankIndex] = board[clickedIndex];
    newBoard[clickedIndex] = blankValue;

    setBoard(newBoard);
    setBlankIndex(clickedIndex);
    setMoveCount((c) => c + 1);

    // Check if solved
    const isSolved = newBoard.every((val, idx) => val === idx);
    if (isSolved) {
      setIsCompleted(true);
      playWarmChime();
      confetti({
        particleCount: 75,
        spread: 80,
        origin: { y: 0.6 },
      });

      const completionText = `Wonderful! You gently completed the puzzle: ${currentMemory.title}. ${currentMemory.story}`;
      setTimeout(() => {
        if (voiceEnabled) speakText(completionText);
      }, 500);
    }
  };

  // Next / Previous memory selector
  const handleNextMemory = () => {
    if (memoriesList.length <= 1) return;
    setSelectedMemoryIndex((prev) => (prev + 1) % memoriesList.length);
  };

  const handlePrevMemory = () => {
    if (memoriesList.length <= 1) return;
    setSelectedMemoryIndex((prev) => (prev - 1 + memoriesList.length) % memoriesList.length);
  };

  // Grid column CSS style based on gridDim
  const getGridStyle = () => {
    return {
      gridTemplateColumns: `repeat(${gridDim}, minmax(0, 1fr))`,
    };
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-12 select-none">
      {/* Header Bar */}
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
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Difficulty selector (easiest 2x2 removed, 3x3, 4x4, 5x5 available) */}
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#EAEAEC] shadow-sm">
            {[
              { dim: 3, label: 'Standard (3×3)' },
              { dim: 4, label: 'Challenging (4×4)' },
              { dim: 5, label: 'Master (5×5)' },
            ].map((mode) => (
              <button
                key={mode.dim}
                onClick={() => setGridDim(mode.dim)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  gridDim === mode.dim
                    ? 'bg-[#89BE88] text-white shadow-xs'
                    : 'text-[#9AA5B5] hover:text-[#37384F]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Toggle Number Guides */}
          <button
            onClick={() => setShowNumbers(!showNumbers)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors shadow-sm flex items-center gap-1.5 ${
              showNumbers
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-white text-[#9AA5B5] border-[#EAEAEC] hover:text-[#37384F]'
            }`}
            title="Toggle helper numbers on tiles"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Numbers {showNumbers ? 'On' : 'Off'}</span>
          </button>

          {/* Reset / Shuffle */}
          <button
            onClick={initBoard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors shadow-sm"
            title="Shuffle puzzle again"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#9AA5B5]" />
            Shuffle
          </button>
        </div>
      </div>

      {/* Main Puzzle Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)]">
        {/* Title & Photo Switcher */}
        <div className="mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Visual Assembly & Recall</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#37384F]">
              Memory Sliding Puzzle
            </h2>
            <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5">
              Tap any tile neighboring the blank space to slide it gently into place.
            </p>
          </div>

          {/* Memory Picture Carousel Selector */}
          <div className="flex items-center gap-2 bg-[#F7F7F5] p-1.5 rounded-xl border border-[#EAEAEC]">
            <button
              onClick={handlePrevMemory}
              disabled={memoriesList.length <= 1}
              className="p-1.5 rounded-lg text-[#37384F] hover:bg-white disabled:opacity-30 transition-colors"
              title="Previous photo"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-2 text-center max-w-[160px] sm:max-w-[200px]">
              <span className="text-xs font-bold text-[#37384F] block truncate">
                {currentMemory.title}
              </span>
              <span className="text-[10px] text-[#9AA5B5] block truncate">
                {currentMemory.era || currentMemory.location}
              </span>
            </div>
            <button
              onClick={handleNextMemory}
              disabled={memoriesList.length <= 1}
              className="p-1.5 rounded-lg text-[#37384F] hover:bg-white disabled:opacity-30 transition-colors"
              title="Next photo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Puzzle Board & Preview Container */}
        <div className="flex flex-col lg:flex-row items-center justify-center gap-8 my-4">
          {/* Sliced Tile Board */}
          <div
            className="p-3 rounded-2xl bg-[#F7F7F5] border-2 border-[#EAEAEC] shadow-inner max-w-md w-full"
            style={{ aspectRatio: '1 / 1' }}
          >
            <div className="grid gap-1.5 w-full h-full" style={getGridStyle()}>
              {board.map((tileOrigIdx, curIdx) => {
                const isBlank = tileOrigIdx === blankValue;

                // When completed, render the solved blank tile fully with photo!
                if (isBlank && !isCompleted) {
                  return (
                    <div
                      key={`blank-${curIdx}`}
                      className="w-full h-full rounded-xl bg-white/70 border-2 border-dashed border-[#89BE88]/40 flex items-center justify-center text-[#9AA5B5]"
                    >
                      <span className="text-[10px] uppercase font-bold tracking-wider opacity-60">
                        Slide Here
                      </span>
                    </div>
                  );
                }

                // Calculate slice coordinate
                const origRow = Math.floor(tileOrigIdx / gridDim);
                const origCol = tileOrigIdx % gridDim;
                const posX = (origCol / (gridDim - 1)) * 100;
                const posY = (origRow / (gridDim - 1)) * 100;

                const isMovable =
                  !isCompleted && getAdjacentIndices(blankIndex, gridDim).includes(curIdx);

                return (
                  <button
                    key={`tile-${tileOrigIdx}`}
                    onClick={() => handleTileClick(curIdx)}
                    disabled={isCompleted || !isMovable}
                    className={`w-full h-full rounded-xl relative overflow-hidden transition-all duration-150 select-none ${
                      isCompleted
                        ? 'cursor-default ring-1 ring-emerald-300'
                        : isMovable
                        ? 'cursor-pointer hover:ring-2 hover:ring-[#89BE88] active:scale-95 shadow-sm'
                        : 'cursor-default opacity-90'
                    }`}
                    style={{
                      backgroundImage: `url(${currentMemory.image_url})`,
                      backgroundSize: `${gridDim * 100}% ${gridDim * 100}%`,
                      backgroundPosition: `${posX}% ${posY}%`,
                    }}
                  >
                    {/* Optional helper number badge */}
                    {showNumbers && (
                      <span className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                        {tileOrigIdx + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Guide preview side card */}
          <div className="w-full lg:w-64 flex flex-col items-center text-center space-y-3">
            <div className="w-48 h-48 rounded-2xl overflow-hidden border-2 border-[#EAEAEC] shadow-sm relative group bg-[#F7F7F5]">
              <img
                src={currentMemory.image_url}
                alt={currentMemory.title}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = DEFAULT_MEMORY_IMAGES[0].image_url;
                }}
              />
              <span className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded-lg bg-black/60 text-white text-[10px] font-semibold backdrop-blur-xs">
                Target Picture
              </span>
            </div>

            <div className="text-xs text-[#9AA5B5] max-w-xs leading-relaxed">
              <span className="font-semibold text-[#37384F] block mb-0.5">
                {currentMemory.title}
              </span>
              {currentMemory.story}
            </div>

            <button
              onClick={() => speakText(`${currentMemory.title}. ${currentMemory.story}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EAEAEC] text-xs font-medium text-[#37384F] hover:bg-[#F7F7F5] transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#89BE88]" />
              Read memory story
            </button>
          </div>
        </div>

        {/* Completion Modal / Victory Banner */}
        {isCompleted && (
          <div className="mt-8 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center animate-fade-in max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-emerald-900 mb-1">
              Memory Restored Beautifully!
            </h3>
            <p className="text-xs text-emerald-700 mb-4">
              You gently assembled all tiles into the complete cherished image in {moveCount} peaceful moves.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={initBoard}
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
          Solvable Guarantee & Dementia Peace
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#9AA5B5]">
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Always Solvable</span>
            Every puzzle is shuffled purely by making valid moves backward from the solution.
          </div>
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Automatic Fallback Scenes</span>
            If you have no uploaded photos yet, soothing gardens and lakes are available instantly.
          </div>
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Helper Numbers Option</span>
            Toggle numbers on or off at any moment if you ever desire a little guidance.
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Sparkles,
  RefreshCw,
  Lightbulb,
  CheckCircle2,
  Heart,
  Volume2,
  Image as ImageIcon,
  Grid,
} from 'lucide-react';
import { getPeople, getMemories, formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

// Base valid 4x4 Sudoku solutions
const BASE_4X4_SOLUTIONS = [
  [
    [1, 2, 3, 4],
    [3, 4, 1, 2],
    [2, 1, 4, 3],
    [4, 3, 2, 1],
  ],
  [
    [1, 3, 4, 2],
    [4, 2, 1, 3],
    [3, 1, 2, 4],
    [2, 4, 3, 1],
  ],
  [
    [2, 4, 1, 3],
    [1, 3, 2, 4],
    [4, 2, 3, 1],
    [3, 1, 4, 2],
  ],
  [
    [4, 1, 2, 3],
    [2, 3, 4, 1],
    [3, 2, 1, 4],
    [1, 4, 3, 2],
  ],
];

// Base valid 6x6 Sudoku solutions (2x3 blocks)
const BASE_6X6_SOLUTIONS = [
  [
    [1, 2, 3, 4, 5, 6],
    [4, 5, 6, 1, 2, 3],
    [2, 3, 1, 5, 6, 4],
    [5, 6, 4, 2, 3, 1],
    [3, 1, 2, 6, 4, 5],
    [6, 4, 5, 3, 1, 2],
  ],
  [
    [2, 4, 6, 1, 3, 5],
    [1, 3, 5, 2, 4, 6],
    [4, 6, 2, 3, 5, 1],
    [3, 5, 1, 4, 6, 2],
    [6, 2, 4, 5, 1, 3],
    [5, 1, 3, 6, 2, 4],
  ],
];

// Curated soothing fallback image items if user has 0 uploaded photos
const DEFAULT_FALLBACK_IMAGES = [
  {
    symbol: '🌻',
    name: 'Sunflower',
    image: 'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=300&q=80',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    symbol: '🏡',
    name: 'Cozy Cottage',
    image: 'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=300&q=80',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    symbol: '☕',
    name: 'Warm Teacup',
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=300&q=80',
    color: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  {
    symbol: '🕊️',
    name: 'Gentle Dove',
    image: 'https://images.unsplash.com/photo-1555169062-013468b47731?auto=format&fit=crop&w=300&q=80',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    symbol: '🐕',
    name: 'Golden Pup',
    image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=300&q=80',
    color: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  },
  {
    symbol: '🌾',
    name: 'Lavender Garden',
    image: 'https://images.unsplash.com/photo-1528183429752-a97d0bf99b5a?auto=format&fit=crop&w=300&q=80',
    color: 'bg-purple-50 text-purple-700 border-purple-200',
  },
];

export default function DementiaSudoku({ onBackToHub }) {
  // Grid size: '4x4' or '6x6'
  const [gridSize, setGridSize] = useState('4x4');
  const [themeKey, setThemeKey] = useState('pictures'); // 'pictures' or 'numbers'
  const [board, setBoard] = useState([]);
  const [solution, setSolution] = useState([]);
  const [originalMask, setOriginalMask] = useState([]); // true if cell was initially given
  const [selectedCell, setSelectedCell] = useState(null); // { row, col }
  const [highlightedCell, setHighlightedCell] = useState(null); // for hint
  const [isCompleted, setIsCompleted] = useState(false);
  const [message, setMessage] = useState('Select an empty tile and pick the matching friend!');

  // Difficulty blanks count (easiest 2-4 blanks removed; higher difficulty 6, 8, 10 for 4x4; 14, 18, 22 for 6x6)
  const [difficultyTier, setDifficultyTier] = useState('standard'); // 'standard' | 'challenging' | 'master'

  // Dynamic items list populated with real family/memories + fallbacks
  const [pictureItems, setPictureItems] = useState(DEFAULT_FALLBACK_IMAGES);
  const [isLoadingImages, setIsLoadingImages] = useState(true);

  const dim = gridSize === '4x4' ? 4 : 6;

  // 1. Load real family photos and memories, supplementing with fallbacks
  const loadImages = useCallback(async () => {
    setIsLoadingImages(true);
    try {
      const [peopleData, memoriesData] = await Promise.all([
        getPeople().catch(() => []),
        getMemories().catch(() => []),
      ]);

      const realItems = [];

      // Add people photos
      if (Array.isArray(peopleData)) {
        peopleData
          .filter((p) => p.photo_url)
          .forEach((p) => {
            realItems.push({
              name: p.name,
              image: formatImageUrl(p.photo_url),
              color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
              symbol: '👤',
            });
          });
      }

      // Add memories photos
      if (Array.isArray(memoriesData)) {
        memoriesData
          .filter((m) => m.image_url)
          .forEach((m) => {
            realItems.push({
              name: m.title || 'Memory',
              image: formatImageUrl(m.image_url),
              color: 'bg-blue-50 text-blue-800 border-blue-200',
              symbol: '🖼️',
            });
          });
      }

      // Fill remaining required slots (up to 6) from DEFAULT_FALLBACK_IMAGES
      const combined = [...realItems];
      DEFAULT_FALLBACK_IMAGES.forEach((fallback) => {
        if (combined.length < 6) {
          combined.push(fallback);
        }
      });

      setPictureItems(combined.slice(0, 6));
    } catch (err) {
      console.warn('Error loading Sudoku pictures, using fallbacks:', err);
      setPictureItems(DEFAULT_FALLBACK_IMAGES);
    } finally {
      setIsLoadingImages(false);
    }
  }, []);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  // Construct item mapping for digits 1..dim
  const getItemData = (digit) => {
    if (!digit) return null;
    if (themeKey === 'numbers') {
      const colors = [
        'bg-blue-50 text-blue-700 border-blue-200',
        'bg-emerald-50 text-emerald-700 border-emerald-200',
        'bg-amber-50 text-amber-700 border-amber-200',
        'bg-purple-50 text-purple-700 border-purple-200',
        'bg-rose-50 text-rose-700 border-rose-200',
        'bg-cyan-50 text-cyan-700 border-cyan-200',
      ];
      return {
        isNumber: true,
        symbol: String(digit),
        name: `Number ${digit}`,
        color: colors[(digit - 1) % colors.length],
      };
    } else {
      const idx = digit - 1;
      const pic = pictureItems[idx] || DEFAULT_FALLBACK_IMAGES[idx % DEFAULT_FALLBACK_IMAGES.length];
      return {
        isNumber: false,
        symbol: pic.symbol || '🌸',
        name: pic.name,
        image: pic.image,
        color: pic.color,
      };
    }
  };

  // Warm chime audio using Web Audio API
  const playWarmChime = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        gain.gain.setValueAtTime(0.001, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.12 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.46);
      });
    } catch (e) {
      // AudioContext fallback
    }
  };

  // Determine number of blanks based on grid size and tier
  const getBlankCount = useCallback(() => {
    if (gridSize === '4x4') {
      switch (difficultyTier) {
        case 'standard':
          return 6; // 10 clues given (more challenging than previous 2-4)
        case 'challenging':
          return 8; // Half the board is empty!
        case 'master':
          return 10; // Only 6 clues given
        default:
          return 6;
      }
    } else {
      // 6x6 grid (36 cells total)
      switch (difficultyTier) {
        case 'standard':
          return 14;
        case 'challenging':
          return 18; // Half the board is empty!
        case 'master':
          return 22;
        default:
          return 16;
      }
    }
  }, [gridSize, difficultyTier]);

  // Generate randomized puzzle
  const generatePuzzle = useCallback(() => {
    stopSpeech();
    setIsCompleted(false);
    setSelectedCell(null);
    setHighlightedCell(null);

    const is4x4 = gridSize === '4x4';
    const currentDim = is4x4 ? 4 : 6;
    const baseList = is4x4 ? BASE_4X4_SOLUTIONS : BASE_6X6_SOLUTIONS;
    const base = baseList[Math.floor(Math.random() * baseList.length)];

    // Permute digits 1..currentDim
    const digits = Array.from({ length: currentDim }, (_, i) => i + 1);
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    const mapping = {};
    digits.forEach((d, idx) => {
      mapping[idx + 1] = d;
    });

    const newSolution = base.map((row) => row.map((val) => mapping[val]));
    const newBoard = newSolution.map((row) => [...row]);
    const mask = Array.from({ length: currentDim }, () =>
      Array(currentDim).fill(true)
    );

    // Pick blanks to remove
    const allCoords = [];
    for (let r = 0; r < currentDim; r++) {
      for (let c = 0; c < currentDim; c++) {
        allCoords.push({ r, c });
      }
    }

    // Shuffle coords
    for (let i = allCoords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allCoords[i], allCoords[j]] = [allCoords[j], allCoords[i]];
    }

    const blanksToRemove = getBlankCount();
    for (let i = 0; i < blanksToRemove; i++) {
      const { r, c } = allCoords[i];
      newBoard[r][c] = null;
      mask[r][c] = false;
    }

    setSolution(newSolution);
    setBoard(newBoard);
    setOriginalMask(mask);
    setMessage(
      `${blanksToRemove} spaces to solve! Tap any empty square to choose the matching item.`
    );
  }, [gridSize, getBlankCount]);

  useEffect(() => {
    generatePuzzle();
    return () => stopSpeech();
  }, [generatePuzzle]);

  // Handle cell click
  const handleCellClick = (r, c) => {
    if (originalMask[r]?.[c]) {
      const val = board[r][c];
      const item = getItemData(val);
      if (item) {
        speakText(`That is ${item.name}.`);
      }
      return;
    }

    setSelectedCell({ row: r, col: c });
    setHighlightedCell(null);
  };

  // Handle user picking a symbol/number for the selected empty cell
  const handleSelectChoice = (val) => {
    if (!selectedCell) return;
    const { row, col } = selectedCell;
    const item = getItemData(val);

    const isCorrect = solution[row][col] === val;

    if (isCorrect) {
      const newBoard = board.map((r) => [...r]);
      newBoard[row][col] = val;
      setBoard(newBoard);
      setSelectedCell(null);
      setHighlightedCell(null);

      const remainingEmpty = newBoard.flat().filter((cell) => cell === null).length;

      if (remainingEmpty === 0) {
        setIsCompleted(true);
        setMessage('Splendid! You completed the entire Sudoku puzzle beautifully!');
        playWarmChime();
        confetti({
          particleCount: 80,
          spread: 80,
          origin: { y: 0.6 },
        });
        speakText(`Wonderful job! You solved the complete puzzle! ${item.name} completes it.`);
      } else {
        setMessage(`Great placement! ${item.name} fits right there. ${remainingEmpty} spots left!`);
        speakText(`That's right! ${item.name} fits.`);
      }
    } else {
      setMessage(`Let's try another one for that spot. Each row and box needs each item once.`);
      speakText(`That's a good thought, but let's try a different one for this spot.`);
    }
  };

  // Provide a gentle hint
  const handleProvideHint = () => {
    if (isCompleted) return;

    let target = selectedCell;
    if (!target || board[target.row][target.col] !== null) {
      for (let r = 0; r < dim; r++) {
        for (let c = 0; c < dim; c++) {
          if (board[r][c] === null) {
            target = { row: r, col: c };
            break;
          }
        }
        if (target) break;
      }
    }

    if (!target) return;

    setSelectedCell(target);
    setHighlightedCell(target);
    const correctVal = solution[target.row][target.col];
    const item = getItemData(correctVal);

    setMessage(`Gentle hint: ${item.name} belongs in row ${target.row + 1}, column ${target.col + 1}!`);
    speakText(`Here is a gentle hint. The ${item.name} belongs right in this spot.`);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 select-none animate-fade-in">
      {/* Header bar with Back button & Controls */}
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

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Grid Size Switcher (4x4 vs 6x6) */}
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#EAEAEC] shadow-sm">
            <button
              onClick={() => setGridSize('4x4')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                gridSize === '4x4'
                  ? 'bg-[#89BE88] text-white shadow-xs'
                  : 'text-[#9AA5B5] hover:text-[#37384F]'
              }`}
            >
              4×4 Grid
            </button>
            <button
              onClick={() => setGridSize('6x6')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                gridSize === '6x6'
                  ? 'bg-[#89BE88] text-white shadow-xs'
                  : 'text-[#9AA5B5] hover:text-[#37384F]'
              }`}
            >
              6×6 Grid
            </button>
          </div>

          {/* Difficulty Tier (Easiest removed; Standard, Challenging, Master available) */}
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#EAEAEC] shadow-sm">
            {[
              { id: 'standard', label: 'Standard' },
              { id: 'challenging', label: 'Challenging' },
              { id: 'master', label: 'Master' },
            ].map((tier) => (
              <button
                key={tier.id}
                onClick={() => setDifficultyTier(tier.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  difficultyTier === tier.id
                    ? 'bg-[#89BE88] text-white shadow-xs'
                    : 'text-[#9AA5B5] hover:text-[#37384F]'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>

          {/* Theme Switcher: Pictures (with photo fallbacks) vs Numbers */}
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#EAEAEC] shadow-sm">
            <button
              onClick={() => setThemeKey('pictures')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                themeKey === 'pictures'
                  ? 'bg-[#89BE88] text-white shadow-xs'
                  : 'text-[#9AA5B5] hover:text-[#37384F]'
              }`}
            >
              🖼️ Pictures
            </button>
            <button
              onClick={() => setThemeKey('numbers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                themeKey === 'numbers'
                  ? 'bg-[#89BE88] text-white shadow-xs'
                  : 'text-[#9AA5B5] hover:text-[#37384F]'
              }`}
            >
              🔢 Numbers
            </button>
          </div>

          {/* Reset / New Puzzle Button */}
          <button
            onClick={generatePuzzle}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#9AA5B5]" />
            New
          </button>
        </div>
      </div>

      {/* Main Game Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)]">
        {/* Title & Guidance */}
        <div className="mb-6 text-center max-w-xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Adapted Mini-Sudoku ({gridSize})</span>
          </div>
          <h2 className="text-xl md:text-2xl font-bold text-[#37384F]">
            Gentle Picture Sudoku
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5] mt-1">
            {gridSize === '4x4'
              ? 'Each row, column, and 2×2 box needs one of each symbol without repeating.'
              : 'Each row, column, and 2×3 box needs one of each symbol without repeating.'}
          </p>

          {/* Status Message Banner */}
          <div className="mt-3 p-3 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC] flex items-center justify-between text-left">
            <div className="flex items-center gap-2.5">
              <Heart className="w-4 h-4 text-[#89BE88] shrink-0" />
              <span className="text-sm font-medium text-[#37384F]">{message}</span>
            </div>
            <button
              onClick={() => speakText(message)}
              className="p-1.5 rounded-lg text-[#9AA5B5] hover:text-[#37384F] hover:bg-white transition-colors"
              title="Read aloud"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sudoku Grid Container */}
        <div className="flex justify-center mb-6">
          <div className="inline-block p-3 rounded-2xl bg-[#F7F7F5] border-2 border-[#EAEAEC] shadow-inner">
            <div
              className="grid gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `repeat(${dim}, minmax(0, 1fr))`,
              }}
            >
              {board.map((row, r) =>
                row.map((val, c) => {
                  const isPreFilled = originalMask[r]?.[c];
                  const isSelected = selectedCell?.row === r && selectedCell?.col === c;
                  const isHinted = highlightedCell?.row === r && highlightedCell?.col === c;
                  const item = getItemData(val);

                  // Border divider lines for quadrants:
                  // For 4x4: row 1, col 1
                  // For 6x6: row 1, row 3, col 2
                  let borderRight = '';
                  let borderBottom = '';
                  if (gridSize === '4x4') {
                    if (c === 1) borderRight = 'border-r-2 border-r-[#9AA5B5]/50';
                    if (r === 1) borderBottom = 'border-b-2 border-b-[#9AA5B5]/50';
                  } else {
                    if (c === 2) borderRight = 'border-r-2 border-r-[#9AA5B5]/50';
                    if (r === 1 || r === 3) borderBottom = 'border-b-2 border-b-[#9AA5B5]/50';
                  }

                  const cellSizeClass =
                    gridSize === '4x4'
                      ? 'w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24'
                      : 'w-12 h-12 sm:w-16 sm:h-16 md:w-18 md:h-18';

                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`relative ${borderRight} ${borderBottom} p-0.5 sm:p-1`}
                    >
                      <button
                        onClick={() => handleCellClick(r, c)}
                        className={`${cellSizeClass} rounded-xl flex flex-col items-center justify-center transition-all duration-200 select-none overflow-hidden ${
                          isPreFilled
                            ? 'bg-white border border-[#EAEAEC] text-[#37384F] shadow-xs cursor-default'
                            : val !== null
                            ? 'bg-emerald-50/70 border-2 border-emerald-400 text-emerald-800 shadow-sm'
                            : isSelected
                            ? 'bg-amber-50 border-2 border-amber-400 ring-4 ring-amber-100 shadow-md animate-pulse'
                            : isHinted
                            ? 'bg-amber-100 border-2 border-amber-500 ring-4 ring-amber-200'
                            : 'bg-white border-2 border-dashed border-[#89BE88]/60 hover:border-[#89BE88] hover:bg-[#89BE88]/5 shadow-xs'
                        }`}
                      >
                        {item ? (
                          <>
                            {item.isNumber ? (
                              <span className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#37384F]">
                                {item.symbol}
                              </span>
                            ) : item.image ? (
                              <div className="flex flex-col items-center justify-center p-1">
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-full object-cover border border-[#EAEAEC] shadow-xs"
                                  onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = DEFAULT_FALLBACK_IMAGES[0].image;
                                  }}
                                />
                                <span className="text-[9px] sm:text-[10px] font-semibold text-[#37384F] mt-0.5 truncate max-w-full px-0.5">
                                  {item.name}
                                </span>
                              </div>
                            ) : (
                              <>
                                <span className="text-xl sm:text-2xl md:text-3xl leading-none">
                                  {item.symbol}
                                </span>
                                <span className="text-[9px] sm:text-[10px] font-medium text-[#9AA5B5] mt-0.5 truncate max-w-full px-1">
                                  {item.name}
                                </span>
                              </>
                            )}
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center text-[#89BE88]">
                            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider">
                              Open
                            </span>
                            <span className="text-[9px] text-[#9AA5B5]">Tap here</span>
                          </div>
                        )}

                        {isPreFilled && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#EAEAEC]" />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Choice Selection Palette when an empty cell is selected */}
        <div className="max-w-lg mx-auto">
          {selectedCell && board[selectedCell.row]?.[selectedCell.col] === null ? (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 animate-fade-in">
              <div className="text-center text-xs font-semibold text-amber-800 uppercase tracking-wider mb-3">
                Select item for Row {selectedCell.row + 1}, Column {selectedCell.col + 1}:
              </div>
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${dim}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: dim }, (_, i) => i + 1).map((digit) => {
                  const item = getItemData(digit);
                  return (
                    <button
                      key={digit}
                      onClick={() => handleSelectChoice(digit)}
                      className="flex flex-col items-center justify-center p-2 sm:p-2.5 rounded-xl bg-white border border-[#EAEAEC] hover:border-[#89BE88] hover:bg-[#89BE88]/10 hover:shadow-md transition-all active:scale-95 shadow-sm"
                    >
                      {item.isNumber ? (
                        <span className="text-2xl font-bold text-[#37384F]">{item.symbol}</span>
                      ) : item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-[#EAEAEC] mb-1"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = DEFAULT_FALLBACK_IMAGES[0].image;
                          }}
                        />
                      ) : (
                        <span className="text-2xl mb-1">{item.symbol}</span>
                      )}
                      <span className="text-[10px] font-semibold text-[#37384F] truncate max-w-full">
                        {item.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {!isCompleted && (
                <button
                  onClick={handleProvideHint}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 transition-colors shadow-sm"
                >
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  Give me a Gentle Hint
                </button>
              )}

              <button
                onClick={() =>
                  speakText(
                    `Each row, column, and block needs every item once. Tap any open square, then tap the item you wish to place.`
                  )
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-medium text-[#9AA5B5] hover:text-[#37384F] bg-white border border-[#EAEAEC] hover:bg-[#F7F7F5] transition-colors"
              >
                <Volume2 className="w-4 h-4" />
                How to play
              </button>
            </div>
          )}
        </div>

        {/* Completion Modal */}
        {isCompleted && (
          <div className="mt-8 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center animate-fade-in max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-emerald-900 mb-1">
              Splendid! Puzzle Solved Harmoniously!
            </h3>
            <p className="text-xs text-emerald-700 mb-4">
              You deduced every space on the {gridSize} board with clarity and joy.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={generatePuzzle}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#89BE88] hover:bg-[#7EAF7D] transition-colors shadow-sm"
              >
                <RefreshCw className="w-4 h-4" />
                Play Another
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

      {/* Gentle Reassurance Card */}
      <div className="bg-white rounded-2xl p-5 border border-[#EAEAEC] shadow-xs">
        <h4 className="text-xs font-bold text-[#37384F] uppercase tracking-wider mb-2 flex items-center gap-2">
          <Heart className="w-3.5 h-3.5 text-[#89BE88]" />
          Dementia-Friendly Intellectual Engagement
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#9AA5B5]">
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Real Photos & Fallbacks</span>
            Uses loved ones and memories if uploaded, or automatically falls back to soothing garden pictures.
          </div>
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Flexible Challenge</span>
            Switch freely between 4×4 and 6×6 boards, from Standard up to Master tiers.
          </div>
          <div className="p-3 rounded-xl bg-[#F7F7F5]">
            <span className="font-semibold text-[#37384F] block mb-0.5">Always Encouraging</span>
            Unlimited hints and warm audio feedback ensure you never feel stuck.
          </div>
        </div>
      </div>
    </div>
  );
}

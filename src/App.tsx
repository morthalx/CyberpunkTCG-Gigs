import { useState, useEffect } from 'react';
import {
  Dices,
  RotateCcw,
  Undo2,
  ArrowLeftRight,
  Hand,
  RefreshCw,
  Plus,
  Minus,
  X,
  Settings,
  Timer,
  Play,
  Pause,
} from 'lucide-react';

type PlayerId = 'p1' | 'p2';
type Zone = 'fixer' | 'gigs';
type DieColor = 'yellow' | 'blue' | 'red' | 'green';

interface Die {
  id: string;
  sides: number; // 4, 6, 8, 10, 12, 20
  label: string; // d4, d6, ...
  color: DieColor;
  value: number | null;
  zone: Zone;
  owner: PlayerId;
}

interface GameState {
  lives: Record<PlayerId, number>;
  playerColors: Record<PlayerId, DieColor>;
  dice: Die[];
}

const DIE_SIDES = [4, 6, 8, 10, 12, 20];

const COLOR_STYLES: Record<
  DieColor,
  { bg: string; border: string; text: string; dot: string; name: string }
> = {
  yellow: {
    bg: 'bg-yellow-400/20',
    border: 'border-yellow-400',
    text: 'text-yellow-300',
    dot: 'bg-yellow-400',
    name: 'Amarillo',
  },
  blue: {
    bg: 'bg-cyan-400/20',
    border: 'border-cyan-400',
    text: 'text-cyan-300',
    dot: 'bg-cyan-400',
    name: 'Azul',
  },
  red: {
    bg: 'bg-rose-500/20',
    border: 'border-rose-500',
    text: 'text-rose-300',
    dot: 'bg-rose-500',
    name: 'Rojo',
  },
  green: {
    bg: 'bg-emerald-400/20',
    border: 'border-emerald-400',
    text: 'text-emerald-300',
    dot: 'bg-emerald-400',
    name: 'Verde',
  },
};

const createInitialState = (): GameState => {
  const makeDice = (owner: PlayerId, color: DieColor): Die[] =>
    DIE_SIDES.map((sides) => ({
      id: `${owner}-d${sides}-${Math.random().toString(36).slice(2, 6)}`,
      sides,
      label: `d${sides}`,
      color,
      value: null,
      zone: 'fixer',
      owner,
    }));

  return {
    lives: { p1: 20, p2: 20 },
    playerColors: { p1: 'yellow', p2: 'blue' },
    dice: [...makeDice('p1', 'yellow'), ...makeDice('p2', 'blue')],
  };
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => {
    const saved = localStorage.getItem('cyberpunk-tcg-state');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return createInitialState();
      }
    }
    return createInitialState();
  });

  const [history, setHistory] = useState<GameState[]>([]);
  const [selectedDieId, setSelectedDieId] = useState<string | null>(null);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Opciones activables
  const [showLifeCounter, setShowLifeCounter] = useState(true);
  const [showTurnTimer, setShowTurnTimer] = useState(false);
  const [turnDuration, setTurnDuration] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    localStorage.setItem('cyberpunk-tcg-state', JSON.stringify(game));
  }, [game]);

  useEffect(() => {
    if (!showTurnTimer || !timerRunning) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [showTurnTimer, timerRunning]);

  const resetTimer = (seconds = turnDuration) => {
    setTimerRunning(false);
    setTimeLeft(seconds);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const commit = (next: GameState) => {
    setHistory((h) => [...h.slice(-19), game]);
    setGame(next);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setGame(prev);
    setSelectedDieId(null);
    setSwapSourceId(null);
  };

  const resetGame = () => {
    commit(createInitialState());
    setSelectedDieId(null);
    setSwapSourceId(null);
  };

  const changeLife = (player: PlayerId, delta: number) => {
    commit({
      ...game,
      lives: {
        ...game.lives,
        [player]: Math.max(0, game.lives[player] + delta),
      },
    });
  };

  const changePlayerColor = (player: PlayerId, color: DieColor) => {
    commit({
      ...game,
      playerColors: { ...game.playerColors, [player]: color },
      dice: game.dice.map((d) =>
        d.owner === player && d.zone === 'fixer' ? { ...d, color } : d
      ),
    });
  };

  const rollDieToGigs = (dieId: string) => {
    const die = game.dice.find((d) => d.id === dieId);
    if (!die) return;
    const value = Math.floor(Math.random() * die.sides) + 1;
    commit({
      ...game,
      dice: game.dice.map((d) =>
        d.id === dieId ? { ...d, value, zone: 'gigs' } : d
      ),
    });
  };

  const modifyDieValue = (dieId: string, delta: number) => {
    commit({
      ...game,
      dice: game.dice.map((d) => {
        if (d.id !== dieId) return d;
        const current = d.value ?? 1;
        const nextVal = Math.max(1, Math.min(d.sides, current + delta));
        return { ...d, value: nextVal };
      }),
    });
  };

  const rerollDie = (dieId: string) => {
    commit({
      ...game,
      dice: game.dice.map((d) => {
        if (d.id !== dieId) return d;
        return { ...d, value: Math.floor(Math.random() * d.sides) + 1 };
      }),
    });
  };

  const stealDie = (dieId: string) => {
    commit({
      ...game,
      dice: game.dice.map((d) => {
        if (d.id !== dieId) return d;
        const newOwner: PlayerId = d.owner === 'p1' ? 'p2' : 'p1';
        return { ...d, owner: newOwner };
      }),
    });
    setSelectedDieId(null);
  };

  const returnToFixer = (dieId: string) => {
    commit({
      ...game,
      dice: game.dice.map((d) =>
        d.id === dieId ? { ...d, zone: 'fixer', value: null } : d
      ),
    });
    setSelectedDieId(null);
  };

  const handleDieClick = (die: Die) => {
    if (swapSourceId) {
      if (swapSourceId === die.id) {
        setSwapSourceId(null);
        return;
      }
      const source = game.dice.find((d) => d.id === swapSourceId);
      if (source) {
        commit({
          ...game,
          dice: game.dice.map((d) => {
            if (d.id === source.id) {
              return { ...d, owner: die.owner, zone: die.zone };
            }
            if (d.id === die.id) {
              return { ...d, owner: source.owner, zone: source.zone };
            }
            return d;
          }),
        });
      }
      setSwapSourceId(null);
      setSelectedDieId(null);
      return;
    }

    if (die.zone === 'fixer') {
      rollDieToGigs(die.id);
    } else {
      setSelectedDieId(die.id);
    }
  };

  const selectedDie = game.dice.find((d) => d.id === selectedDieId) ?? null;

  const renderPlayerBoard = (player: PlayerId, rotated: boolean) => {
    const fixerDice = game.dice.filter((d) => d.owner === player && d.zone === 'fixer');
    const gigsDice = game.dice.filter((d) => d.owner === player && d.zone === 'gigs');
    const activeColor = game.playerColors[player];

    return (
      <section
        className={`flex-1 flex flex-col justify-between p-3 gap-2 overflow-hidden ${
          rotated ? 'rotate-180 border-t border-zinc-800' : 'border-t border-zinc-800'
        }`}
      >
        {/* Cabecera: Vidas + Selector de color */}
        <div className="flex items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl px-3 py-2">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-bold tracking-widest uppercase text-zinc-400">
              {player === 'p1' ? 'JUGADOR 1' : 'JUGADOR 2'}
            </span>
            <div className="flex gap-1.5">
              {(Object.keys(COLOR_STYLES) as DieColor[]).map((c) => (
                <button
                  key={c}
                  onClick={() => changePlayerColor(player, c)}
                  title={COLOR_STYLES[c].name}
                  className={`w-4 h-4 rounded-full ${COLOR_STYLES[c].dot} ${
                    activeColor === c ? 'ring-2 ring-white scale-110' : 'opacity-40'
                  } transition`}
                />
              ))}
            </div>
          </div>

          {showLifeCounter && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => changeLife(player, -5)}
                className="px-2 py-1 rounded-lg bg-zinc-800 active:bg-rose-600 text-xs font-bold"
              >
                -5
              </button>
              <button
                onClick={() => changeLife(player, -1)}
                className="p-1.5 rounded-lg bg-zinc-800 active:bg-rose-600"
              >
                <Minus size={14} />
              </button>
              <span
                className={`min-w-[2.5rem] text-center text-3xl font-black tabular-nums ${COLOR_STYLES[activeColor].text}`}
              >
                {game.lives[player]}
              </span>
              <button
                onClick={() => changeLife(player, 1)}
                className="p-1.5 rounded-lg bg-zinc-800 active:bg-emerald-600"
              >
                <Plus size={14} />
              </button>
              <button
                onClick={() => changeLife(player, 5)}
                className="px-2 py-1 rounded-lg bg-zinc-800 active:bg-emerald-600 text-xs font-bold"
              >
                +5
              </button>
            </div>
          )}
        </div>

        {/* Zona GIGS (dados lanzados) */}
        <div className="flex-1 bg-zinc-900/50 border border-dashed border-zinc-700 rounded-xl p-2 flex flex-col gap-1.5 min-h-[76px]">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-widest text-zinc-400 uppercase px-1">
            <span>GIGS (toca para editar/robar)</span>
            <span>{gigsDice.length}</span>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {gigsDice.length === 0 ? (
              <span className="text-xs text-zinc-600 italic px-1">
                Lanza un dado desde FIXER
              </span>
            ) : (
              gigsDice.map((die) => {
                const st = COLOR_STYLES[die.color];
                const isSwapSource = swapSourceId === die.id;
                return (
                  <button
                    key={die.id}
                    onClick={() => handleDieClick(die)}
                    className={`relative w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center ${st.bg} ${st.border} ${st.text} ${
                      isSwapSource ? 'ring-2 ring-white animate-pulse' : ''
                    } active:scale-95 transition`}
                  >
                    <span className="text-lg font-black leading-none">{die.value}</span>
                    <span className="text-[9px] uppercase opacity-80">{die.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Zona FIXER (dados disponibles para lanzar) */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-widest text-zinc-400 uppercase px-1">
            <span className="flex items-center gap-1">
              <Dices size={12} /> FIXER (toca para lanzar)
            </span>
            <span>{fixerDice.length}</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {fixerDice.map((die) => {
              const st = COLOR_STYLES[die.color];
              const isSwapSource = swapSourceId === die.id;
              return (
                <button
                  key={die.id}
                  onClick={() => handleDieClick(die)}
                  className={`h-10 rounded-lg border flex items-center justify-center font-bold text-xs ${st.bg} ${st.border} ${st.text} ${
                    isSwapSource ? 'ring-2 ring-white animate-pulse' : ''
                  } active:scale-95 transition`}
                >
                  {die.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  };

  return (
    <main className="h-[100dvh] w-full max-w-md mx-auto flex flex-col bg-zinc-950 text-zinc-100 relative overflow-hidden">
      {/* Jugador 2 (rotado 180°) */}
      {renderPlayerBoard('p2', true)}

      {/* Barra central de controles */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-900 border-y border-zinc-800 text-xs gap-2">
        <button
          onClick={undo}
          disabled={history.length === 0}
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-800 disabled:opacity-30 active:bg-zinc-700"
          title="Deshacer"
        >
          <Undo2 size={14} />
        </button>

        {swapSourceId ? (
          <button
            onClick={() => setSwapSourceId(null)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-yellow-500 text-black font-bold animate-pulse"
          >
            Toca otro dado / Cancelar
          </button>
        ) : showTurnTimer ? (
          <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1">
            <Timer size={13} className={timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-yellow-400'} />
            <span className={`font-black tabular-nums text-sm ${timeLeft === 0 ? 'text-rose-500' : 'text-zinc-100'}`}>
              {formatTime(timeLeft)}
            </span>
            <button
              onClick={() => {
                if (timeLeft === 0) setTimeLeft(turnDuration);
                setTimerRunning((r) => !r);
              }}
              className="p-1 rounded bg-zinc-800 active:bg-zinc-700"
              title={timerRunning ? 'Pausar' : 'Iniciar'}
            >
              {timerRunning ? <Pause size={12} /> : <Play size={12} />}
            </button>
            <button
              onClick={() => resetTimer()}
              className="p-1 rounded bg-zinc-800 active:bg-zinc-700"
              title="Reiniciar turno"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        ) : (
          <span className="font-black tracking-widest text-[10px] text-yellow-400">
            CYBERPUNK TCG
          </span>
        )}

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowSettings(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-800 active:bg-zinc-700"
            title="Opciones"
          >
            <Settings size={14} />
          </button>
          <button
            onClick={resetGame}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-800 active:bg-rose-600"
            title="Reiniciar partida"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* Jugador 1 */}
      {renderPlayerBoard('p1', false)}

      {/* Modal de opciones */}
      {showSettings && (
        <div
          onClick={() => setShowSettings(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-zinc-900 border border-zinc-700 rounded-2xl p-4 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-sm flex items-center gap-2">
                <Settings size={16} className="text-yellow-400" /> Opciones
              </span>
              <button
                onClick={() => setShowSettings(false)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Toggle Contador */}
            <label className="flex items-center justify-between bg-zinc-800/70 rounded-xl p-3 cursor-pointer">
              <span className="text-sm font-medium">Contador</span>
              <input
                type="checkbox"
                checked={showLifeCounter}
                onChange={(e) => setShowLifeCounter(e.target.checked)}
                className="w-4 h-4 accent-yellow-400"
              />
            </label>

            {/* Toggle Temporizador de turnos */}
            <div className="flex flex-col gap-2 bg-zinc-800/70 rounded-xl p-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm font-medium flex items-center gap-1.5">
                  <Timer size={15} className="text-yellow-400" /> Temporizador de turnos
                </span>
                <input
                  type="checkbox"
                  checked={showTurnTimer}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    setShowTurnTimer(enabled);
                    if (!enabled) setTimerRunning(false);
                  }}
                  className="w-4 h-4 accent-yellow-400"
                />
              </label>

              {showTurnTimer && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-700">
                  <span className="text-xs text-zinc-400">Duración (seg)</span>
                  <div className="flex gap-1">
                    {[30, 60, 90, 120].map((sec) => (
                      <button
                        key={sec}
                        onClick={() => {
                          setTurnDuration(sec);
                          resetTimer(sec);
                        }}
                        className={`px-2 py-1 rounded-lg text-xs font-bold ${
                          turnDuration === sec
                            ? 'bg-yellow-400 text-black'
                            : 'bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de acciones del dado en GIGS */}
      {selectedDie && (
        <div
          onClick={() => setSelectedDieId(null)}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-zinc-900 border border-zinc-700 rounded-2xl p-4 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`w-3 h-3 rounded-full ${COLOR_STYLES[selectedDie.color].dot}`}
                />
                <span className="font-bold uppercase tracking-wider text-sm">
                  {selectedDie.label} · {selectedDie.owner === 'p1' ? 'J1' : 'J2'}
                </span>
              </div>
              <button
                onClick={() => setSelectedDieId(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modificar valor */}
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={() => modifyDieValue(selectedDie.id, -1)}
                className="w-12 h-12 rounded-xl bg-zinc-800 active:bg-rose-600 flex items-center justify-center font-bold text-xl"
              >
                -1
              </button>
              <span
                className={`text-5xl font-black tabular-nums ${COLOR_STYLES[selectedDie.color].text}`}
              >
                {selectedDie.value}
              </span>
              <button
                onClick={() => modifyDieValue(selectedDie.id, 1)}
                className="w-12 h-12 rounded-xl bg-zinc-800 active:bg-emerald-600 flex items-center justify-center font-bold text-xl"
              >
                +1
              </button>
            </div>

            {/* Acciones tácticas */}
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <button
                onClick={() => rerollDie(selectedDie.id)}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-800 active:bg-zinc-700"
              >
                <RefreshCw size={14} /> Relanzar
              </button>
              <button
                onClick={() => stealDie(selectedDie.id)}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-600/80 active:bg-rose-500"
              >
                <Hand size={14} /> Robar dado
              </button>
              <button
                onClick={() => {
                  setSwapSourceId(selectedDie.id);
                  setSelectedDieId(null);
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-yellow-500/20 border border-yellow-500 text-yellow-300 active:bg-yellow-500/30"
              >
                <ArrowLeftRight size={14} /> Intercambiar
              </button>
              <button
                onClick={() => returnToFixer(selectedDie.id)}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-800 active:bg-zinc-700"
              >
                <RotateCcw size={14} /> Volver a FIXER
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
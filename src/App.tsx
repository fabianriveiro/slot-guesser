import React, { useEffect, useMemo, useState, useRef } from "react";
import { SLOT_DATA } from "./slot_data";

type SlotItem = {
  id: string;
  title: string;
  provider: string;
  imageUrl: string;
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .trim();

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(arr: T[], seed: number) {
  const a = [...arr];
  const rnd = mulberry32(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function App() {
  type Mode = "normal" | "practice2";
  //⬇️ modo sin elegir al inicio
  const [mode, setMode] = useState<Mode | null>(null);

  const MAX_LEVELS = 10;
  const START_POINTS = 10;
  const MIN_POINTS = 1;

  // Blur config
  const START_BLUR = 40; // arranca durísimo
  const END_BLUR = 0;

  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 1e9));

  const items = useMemo<SlotItem[]>(() => {
    if (!mode) return [];
    const shuffled = shuffleWithSeed(SLOT_DATA, seed);
    return mode === "practice2" ? shuffled.slice(0, 1) : shuffled.slice(0, 10);
  }, [seed, mode]);

  const [round, setRound] = useState(0);
  const [level, setLevel] = useState(1);
  const [guess, setGuess] = useState("");
  const [totalScore, setTotalScore] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [lastRoundScore, setLastRoundScore] = useState<number | null>(null);

  const current = items[round];

  // Preload próxima imagen para reducir parpadeos
  useEffect(() => {
    if (!current) return;
    const next = items[round + 1];
    if (next) {
      const img = new Image();
      img.src = next.imageUrl;
    }
  }, [items, round, current]);

  // Blur dinámico
  const steps = MAX_LEVELS - 1;
  const t = Math.max(0, (level - 2) / steps); // arranca en 0 desde lvl 2
  const blurPx = level === 1 ? START_BLUR : Math.round(START_BLUR - (START_BLUR - END_BLUR) * t);

  // Filtro: primer nivel = blanco y negro
  const filterStyle = level === 1 ? `blur(${blurPx}px) grayscale(100%)` : `blur(${blurPx}px)`;

  const pointsThisLevel = mode === "normal" ? Math.max(MIN_POINTS, START_POINTS - (level - 1)) : 0;

  const allTitles = useMemo(() => SLOT_DATA.map((s) => s.title), []);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestions = useMemo(() => {
    if (!guess) return [] as string[];
    const g = normalize(guess);
    const begins = allTitles.filter((t) => normalize(t).startsWith(g));
    const contains = allTitles.filter((t) => !begins.includes(t) && normalize(t).includes(g));
    return [...begins.slice(0, 7), ...contains.slice(0, 7)];
  }, [guess, allTitles]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") submitGuess();
    else if (e.key === "Tab" && showSuggestions && suggestions.length > 0) {
      e.preventDefault();
      setGuess(suggestions[0]);
      setShowSuggestions(false);
    }
  }

  function submitGuess(value?: string) {
    if (!current) return;
    setShowSuggestions(false);
    const g = (value ?? guess).trim();
    if (!g) return;
    const ok = normalize(g) === normalize(current.title);

    if (ok) {
      if (mode === "normal") {
        setTotalScore((s) => s + pointsThisLevel);
        setLastRoundScore(pointsThisLevel);
      } else setLastRoundScore(null);
      setRevealed(true);
    } else {
      if (level < MAX_LEVELS) setLevel((lv) => lv + 1);
      else {
        setRevealed(true);
        if (mode === "normal") setLastRoundScore(0);
        else setLastRoundScore(null);
      }
    }
  }

  function nextImage() {
    if (!mode) return;
    if (mode === "practice2") {
      setSeed(Math.floor(Math.random() * 1e9));
      setRound(0);
      setLevel(1);
      setGuess("");
      setRevealed(false);
      setLastRoundScore(null);
      setShowSuggestions(false);
      setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }

    const next = round + 1;
    if (next >= items.length) setFinished(true);
    else {
      setRound(next);
      setLevel(1);
      setGuess("");
      setRevealed(false);
      setLastRoundScore(null);
      setShowSuggestions(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  function giveUp() {
    if (revealed) return;
    setShowSuggestions(false);
    setRevealed(true);
    if (mode === "normal") setLastRoundScore(0);
    else setLastRoundScore(null);
  }

  function restartGame() {
    setSeed(Math.floor(Math.random() * 1e9));
    setRound(0);
    setLevel(1);
    setGuess("");
    setTotalScore(0);
    setRevealed(false);
    setFinished(false);
    setLastRoundScore(null);
    setShowSuggestions(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function switchMode(next: Mode) {
    setMode(next);
    restartGame();
  }

  // Pantalla de elección de modo (inicio)
  if (!mode) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-100 p-4">
        <div className="max-w-xl mx-auto mt-12 text-center">
          <h1 className="text-3xl font-bold mb-2">Slot Cover Guess</h1>
          <p className="text-neutral-400 mb-6">
            Elegí cómo querés jugar: <span className="font-semibold">Práctica</span> o{" "}
            <span className="font-semibold">Clasificatoria</span>.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => switchMode("practice2")}
              className="rounded-2xl border border-neutral-700 bg-neutral-900 px-5 py-4 hover:bg-neutral-800"
            >
              <div className="text-lg font-semibold">Práctica</div>
              <div className="text-sm text-neutral-400">1 imagen · sin puntaje</div>
            </button>
            <button
              onClick={() => switchMode("normal")}
              className="rounded-2xl border border-neutral-700 bg-neutral-900 px-5 py-4 hover:bg-neutral-800"
            >
              <div className="text-lg font-semibold">Clasificatoria</div>
              <div className="text-sm text-neutral-400">10 rondas · puntaje 10→1</div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Preparar valores para paneles laterales
  const isClasif = mode === "normal";
  const rondaText = mode === "practice2" ? "1 / 1" : `${Math.min(round + 1, items.length)} / ${items.length}`;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-4">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-3">
          <div>
            <h1 className="text-2xl font-bold">Slot Cover Guess</h1>
            <p className="text-sm text-neutral-400">
              Nivel 1: blanco y negro + blur 40px · Luego se aclara paso a paso.
            </p>
          </div>
          {/* Práctica primero */}
          <div className="flex items-center gap-2">
            <ModeButton active={mode === "practice2"} onClick={() => switchMode("practice2")}>
              Práctica
            </ModeButton>
            <ModeButton active={mode === "normal"} onClick={() => switchMode("normal")}>
              Clasificatoria
            </ModeButton>
          </div>
        </header>

        {/* En mobile mostramos las etiquetas en una fila compacta */}
        <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
          <InfoPill label="Modo" value={isClasif ? "Clasificatoria" : "Práctica"} />
          <InfoPill label="Ronda" value={rondaText} />
          {isClasif && (
            <>
              <InfoPill label="Puntos" value={totalScore.toString()} />
              {!finished && <InfoPill label="Esta ronda" value={`${pointsThisLevel} pts`} />}
            </>
          )}
        </div>

        {/* Layout con paneles laterales en desktop */}
        <div className="grid md:grid-cols-[180px,1fr,180px] gap-4 items-start">
          {/* Lateral izquierdo */}
          <aside className="hidden md:flex flex-col gap-2 sticky top-4 self-start">
            <InfoPill label="Modo" value={isClasif ? "Clasificatoria" : "Práctica"} />
            {isClasif && <InfoPill label="Puntos" value={totalScore.toString()} />}
          </aside>

          {/* Centro: juego */}
          {!finished ? (
            current ? (
              <RoundView
                current={current}
                revealed={revealed}
                filterStyle={filterStyle}
                onNext={nextImage}
                onGiveUp={giveUp}
                showScore={isClasif}
                lastRoundScore={lastRoundScore}
                inputRef={inputRef}
                guess={guess}
                setGuess={setGuess}
                showSuggestions={showSuggestions}
                setShowSuggestions={setShowSuggestions}
                suggestions={suggestions}
                handleKeyDown={handleKeyDown}
                submitGuess={submitGuess}
              />
            ) : (
              <Empty />
            )
          ) : (
            <div className="grid gap-6">
              <div className="rounded-2xl bg-neutral-900 border border-neutral-700 p-6 text-center">
                <h2 className="text-xl font-semibold">¡Finalizaste!</h2>
                <p className="text-neutral-300 mt-1">
                  Puntaje total: <span className="font-bold text-emerald-300">{totalScore}</span>
                </p>
                <button
                  onClick={restartGame}
                  className="mt-4 rounded-xl px-4 py-2 bg-neutral-200 text-neutral-900 font-semibold"
                >
                  Jugar otra vez
                </button>
              </div>
            </div>
          )}

          {/* Lateral derecho */}
          <aside className="hidden md:flex flex-col gap-2 sticky top-4 self-start items-end">
            <InfoPill label="Ronda" value={rondaText} align="right" />
            {isClasif && !finished && <InfoPill label="Esta ronda" value={`${pointsThisLevel} pts`} align="right" />}
          </aside>
        </div>
      </div>
    </div>
  );
}

function RoundView(props: {
  current: SlotItem;
  revealed: boolean;
  filterStyle: string;
  onNext: () => void;
  onGiveUp: () => void;
  showScore: boolean;
  lastRoundScore: number | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  guess: string;
  setGuess: (v: string) => void;
  showSuggestions: boolean;
  setShowSuggestions: (v: boolean) => void;
  suggestions: string[];
  handleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  submitGuess: (value?: string) => void;
}) {
  const {
    current,
    revealed,
    filterStyle,
    onNext,
    onGiveUp,
    showScore,
    lastRoundScore,
    inputRef,
    guess,
    setGuess,
    showSuggestions,
    setShowSuggestions,
    suggestions,
    handleKeyDown,
    submitGuess,
  } = props;

  // Anti-flash: ocultamos hasta que la imagen esté cargada y con el filtro ya aplicado.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setLoaded(false);
  }, [current.id]);

  return (
    <div className="grid gap-4">
      {/* Imagen */}
      <div className="relative w-full max-w-xl mx-auto aspect-[4/3] overflow-hidden rounded-2xl bg-neutral-900 shadow-lg">
        {!revealed ? (
          <>
            {!loaded && <div className="absolute inset-0 bg-black" aria-hidden />}

            <img
              src={current.imageUrl}
              alt={current.title}
              className="w-full h-full object-contain"
              style={{
                filter: filterStyle, // aplicado desde el primer frame
                opacity: loaded ? 1 : 0,
                // transición del blur solo cuando está cargado (evita frame limpio)
                transition: loaded
                  ? "filter 450ms cubic-bezier(.2,.6,.2,1), opacity 150ms ease"
                  : "opacity 150ms ease",
                willChange: "filter, opacity",
              }}
              onLoad={() => {
                // aseguramos que el navegador procese estilos antes del fade-in
                requestAnimationFrame(() => setLoaded(true));
              }}
            />
          </>
        ) : (
          <>
            <img
              src={current.imageUrl}
              alt={current.title}
              className="absolute inset-0 w-full h-full object-contain"
            />
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center bg-black/60">
              <div className="space-y-2">
                <div className="text-neutral-300 text-xs uppercase">Respuesta</div>
                <div className="text-2xl font-semibold">{current.title}</div>
                <div className="text-neutral-400">{current.provider}</div>
                {showScore && lastRoundScore !== null && (
                  <div className="text-emerald-300 font-medium">+{lastRoundScore} pts</div>
                )}
                <button
                  onClick={onNext}
                  className="mt-2 rounded-xl px-4 py-2 bg-emerald-500 text-black font-semibold"
                >
                  {showScore ? "Siguiente" : "Otra imagen"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Input + acciones */}
      <div className="grid gap-3">
        <div className="relative">
          <input
            ref={inputRef}
            value={guess}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 120)}
            onChange={(e) => {
              setGuess(e.target.value);
              setShowSuggestions(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Escribí el nombre de la slot… (TAB autocompleta)"
            className="w-full rounded-xl bg-neutral-900 border border-neutral-700 px-4 py-3"
          />
          {showSuggestions && guess && suggestions.length > 0 && !revealed && (
            <div className="absolute z-20 mt-1 w-full rounded-xl border border-neutral-700 bg-neutral-900 max-h-60 overflow-auto shadow-xl">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setGuess(s);
                    setShowSuggestions(false);
                  }}
                  className="block w-full text-left px-4 py-2 hover:bg-neutral-800"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
          <button
            onClick={() => submitGuess()}
            className="rounded-xl px-4 py-2 bg-neutral-200 text-neutral-900 font-semibold"
          >
            Adivinar
          </button>
          <button
            onClick={onGiveUp}
            disabled={revealed}
            className="rounded-xl px-4 py-2 bg-red-500 text-white font-semibold disabled:opacity-40"
          >
            Rendirse
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoPill({
  label,
  value,
  align = "left",
}: {
  label: string;
  value: string;
  align?: "left" | "right";
}) {
  return (
    <div
      className={
        "rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 w-full max-w-[180px] " +
        (align === "right" ? "text-right" : "")
      }
    >
      <div className="text-[10px] uppercase text-neutral-400">{label}</div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "rounded-xl px-3 py-2 text-sm font-semibold border " +
        (active
          ? "bg-emerald-500 text-black border-emerald-400"
          : "bg-neutral-900 text-neutral-200 border-neutral-700 hover:bg-neutral-800")
      }
    >
      {children}
    </button>
  );
}

function Empty() {
  return <div className="p-8 text-center bg-neutral-900 rounded-xl">No hay imágenes.</div>;
}

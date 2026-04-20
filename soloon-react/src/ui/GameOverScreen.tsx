import { useGameState } from "../hooks/useGameState";

interface Props {
  onPlayAgain: () => void;
}

export function GameOverScreen({ onPlayAgain }: Props) {
  const winner = useGameState((s) => s.winner);
  const phase = useGameState((s) => s.phase);
  const isWin = winner === "YOU";

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-auto z-10 text-white gap-8 bg-black/80 backdrop-blur-sm animate-[fadeIn_0.3s_ease-out_forwards] opacity-0">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
      <div className="flex flex-col items-center gap-2">
        <div
          className={`font-bronco text-8xl drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)] tracking-wide ${
            isWin ? "text-yellow-400" : "text-red-800"
          }`}
        >
          {isWin ? "VICTORY" : "DEFEAT"}
        </div>
        <div className="font-bronco text-4xl text-[#d4c5a9] mt-2">
          {winner ? `- ${winner} WINS -` : "- DRAW -"}
        </div>
      </div>

      {phase === "cleanup" ? (
        <div className="rounded-lg !px-6 !py-2 bg-[#7a644d] font-bronco text-2xl text-yellow-400/50 tracking-wide uppercase flex justify-center opacity-80 cursor-wait">
          <p className="animate-pulse">CLEANING UP...</p>
        </div>
      ) : (
        <button
          onClick={onPlayAgain}
          className="bg-[#987C60] hover:bg-[#7a644d] cursor-pointer font-bronco text-3xl text-white hover:text-yellow-400 transition-all duration-200 !px-8 !py-3 rounded-lg border-2 border-[#5d4632] shadow-[0_4px_0_#3e2b1f] active:shadow-none active:translate-y-1"
        >
          PLAY AGAIN
        </button>
      )}

      <div className="absolute top-10 w-full flex justify-center opacity-30 pointer-events-none">
        <div className="h-px w-2/3 bg-gradient-to-r from-transparent via-[#d4c5a9] to-transparent" />
      </div>
      <div className="absolute bottom-10 w-full flex justify-center opacity-30 pointer-events-none">
        <div className="h-px w-2/3 bg-gradient-to-r from-transparent via-[#d4c5a9] to-transparent" />
      </div>
    </div>
  );
}

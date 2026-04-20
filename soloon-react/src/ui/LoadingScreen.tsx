import { useGameState } from "../hooks/useGameState";

export function LoadingScreen() {
  const progress = useGameState((s) => s.setupProgress);
  const error = useGameState((s) => s.errorMessage);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 text-white gap-4">
      {/* Title */}
      <div className="flex flex-col items-center relative">
        <div className="font-bronco text-6xl text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
          WANTED
        </div>
        <div className="font-bronco text-2xl text-yellow-500 mt-2">
          - PREPARING BOUNTY -
        </div>
      </div>

      {/* Progress Box */}
      {progress && !error && (
        <div className="mt-8 flex flex-col items-center gap-3">
          <div className="rounded-lg !px-6 !py-2 transition-all duration-300 bg-[#7a644d] font-bronco text-2xl text-yellow-400 tracking-wide uppercase flex justify-center">
            <p className="animate-pulse">{progress}</p>
          </div>
          <div className="w-64 h-2 bg-black/40 rounded-full overflow-hidden border border-white/10">
            <div className="h-full bg-[#987C60] w-1/2 animate-[sidebar_1.5s_ease-in-out_infinite]" />
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mt-8 bg-red-900/80 border border-red-500 rounded p-4 max-w-md text-center pointer-events-auto backdrop-blur-sm">
          <div className="font-bold text-red-200 mb-1">BOUNTY FAILED</div>
          <div className="text-sm text-white/90">{error}</div>
        </div>
      )}

      <style>{`
        @keyframes sidebar {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
      `}</style>
    </div>
  );
}

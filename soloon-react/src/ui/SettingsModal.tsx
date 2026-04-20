import { useState } from "react";
import { useGameState } from "../hooks/useGameState";
import { PlayAudio } from "../game/PlayAudio";
import { handleRedirect } from "../scene/utils/utils";

interface Props {
  onClose: () => void;
}

export function SettingsModal({ onClose }: Props) {
  const walletAddress = useGameState((s) => s.walletAddress);
  const walletBalance = useGameState((s) => s.walletBalance);
  // Subscribe to camera mode to force re-render on toggle
  const cameraMode = useGameState((s) => s.cameraMode);

  const [musicVol, setMusicVol] = useState(PlayAudio.getInstance().musicVolume);
  const [sfxVol, setSfxVol] = useState(PlayAudio.getInstance().sfxVolume);

  const handleMusicChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setMusicVol(val);
    PlayAudio.getInstance().setMusicVolume(val);
  };

  const handleSfxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setSfxVol(val);
    PlayAudio.getInstance().setSfxVolume(val);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative bg-[#2a1f16] border-2 border-[#8b6c4b] !p-6 md:p-8 w-full h-full md:w-[500px] md:h-auto md:rounded-lg shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col items-center gap-6 overflow-y-auto">
        {/* Header */}
        <div className="text-4xl font-bronco text-[#e8dcc0] tracking-widest border-b-2 border-[#5d4632] !pb-2 w-full text-center mt-4 md:mt-0">
          MENU
        </div>

        {/* Wallet Info */}
        <div className="w-full flex flex-col gap-2 bg-[#1a120b]/50 !p-4 rounded border border-[#3e2b1f] shrink-0">
          <div className="flex justify-between items-center text-[#987c60]">
            <span className="font-bronco uppercase tracking-wider">
              Address
            </span>
            <span className="font-mono text-sm text-[#e8dcc0]">
              {walletAddress
                ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
                : "Not Connected"}
            </span>
          </div>
          <div className="flex justify-between items-center text-[#987c60]">
            <span className="font-bronco uppercase tracking-wider">
              Balance
            </span>
            <span className="font-mono text-sm text-[#e8dcc0]">
              {walletBalance.toFixed(4)} SOL
            </span>
          </div>
        </div>

        {/* Volume Controls */}
        <div className="w-full flex flex-col gap-4 shrink-0">
          {/* Music Slider */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[#987c60] font-bronco uppercase tracking-wider text-lg">
              <span>Music</span>
              <span>{Math.round(musicVol * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={musicVol}
              onChange={handleMusicChange}
              className="w-full h-2 bg-[#1a120b] rounded-lg appearance-none cursor-pointer accent-[#ffb042]"
            />
          </div>

          {/* SFX Slider */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[#987c60] font-bronco uppercase tracking-wider text-lg">
              <span>SFX</span>
              <span>{Math.round(sfxVol * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={sfxVol}
              onChange={handleSfxChange}
              className="w-full h-2 bg-[#1a120b] rounded-lg appearance-none cursor-pointer accent-[#ffb042]"
            />
          </div>
        </div>

        {/* Camera Mode Toggle */}
        <div className="w-full flex flex-col gap-2 shrink-0">
          <div className="text-[#987c60] font-bronco uppercase tracking-wider text-lg border-b border-[#5d4632] pb-1 mb-2">
            Camera Mode
          </div>
          <div className="flex gap-4">
            <button
              onClick={() => useGameState.getState().setCameraMode("smart")}
              className={`cursor-pointer flex-1 !py-3 font-bronco text-xl rounded border-2 transition-all ${
                useGameState.getState().cameraMode === "smart"
                  ? "bg-[#ffb042] border-[#ffb042] text-[#1a120b]"
                  : "bg-[#1a120b]/50 border-[#5d4632] text-[#987c60] hover:bg-[#2a1f16]"
              }`}
            >
              SMART
            </button>
            <button
              onClick={() => useGameState.getState().setCameraMode("static")}
              className={`cursor-pointer flex-1 !py-3 font-bronco text-xl rounded border-2 transition-all ${
                useGameState.getState().cameraMode === "static"
                  ? "bg-[#ffb042] border-[#ffb042] text-[#1a120b]"
                  : "bg-[#1a120b]/50 border-[#5d4632] text-[#987c60] hover:bg-[#2a1f16]"
              }`}
            >
              STATIC
            </button>
          </div>
          <div className="text-xs text-[#987c60]/80 text-center mt-1">
            {useGameState.getState().cameraMode === "smart"
              ? "Dynamic camera that follows your target."
              : "Fixed camera position."}
          </div>
        </div>

        <div className="w-full flex flex-col gap-2 shrink-0">
          <div className="text-[#987c60] font-bronco uppercase tracking-wider text-lg border-b border-[#5d4632] pb-1 mb-2">
            Socials
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleRedirect("https://tntx.ai")}
              className="cursor-pointer flex justify-center items-center size-[3rem] font-bronco rounded border-2 bg-[#1a120b]/50 border-[#5d4632] text-[#987c60] hover:bg-[#2a1f16]"
            >
              <img src="/logos/kube64.webp" alt="X" className="size-[2rem]" />
            </button>
            <button
              onClick={() => handleRedirect("https://x.com/tntxdotai")}
              className="cursor-pointer flex justify-center items-center size-[3rem] font-bronco rounded border-2 bg-[#1a120b]/50 border-[#5d4632] text-[#987c60] hover:bg-[#2a1f16]"
            >
              <img src="/logos/x.svg" alt="X" className="size-[1.4rem]" />
            </button>
            <button
              onClick={() => handleRedirect("https://t.me/tntxai")}
              className="cursor-pointer flex justify-center items-center size-[3rem] font-bronco rounded border-2 bg-[#1a120b]/50 border-[#5d4632] text-[#987c60] hover:bg-[#2a1f16]"
            >
              <img
                src="/logos/telegram.svg"
                alt="X"
                className="size-[1.5rem]"
              />
            </button>
          </div>
        </div>

        {/* Spacer for mobile scrolling */}
        <div className="flex-grow md:hidden" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="mt-auto md:mt-2 bg-[#5d4632] hover:bg-[#7a644d] text-[#e8dcc0] font-bronco text-xl !py-4 md:py-2 !px-8 rounded transition-colors shadow-lg active:translate-y-1 w-full md:w-auto shrink-0 mb-4 md:mb-0"
        >
          CLOSE
        </button>
      </div>
    </div>
  );
}

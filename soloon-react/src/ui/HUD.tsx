import { useGameState } from "../hooks/useGameState";
import { useEffect, useState } from "react";
import {
  ACTION_PROTECT,
  ACTION_RELOAD,
  ACTION_MIRROR,
  ACTION_SHOOT,
  type ActionType,
  ACTION_NOOP,
} from "@client/types";

import { PlayAudio } from "../game/PlayAudio";
import { M } from "node_modules/vite/dist/node/types.d-aGj9QkWt";

const PLAYER_COLORS = ["#ffffff", "#f89090", "#3aa6ff", "#53ff40"];

export function HUD({
  handleAction,
}: {
  handleAction: (action: ActionType, target: number) => void;
}) {
  const turn = useGameState((s) => s.turn);
  const players = useGameState((s) => s.players);
  const selectedTarget = useGameState((s) => s.selectedTarget);
  const phase = useGameState((s) => s.phase);
  const lastResult = useGameState((s) => s.lastTurnResult);
  const cycleLeft = useGameState((s) => s.cycleTargetLeft);
  const cycleRight = useGameState((s) => s.cycleTargetRight);

  const human = players[0];

  useEffect(() => {
    if (!human.alive && phase === "playing") {
      handleAction(ACTION_NOOP as ActionType, 255);
    }
  }, [turn, phase, human.alive]);

  return (
    <div className="absolute inset-0 pointer-events-none font-bronco text-white z-50 select-none">
      {/* Turn counter - top center */}
      <div className="absolute top-6 right-2 sm:left-1/2 sm:right-auto -translate-x-1/2 bg-[#2c241b]/90 border-2 border-[#8b6b4a] !px-6 !py-2 transform -skew-x-12 shadow-lg">
        <div className="text-2xl tracking-widest text-[#e8dcc0] transform skew-x-12">
          TURN {turn + 1}
        </div>
      </div>

      {/* Last Turn Results */}
      <div className="absolute top-4 left-4 !p-4 rounded-xl sm:min-w-[240px] transform -rotate-1">
        <div className="text-[#e8dcc0] text-md tracking-[0.2em] text-center border-b border-[#8b6b4a]/30 !pb-2 !mb-3 opacity-80">
          LAST ROUND
        </div>
        <div className="flex flex-col gap-2 text-md">
          {!lastResult && (
            <div className="text-center text-[#e8dcc0]/50 italic !py-2">
              Waiting for action...
            </div>
          )}
          {lastResult?.deaths.map((seat) => (
            <div
              key={`death-${seat}`}
              className="text-red-500 font-bold tracking-wider text-center border-b border-red-900/30 !pb-2"
            >
              {players[seat].name} WASTED
            </div>
          ))}
          {lastResult?.actions.map((a, i) => {
            if (!a) return null;
            const actionValue = [
              <p>NOOP</p>,
              <img src="/actions/crouch.svg" alt="Crouch" className="size-6"/>,
              <img src="/actions/reload.svg" alt="Reload" className="size-8"/>,
              <p>MIRRORED</p>,
              <img src="/actions/shoot.svg" alt="Shoot" className="size-8"/>,
            ][a.action];
            const targetStr =
              a.action === 4 ? `${players[a.target]?.name}` : "";
            
            return (
              <div
                key={i}
                className="grid grid-cols-3 gap-4"
              >
                <div
                  className="flex items-center"
                  style={{ color: players[i].alive ? "#FFF" : "#888", opacity: players[i].alive ? 1 : 0.5 }}
                >
                  {players[i].name}
                </div>
                <div className="flex justify-center">{actionValue}</div>
                <div className="flex items-center justify-end" style={{ color: "#ef4444", opacity: (players[a.target]?.alive ?? true) ? 1 : 0.5 }}>
                  {targetStr}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions and Status */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 w-full">
        {/* Messages */}
        {phase === "processing" && (
          <div className="text-3xl text-yellow-500 animate-pulse bg-black/50 !px-4 !py-1 rounded">
            PROCESSING TURN...
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="flex gap-4 !p-3 items-center bg-[#2c241b]/90 border-2 border-[#8b6b4a] rounded-xl shadow-2xl relative">
            <div className="absolute top-1 left-1 w-2 h-2 rounded-full bg-[#8b6b4a] shadow-inner" />
            <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#8b6b4a] shadow-inner" />
            <div className="absolute bottom-1 left-1 w-2 h-2 rounded-full bg-[#8b6b4a] shadow-inner" />
            <div className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-[#8b6b4a] shadow-inner" />

            <ActionKey
              label="HIDE"
              onAction={() => handleAction(ACTION_PROTECT, 255)}
              disabled={phase !== "playing"} // human.protectLock > 0
            />
            <ActionKey
              label="SHOOT"
              onAction={() => handleAction(ACTION_SHOOT, selectedTarget)}
              disabled={human.bullets === 0 || phase !== "playing"}
            />
            <ActionKey
              label="RELOAD"
              onAction={() => handleAction(ACTION_RELOAD, 255)}
              disabled={phase !== "playing"}
            />
            {/* <ActionKey
                hotkey="3"
                label="MIRROR"
                disabled={human.mirrors === 0}
                textColor="text-cyan-400"
              /> */}

            {/* Target Selector Arrows */}
            <div className="flex flex-col gap-1 ml-2 pl-3">
              <div className="text-[#e8dcc0] text-xs text-center mb-1">
                TARGET
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    PlayAudio.getInstance().ui();
                    cycleLeft();
                  }}
                  className="cursor-pointer w-10 h-10 flex items-center justify-center bg-gradient-to-b from-[#4d3b2a] to-[#2a1f16] border-2 border-[#6d543e] rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_4px_6px_rgba(0,0,0,0.4)] transition-all transform hover:-translate-y-1 active:translate-y-0.5"
                >
                  <span className="text-xl text-[#e8dcc0]">◀</span>
                </button>
                <button
                  onClick={() => {
                    PlayAudio.getInstance().ui();
                    cycleRight();
                  }}
                  className="cursor-pointer w-10 h-10 flex items-center justify-center bg-gradient-to-b from-[#4d3b2a] to-[#2a1f16] border-2 border-[#6d543e] rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_4px_6px_rgba(0,0,0,0.4)] transition-all transform hover:-translate-y-1 active:translate-y-0.5"
                >
                  <span className="text-xl text-[#e8dcc0]">▶</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ActionKey({
  onAction,
  label,
  disabled,
}: {
  onAction: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div
      onClick={() => {
        if (!disabled) onAction();
      }}
      className={`group flex flex-col items-center justify-center size-16 bg-gradient-to-b from-[#4d3b2a] to-[#2a1f16] border-2 border-[#6d543e] rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_4px_6px_rgba(0,0,0,0.4)] transition-all transform hover:-translate-y-1 active:translate-y-0.5 ${disabled
          ? "opacity-40 grayscale cursor-not-allowed"
          : "hover:border-[#a6855e] cursor-pointer"
        }`}
    >
      <div className="text-sm text-[#d4c5a9] tracking-wider">{label}</div>
    </div>
  );
}

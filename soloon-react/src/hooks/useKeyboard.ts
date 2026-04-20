import { useEffect } from "react";
import {
  ACTION_PROTECT,
  ACTION_RELOAD,
  ACTION_SHOOT,
  type ActionType,
} from "@client/types";
import { PlayAudio } from "../game/PlayAudio";
import { useGameState } from "./useGameState";

export function useKeyboard(
  onAction: (action: ActionType, target: number) => void,
) {
  const phase = useGameState((s) => s.phase);
  const selectedTarget = useGameState((s) => s.selectedTarget);
  const cycleLeft = useGameState((s) => s.cycleTargetLeft);
  const cycleRight = useGameState((s) => s.cycleTargetRight);

  useEffect(() => {
    if (phase !== "playing") return;

    const handler = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft":
          e.preventDefault();
          PlayAudio.getInstance().ui();
          cycleLeft();
          break;
        case "ArrowRight":
          e.preventDefault();
          PlayAudio.getInstance().ui();
          cycleRight();
          break;
        case "1":
          onAction(ACTION_PROTECT as ActionType, 255);
          break;
        case "2":
          onAction(ACTION_SHOOT as ActionType, selectedTarget);
          break;
        case "3":
          onAction(ACTION_RELOAD as ActionType, 255);
          break;
        case "4":
          break;
        // onAction(ACTION_MIRROR as ActionType, 255);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [phase, selectedTarget, cycleLeft, cycleRight, onAction]);
}

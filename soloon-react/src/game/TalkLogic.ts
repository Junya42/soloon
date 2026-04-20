import { Talk } from "../scene/entities/Talk";
import { ACTION_SHOOT, ACTION_PROTECT, ACTION_RELOAD } from "@client/types";
import { TurnResult } from "./GameManager";

export interface TalkEvent {
  seat: number;
  message: string | null;
  type:
    | "shoot_success"
    | "shoot_fail"
    | "hurt"
    | "hide_success"
    | "hide_fail"
    | "kill"
    | "die"
    | "reload";
}

export class TalkLogic {
  private talk: Talk;

  constructor() {
    this.talk = new Talk(0.5); // 50% chance of silence
  }

  // Shoot Phase
  getShootPhaseEvents(result: TurnResult): Record<number, string | null> {
    const events: Record<number, string | null> = {};

    result.actions.forEach((a: any, shooterSeat: number) => {
      if (a && a.action === ACTION_SHOOT) {
        const targetSeat = a.target;
        const targetDead = result.deaths.includes(targetSeat);

        // check if the shot connected
        const targetAction = result.actions[targetSeat];
        const targetProtected = targetAction?.action === ACTION_PROTECT;

        if (targetDead) {
          events[shooterSeat] = this.talk.kill();
        } else if (targetProtected) {
          events[shooterSeat] = this.talk.shootFail();
        } else {
          events[shooterSeat] = this.talk.shootSuccess();
          events[targetSeat] = this.talk.hurt();
        }
      }
    });

    return events;
  }

  // Die / Uncrouch Phase
  getDieUncrouchPhaseEvents(result: TurnResult): Record<number, string | null> {
    const events: Record<number, string | null> = {};

    // handle deaths
    result.deaths.forEach((seat) => {
      events[seat] = this.talk.die();
    });

    result.actions.forEach((a: any, seat: number) => {
      if (a?.action === ACTION_PROTECT && !result.deaths.includes(seat)) {
        // check if anyone shot at this player
        const wasShotAt = result.actions.some(
          (otherAction: any) =>
            otherAction?.action === ACTION_SHOOT && otherAction.target === seat,
        );

        if (wasShotAt) {
          events[seat] = this.talk.hideSuccess();
        } else {
          events[seat] = this.talk.hideFail();
        }
      }
    });

    return events;
  }

  // Reload Phase
  getReloadPhaseEvents(result: TurnResult): Record<number, string | null> {
    const events: Record<number, string | null> = {};

    result.actions.forEach((a: any, seat: number) => {
      if (a?.action === ACTION_RELOAD && !result.deaths.includes(seat)) {
        events[seat] = this.talk.reload();
      }
    });

    return events;
  }
}

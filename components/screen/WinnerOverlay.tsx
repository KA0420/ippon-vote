"use client";

import React from "react";
import { Player, StageId } from "../../types/game";

interface WinnerOverlayProps {
  winner: Player;
  stage: StageId;
}

const STAGE_NAMES: Record<StageId, string> = {
  blockA: "Aブロック",
  blockB: "Bブロック",
  blockC: "Cブロック",
  final: "決勝戦",
};

export const WinnerOverlay: React.FC<WinnerOverlayProps> = ({
  winner,
  stage,
}) => {
  const isFinal = stage === "final";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md">
      <div className="relative max-w-4xl w-[90%] bg-gradient-to-b from-yellow-300 via-yellow-400 to-amber-500 border-[10px] border-white rounded-3xl p-10 md:p-16 text-center shadow-[0_0_120px_rgba(250,204,21,0.9)]">
        <p className="text-2xl md:text-4xl font-black text-neutral-900 mb-4 tracking-wider">
          {isFinal
            ? "同窓会 IPPONグランプリ"
            : `${STAGE_NAMES[stage]} 10本先取達成！`}
        </p>

        <div className="bg-neutral-950 text-yellow-400 rounded-2xl py-8 px-6 border-4 border-neutral-800 shadow-inner">
          {isFinal ? (
            <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight">
              <span className="block text-2xl md:text-4xl mb-2">🏆 優勝 🏆</span>
              <span className="block whitespace-nowrap">{winner.name} さん</span>
            </h1>
          ) : (
            <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-tight">
              <span className="block text-2xl md:text-4xl mb-2">
                {STAGE_NAMES[stage]} 1位通過
              </span>
              <span className="block whitespace-nowrap">{winner.name} さん！</span>
            </h1>
          )}
        </div>

        <p className="mt-6 text-xl md:text-2xl font-extrabold text-neutral-950">
          おめでとうございます！！
        </p>
      </div>
    </div>
  );
};
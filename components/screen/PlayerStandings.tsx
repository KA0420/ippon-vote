"use client";

import React from "react";
import { Player, GameStatus, StageId } from "../../types/game";

interface PlayerStandingsProps {
  players: Player[];
  activePlayerId: string | null;
  status: GameStatus;
  stage: StageId;
}

const COLUMN_CLASSES: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};

export const PlayerStandings: React.FC<PlayerStandingsProps> = ({
  players,
  activePlayerId,
  status,
  stage,
}) => {
  const colCount = Math.max(1, Math.min(5, players.length));
  const gridColsClass = COLUMN_CLASSES[colCount] ?? "grid-cols-5";

  return (
    <div
      className={`w-full h-full bg-neutral-950 border-t-4 border-yellow-500/80 px-3 py-2.5 grid ${gridColsClass} gap-2 md:gap-4`}
    >
      {players.map((player) => {
        const score = Math.min(
          10,
          stage === "final" ? player.finalScore : player.blockScore
        );
        const isSelected = player.id === activePlayerId;
        const isVotingOrReady =
          isSelected && (status === "ready" || status === "voting");
        const isIpponWinner = isSelected && status === "ippon";

        const firstHalf = Array.from({ length: 5 }, (_, i) => i);
        const secondHalf = Array.from({ length: 5 }, (_, i) => i + 5);

        const renderBar = (idx: number) => {
          const earned = idx < score;
          return (
            <span
              key={idx}
              className={`block w-1.5 sm:w-2 h-8 sm:h-10 shrink-0 rounded-sm transition-all duration-200 ${
                earned
                  ? isIpponWinner
                    ? "bg-neutral-950"
                    : "bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.8)]"
                  : isIpponWinner
                  ? "bg-neutral-950/25"
                  : "bg-neutral-700/80"
              }`}
            />
          );
        };

        return (
          <div
            key={player.id}
            className={`relative rounded-xl overflow-hidden flex flex-col justify-between p-2.5 md:p-3 transition-all duration-300 ${
              isIpponWinner
                ? "bg-yellow-400 text-neutral-950 border-4 border-white shadow-[0_0_35px_rgba(250,204,21,0.95)]"
                : isVotingOrReady
                ? "bg-gradient-to-b from-amber-950/95 to-neutral-900 text-white border-4 border-yellow-400 shadow-[0_0_30px_rgba(250,204,21,0.85)]"
                : "bg-neutral-900/90 text-white border-2 border-neutral-700"
            }`}
          >
            {isVotingOrReady && (
              <div className="mx-auto mb-1 bg-yellow-400 text-neutral-950 text-[11px] md:text-xs font-black px-2.5 py-0.5 rounded-full whitespace-nowrap shadow">
                {status === "voting" ? "回答中！" : "回答者選択中"}
              </div>
            )}

            <div className="text-center border-b border-current/20 pb-1.5">
              <p className="text-lg md:text-2xl font-black truncate tracking-tight">
                {player.name}
              </p>
            </div>

            {/* 前半5本・後半5本を明確に分けて10本すべて確実に表示 */}
            <div className="flex-1 flex flex-col items-center justify-center py-1 min-w-0 w-full">
              <div className="flex items-center justify-center gap-2 sm:gap-3 w-full">
                <div className="flex items-center gap-1">{firstHalf.map(renderBar)}</div>
                <div className="flex items-center gap-1">{secondHalf.map(renderBar)}</div>
              </div>
              <div className="mt-1 text-xs md:text-sm font-bold opacity-85">
                {score} / 10 IPPON
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
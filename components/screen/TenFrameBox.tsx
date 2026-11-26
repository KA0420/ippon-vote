"use client";

import React from "react";
import { Topic, GameStatus } from "../../types/game";

interface TenFrameBoxProps {
  level: number;
  status: GameStatus;
  topic: Topic | undefined;
  stageLabel: string;
}

export const TenFrameBox: React.FC<TenFrameBoxProps> = ({
  level,
  status,
  topic,
  stageLabel,
}) => {
  const isFullClosed = level >= 10 || status === "ippon";
  const isActiveVoting =
    status === "voting" || status === "ippon" || status === "failed";

  // level (0〜10) に応じて、外周(0%)から中心(50%)までの埋まり具合（内側の余白%）を計算
  const clampedLevel = isFullClosed ? 10 : Math.max(0, Math.min(10, level));
  const innerInset = clampedLevel * 5; // 0%, 5%, 10%, ... 50%

  const hasCaption =
    Boolean(topic?.content) &&
    topic?.content.trim() !== "" &&
    topic?.content.trim() !== "画像お題";

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#070709] overflow-hidden select-none p-3 md:p-5">
      {/* 画面いっぱいのお題エリア */}
      <div className="relative z-10 w-[95%] h-[92%] flex flex-col items-center">
        <div className="mb-2 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-neutral-950 font-black px-6 py-1 rounded-full border border-yellow-200/80 text-base md:text-xl tracking-wider shadow-[0_0_20px_rgba(245,158,11,0.45)] shrink-0">
          {stageLabel}
        </div>

        <div
          className={`relative w-full flex-1 bg-white text-neutral-950 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.95)] border-4 border-neutral-800 flex flex-col items-center justify-center text-center overflow-hidden ${
            topic?.type === "image" && topic.imageUrl && !hasCaption
              ? "p-3 md:p-5"
              : "p-5 md:p-8"
          }`}
        >
          {!topic ? (
            <p className="text-4xl md:text-6xl font-black text-neutral-400">
              お題準備中...
            </p>
          ) : topic.type === "image" && topic.imageUrl ? (
            <div className="flex flex-col items-center justify-center w-full h-full gap-2 min-h-0">
              {hasCaption && (
                <p className="text-xl md:text-3xl font-black tracking-tight text-neutral-900 shrink-0">
                  {topic.content}
                </p>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={topic.imageUrl}
                alt="お題画像"
                className={`w-auto h-auto object-contain rounded-xl min-h-0 ${
                  hasCaption
                    ? "max-w-full max-h-[calc(100%-3.25rem)]"
                    : "max-w-full max-h-full"
                }`}
              />
            </div>
          ) : (
            <p className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black leading-tight tracking-tight text-neutral-950 whitespace-pre-wrap">
              {topic.content}
            </p>
          )}
        </div>
      </div>

      {/* 外周(0%)から内側(最大50%)へ、隙間なく額縁状に伸びていくレイヤー */}
      {isActiveVoting && clampedLevel > 0 && (
        <div
          style={{
            clipPath: `polygon(
              0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%,
              ${innerInset}% ${innerInset}%,
              ${innerInset}% ${100 - innerInset}%,
              ${100 - innerInset}% ${100 - innerInset}%,
              ${100 - innerInset}% ${innerInset}%,
              ${innerInset}% ${innerInset}%
            )`,
          }}
          className="absolute inset-0 z-20 pointer-events-none transition-all duration-200 bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 shadow-[inset_0_0_40px_rgba(0,0,0,0.65)]"
        >
          {/* 10段階目（70%到達）は全面を完全に塗りつぶす */}
          {isFullClosed && (
            <div className="w-full h-full bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600" />
          )}
        </div>
      )}

      {/* IPPON達成時のロゴ演出 */}
      {status === "ippon" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-[2px] pointer-events-none">
          <div className="bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600 border-[8px] border-neutral-950 px-12 py-6 md:px-20 md:py-10 rounded-3xl shadow-[0_0_90px_rgba(251,191,36,0.95)] animate-bounce">
            <span className="text-7xl md:text-9xl font-black italic tracking-tighter text-neutral-950">
              IPPON!
            </span>
          </div>
        </div>
      )}

      {/* 未達終了時のオーバーレイ */}
      {status === "failed" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 pointer-events-none">
          <div className="bg-neutral-950/95 border-2 border-neutral-600 px-10 py-4 rounded-2xl shadow-2xl">
            <span className="text-3xl md:text-5xl font-black text-neutral-300 tracking-widest">
              判定終了
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
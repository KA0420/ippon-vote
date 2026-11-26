"use client";

import React, { useEffect, useRef, useState } from "react";
import { ref, onValue } from "firebase/database";
import confetti from "canvas-confetti";
import { QRCodeSVG } from "qrcode.react";
import { db } from "../../lib/firebase";
import {
  GameState,
  GameSettings,
  Player,
  Topic,
  StageId,
  GameStatus,
} from "../../types/game";
import { calculateFrameLevel, getStagePlayers } from "../../lib/gameLogic";
import { soundFX } from "../../lib/sound";
import { TenFrameBox } from "../../components/screen/TenFrameBox";
import { PlayerStandings } from "../../components/screen/PlayerStandings";
import { WinnerOverlay } from "../../components/screen/WinnerOverlay";

const STAGE_LABELS: Record<StageId, string> = {
  blockA: "予選 Aブロック",
  blockB: "予選 Bブロック",
  blockC: "予選 Cブロック",
  final: "決 勝 戦",
};

// 1段階ずつリングが閉じる最短間隔（ms）※一気に投票が入ってもこの速度以上には速くならない
const STEP_INTERVAL_MS = 150;

// 10回目のリング縮小が画面を埋めきってから IPPON! を出すまでの待ち時間（ms）
const IPPON_RING_DELAY_MS = 400;

export default function ScreenPage() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [topics, setTopics] = useState<Topic[]>([]);
  const [voteCount, setVoteCount] = useState<number>(0);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [showWinnerBanner, setShowWinnerBanner] = useState<boolean>(false);

  // 速度上限付きで1段階ずつ追従する表示レベル（0〜10）
  const [animatedLevel, setAnimatedLevel] = useState<number>(0);
  const [displayStatus, setDisplayStatus] = useState<GameStatus>("idle");

  const prevAnimatedLevelRef = useRef<number>(0);
  const prevDisplayStatusRef = useRef<string>("idle");

  useEffect(() => {
    const unsubState = onValue(ref(db, "gameState"), (snap) => {
      if (snap.exists()) setGameState(snap.val());
    });
    const unsubSettings = onValue(ref(db, "settings"), (snap) => {
      if (snap.exists()) setSettings(snap.val());
    });
    const unsubPlayers = onValue(ref(db, "players"), (snap) => {
      if (snap.exists()) setPlayers(snap.val());
    });
    const unsubTopics = onValue(ref(db, "topics"), (snap) => {
      if (snap.exists()) {
        const val = snap.val();
        setTopics(Array.isArray(val) ? val : Object.values(val));
      }
    });

    return () => {
      unsubState();
      unsubSettings();
      unsubPlayers();
      unsubTopics();
    };
  }, []);

  useEffect(() => {
    if (!gameState?.roundId) {
      setVoteCount(0);
      return;
    }
    const votesRef = ref(db, `votes/${gameState.roundId}`);
    const unsubVotes = onValue(votesRef, (snap) => {
      if (snap.exists()) {
        setVoteCount(Object.keys(snap.val()).length);
      } else {
        setVoteCount(0);
      }
    });
    return () => unsubVotes();
  }, [gameState?.roundId]);

  const targetLevel = !gameState
    ? 0
    : gameState.status === "idle" || gameState.status === "ready"
    ? 0
    : gameState.status === "ippon"
    ? 10
    : calculateFrameLevel(
        voteCount,
        gameState.fixedDenominator,
        gameState.fixedThresholdPercent
      );

  useEffect(() => {
    if (targetLevel === 0) {
      setAnimatedLevel(0);
      return;
    }
    if (animatedLevel === targetLevel) return;

    const timer = setTimeout(() => {
      setAnimatedLevel((prev) =>
        prev < targetLevel ? prev + 1 : Math.max(0, prev - 1)
      );
    }, STEP_INTERVAL_MS);

    return () => clearTimeout(timer);
  }, [animatedLevel, targetLevel]);

  useEffect(() => {
    if (!gameState) return;

    if (gameState.status === "ippon") {
      if (displayStatus === "ippon") return;
      if (animatedLevel < 10) {
        if (displayStatus !== "voting") setDisplayStatus("voting");
        return;
      }
      const timer = setTimeout(() => {
        setDisplayStatus("ippon");
      }, IPPON_RING_DELAY_MS);
      return () => clearTimeout(timer);
    }

    setDisplayStatus(gameState.status);
  }, [gameState, animatedLevel, displayStatus]);

  useEffect(() => {
    if (!gameState || !audioUnlocked) return;

    if (
      animatedLevel > prevAnimatedLevelRef.current &&
      animatedLevel >= 1 &&
      animatedLevel <= 10
    ) {
      soundFX.playStepTick(animatedLevel);
    }
    prevAnimatedLevelRef.current = animatedLevel;

    if (prevDisplayStatusRef.current !== displayStatus) {
      if (displayStatus === "ippon") {
        soundFX.playIppon();
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.55 },
        });
      } else if (displayStatus === "failed") {
        soundFX.playFailed();
      }
      prevDisplayStatusRef.current = displayStatus;
    }
  }, [animatedLevel, gameState, displayStatus, audioUnlocked]);

  const stagePlayers = gameState
    ? getStagePlayers(players, gameState.currentStage)
    : [];

  const winnerPlayer = stagePlayers.find((p) => {
    const score =
      gameState?.currentStage === "final" ? p.finalScore : p.blockScore;
    return score >= 10;
  });

  useEffect(() => {
    if (winnerPlayer) {
      const delay =
        gameState?.status === "ippon" ? 3000 + IPPON_RING_DELAY_MS : 300;
      const timer = setTimeout(() => {
        setShowWinnerBanner(true);
        if (audioUnlocked) soundFX.playWinnerFanfare();
        confetti({
          particleCount: 250,
          spread: 120,
          origin: { y: 0.45 },
        });
      }, delay);

      return () => clearTimeout(timer);
    } else {
      setShowWinnerBanner(false);
    }
  }, [winnerPlayer, gameState?.status, audioUnlocked]);

  if (!gameState) {
    return (
      <div className="w-screen h-screen bg-neutral-950 text-white flex items-center justify-center text-2xl font-bold">
        システム接続中...（Firebaseに初期データを入れると画面が表示されます）
      </div>
    );
  }

  const currentTopic = topics[gameState.currentTopicIndex];
  const resolvedVoteUrl =
    settings?.voteUrl ||
    (typeof window !== "undefined"
      ? `${window.location.origin}/vote`
      : "https://example.com/vote");

  return (
    <main className="relative w-screen h-screen bg-neutral-950 text-white flex flex-col overflow-hidden">
      {!audioUnlocked && (
        <button
          onClick={() => {
            soundFX.playStepTick(1);
            setAudioUnlocked(true);
          }}
          className="fixed top-4 right-4 z-50 bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-black px-5 py-2.5 rounded-full shadow-lg border-2 border-neutral-950 animate-pulse cursor-pointer"
        >
          🔊 クリックしてスクリーン音声を有効化
        </button>
      )}

      <section className="w-full h-[72%]">
        <TenFrameBox
          level={animatedLevel}
          status={displayStatus}
          topic={currentTopic}
          stageLabel={STAGE_LABELS[gameState.currentStage]}
        />
      </section>

      <section className="w-full h-[28%]">
        <PlayerStandings
          players={stagePlayers}
          activePlayerId={gameState.activePlayerId}
          status={displayStatus}
          stage={gameState.currentStage}
        />
      </section>

      {showWinnerBanner && winnerPlayer && (
        <WinnerOverlay winner={winnerPlayer} stage={gameState.currentStage} />
      )}

      {gameState.showQrModal && (
        <div className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white text-neutral-950 p-10 rounded-3xl border-8 border-yellow-400 flex flex-col items-center gap-5 shadow-2xl max-w-lg w-full mx-4">
            <h2 className="text-3xl md:text-4xl font-black">
              📱 スマホで投票に参加しよう！
            </h2>
            <div className="p-4 bg-white border-4 border-neutral-900 rounded-2xl">
              <QRCodeSVG value={resolvedVoteUrl} size={280} />
            </div>
            <p className="text-xl font-bold text-neutral-700 text-center">
              カメラで読み取って待機画面を開いてください
            </p>
            <p className="text-xs font-mono bg-neutral-100 px-3 py-1.5 rounded border border-neutral-300 text-neutral-800 break-all">
              {resolvedVoteUrl}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
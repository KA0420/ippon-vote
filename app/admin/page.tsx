"use client";

import React, { useEffect, useRef, useState } from "react";
import { ref, onValue, set, update, remove } from "firebase/database";
import { db } from "../../lib/firebase";
import {
  GameState,
  GameSettings,
  Player,
  Topic,
  StageId,
} from "../../types/game";
import {
  getRequiredVotes,
  getStagePlayers,
  computeAutoFinalists,
  isActivePlayer,
} from "../../lib/gameLogic";

const INITIAL_PLAYERS: Record<string, Player> = {
  p1: { id: "p1", name: "田中 太郎", block: "blockA", blockScore: 0, finalScore: 0, isFinalist: false },
  p2: { id: "p2", name: "佐藤 花子", block: "blockA", blockScore: 0, finalScore: 0, isFinalist: false },
  p3: { id: "p3", name: "鈴木 一郎", block: "blockA", blockScore: 0, finalScore: 0, isFinalist: false },
  p4: { id: "p4", name: "高橋 美咲", block: "blockA", blockScore: 0, finalScore: 0, isFinalist: false },
  p5: { id: "p5", name: "伊藤 健太", block: "blockA", blockScore: 0, finalScore: 0, isFinalist: false },
  p6: { id: "p6", name: "渡辺 直美", block: "blockB", blockScore: 0, finalScore: 0, isFinalist: false },
  p7: { id: "p7", name: "山本 大輔", block: "blockB", blockScore: 0, finalScore: 0, isFinalist: false },
  p8: { id: "p8", name: "中村 さくら", block: "blockB", blockScore: 0, finalScore: 0, isFinalist: false },
  p9: { id: "p9", name: "小林 翔太", block: "blockB", blockScore: 0, finalScore: 0, isFinalist: false },
  p10: { id: "p10", name: "加藤 優子", block: "blockB", blockScore: 0, finalScore: 0, isFinalist: false },
  p11: { id: "p11", name: "吉田 拓海", block: "blockC", blockScore: 0, finalScore: 0, isFinalist: false },
  p12: { id: "p12", name: "山田 彩乃", block: "blockC", blockScore: 0, finalScore: 0, isFinalist: false },
  p13: { id: "p13", name: "佐々木 涼", block: "blockC", blockScore: 0, finalScore: 0, isFinalist: false },
  p14: { id: "p14", name: "山口 結衣", block: "blockC", blockScore: 0, finalScore: 0, isFinalist: false },
  p15: { id: "p15", name: "松本 隆", block: "blockC", blockScore: 0, finalScore: 0, isFinalist: false },
};

const INITIAL_TOPICS: Topic[] = [
  { id: "t1", type: "text", content: "こんな同窓会はイヤだ。どんな同窓会？" },
  { id: "t2", type: "text", content: "卒業アルバムの個人写真の下に書かれていたらショックな一言とは？" },
  { id: "t3", type: "text", content: "10年ぶりに再会した同級生が「こいつ絶対に何か隠してるな」と思った理由とは？" },
  { id: "t4", type: "text", content: "学生時代まったく目立たなかったのに、今日一番オーラを放っていたアイツの職業は？" },
];

function compressImageFileToDataUrl(
  file: File,
  maxWidth = 1280,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () =>
        reject(
          new Error(
            "この画像形式はブラウザで読み込めませんでした（JPEG / PNG / WebPをお試しください）"
          )
        );
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("ファイルの読み込みに失敗しました"));
    reader.readAsDataURL(file);
  });
}

export default function AdminPage() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [topics, setTopics] = useState<Topic[]>([]);
  const [voteCount, setVoteCount] = useState<number>(0);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState<number>(10);

  const [newTopicText, setNewTopicText] = useState<string>("");
  const [newTopicImageDataUrl, setNewTopicImageDataUrl] = useState<string>("");
  const [bulkTopicsText, setBulkTopicsText] = useState<string>("");
  const [isProcessingImage, setIsProcessingImage] = useState<boolean>(false);
  const [playerNameDrafts, setPlayerNameDrafts] = useState<Record<string, string>>({});
  const [bulkPlayersText, setBulkPlayersText] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const judgingLockRef = useRef<string | null>(null);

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
    const unsubPresence = onValue(ref(db, "presence"), (snap) => {
      if (snap.exists()) {
        setOnlineCount(Object.keys(snap.val()).length);
      } else {
        setOnlineCount(0);
      }
    });

    return () => {
      unsubState();
      unsubSettings();
      unsubPlayers();
      unsubTopics();
      unsubPresence();
    };
  }, []);

  useEffect(() => {
    const drafts: Record<string, string> = {};
    Object.entries(players).forEach(([id, p]) => {
      drafts[id] = p.name;
    });
    setPlayerNameDrafts(drafts);
  }, [players]);

  useEffect(() => {
    if (!gameState?.roundId) {
      setVoteCount(0);
      return;
    }
    const unsubVotes = onValue(ref(db, `votes/${gameState.roundId}`), (snap) => {
      if (snap.exists()) {
        setVoteCount(Object.keys(snap.val()).length);
      } else {
        setVoteCount(0);
      }
    });
    return () => unsubVotes();
  }, [gameState?.roundId]);

  const stagePlayers = gameState
    ? getStagePlayers(players, gameState.currentStage)
    : [];

  const stageWinner = stagePlayers.find((p) => {
    const score =
      gameState?.currentStage === "final" ? p.finalScore : p.blockScore;
    return score >= 10;
  });

  const handleInitializeData = async () => {
    if (
      gameState &&
      !confirm("現在のスコアや進行状況をリセットして初期データを投入しますか？")
    ) {
      return;
    }

    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

    const initialState: GameState = {
      currentStage: "blockA",
      status: "idle",
      currentTopicIndex: 0,
      activePlayerId: null,
      roundId: "round_" + Date.now(),
      votingStartedAt: null,
      fixedDenominator: 65,
      fixedThresholdPercent: 70,
      ipponAchievedAt: null,
      showQrModal: false,
    };

    const initialSettings: GameSettings = {
      denominatorMode: "auto",
      manualDenominator: 65,
      thresholdPercent: 70,
      voteUrl: `${origin}/vote`,
    };

    await set(ref(db), {
      gameState: initialState,
      settings: initialSettings,
      players: INITIAL_PLAYERS,
      topics: INITIAL_TOPICS,
      votes: {},
      presence: {},
    });

    alert("初期データを投入しました！");
  };

  useEffect(() => {
    if (!gameState || !gameState.activePlayerId) return;
    if (gameState.status === "ippon") return;

    const required = getRequiredVotes(
      gameState.fixedDenominator,
      gameState.fixedThresholdPercent
    );

    if (voteCount >= required && judgingLockRef.current !== gameState.roundId) {
      judgingLockRef.current = gameState.roundId;

      const player = players[gameState.activePlayerId];
      if (!player) return;

      const isFinal = gameState.currentStage === "final";
      const scoreField = isFinal ? "finalScore" : "blockScore";
      const currentScore = isFinal ? player.finalScore : player.blockScore;
      const nextScore = Math.min(10, currentScore + 1);

      update(ref(db), {
        "gameState/status": "ippon",
        "gameState/ipponAchievedAt": Date.now(),
        [`players/${player.id}/${scoreField}`]: nextScore,
      });
    }
  }, [voteCount, gameState, players]);

  useEffect(() => {
    if (!gameState || gameState.status !== "voting" || !gameState.votingStartedAt) {
      setRemainingSec(10);
      return;
    }

    const interval = setInterval(() => {
      const elapsed = (Date.now() - gameState.votingStartedAt!) / 1000;
      const left = Math.max(0, 10 - elapsed);
      setRemainingSec(Number(left.toFixed(1)));

      if (left <= 0 && judgingLockRef.current !== gameState.roundId) {
        judgingLockRef.current = gameState.roundId;
        update(ref(db, "gameState"), {
          status: "failed",
        });
      }
    }, 100);

    return () => clearInterval(interval);
  }, [gameState]);

  const handleStageChange = async (stage: StageId) => {
    judgingLockRef.current = null;
    await update(ref(db, "gameState"), {
      currentStage: stage,
      status: "idle",
      activePlayerId: null,
      roundId: "round_" + Date.now(),
      votingStartedAt: null,
      ipponAchievedAt: null,
    });
  };

  const handleTopicChange = async (newIndex: number) => {
    if (newIndex < 0 || newIndex >= topics.length) return;
    judgingLockRef.current = null;
    await update(ref(db, "gameState"), {
      currentTopicIndex: newIndex,
      status: "idle",
      activePlayerId: null,
      roundId: "round_" + Date.now(),
      votingStartedAt: null,
      ipponAchievedAt: null,
    });
  };

  const handleSelectPlayer = async (playerId: string) => {
    if (
      !gameState ||
      gameState.status === "voting" ||
      gameState.status === "ippon" ||
      stageWinner
    ) {
      return;
    }

    if (gameState.activePlayerId === playerId) {
      judgingLockRef.current = null;
      await update(ref(db, "gameState"), {
        activePlayerId: null,
        status: "idle",
        roundId: "round_" + Date.now(),
        votingStartedAt: null,
        ipponAchievedAt: null,
      });
      return;
    }

    judgingLockRef.current = null;
    await update(ref(db, "gameState"), {
      activePlayerId: playerId,
      status: "ready",
    });
  };

  const handleStartVoting = async () => {
    if (!gameState || !settings || !gameState.activePlayerId || stageWinner) return;

    const currentDenom =
      settings.denominatorMode === "auto"
        ? Math.max(1, onlineCount)
        : Math.max(1, settings.manualDenominator);

    judgingLockRef.current = null;
    await update(ref(db, "gameState"), {
      status: "voting",
      roundId: "round_" + Date.now(),
      votingStartedAt: Date.now(),
      fixedDenominator: currentDenom,
      fixedThresholdPercent: settings.thresholdPercent,
      ipponAchievedAt: null,
    });
  };

  const handleNextTurn = async () => {
    if (stageWinner) return;
    judgingLockRef.current = null;
    await update(ref(db, "gameState"), {
      status: "idle",
      activePlayerId: null,
      roundId: "round_" + Date.now(),
      votingStartedAt: null,
      ipponAchievedAt: null,
    });
  };

  const handleAddDummyVotes = async (count: number) => {
    if (!gameState?.roundId || !settings || stageWinner) return;

    const currentDenom =
      settings.denominatorMode === "auto"
        ? Math.max(1, onlineCount)
        : Math.max(1, settings.manualDenominator);

    const updates: Record<string, unknown> = {};
    const now = Date.now();
    for (let i = 0; i < count; i++) {
      updates[`votes/${gameState.roundId}/dummy_${now}_${i}`] = true;
    }

    if (
      gameState.status !== "voting" &&
      gameState.status !== "ippon" &&
      gameState.status !== "failed"
    ) {
      updates["gameState/fixedDenominator"] = currentDenom;
      updates["gameState/fixedThresholdPercent"] = settings.thresholdPercent;
    }

    await update(ref(db), updates);
  };

  const handleClearRoundVotes = async () => {
    if (!gameState?.roundId) return;
    judgingLockRef.current = null;
    await remove(ref(db, `votes/${gameState.roundId}`));
    await update(ref(db, "gameState"), {
      status: gameState.activePlayerId ? "ready" : "idle",
      ipponAchievedAt: null,
    });
  };

  const handleAdjustScore = async (player: Player, delta: number) => {
    if (!gameState) return;
    const isFinal = gameState.currentStage === "final";
    const field = isFinal ? "finalScore" : "blockScore";
    const current = isFinal ? player.finalScore : player.blockScore;
    const nextVal = Math.min(10, Math.max(0, current + delta));
    await update(ref(db, `players/${player.id}`), {
      [field]: nextVal,
    });
  };

  const handleAutoSetFinalists = async () => {
    const finalistIds = new Set(computeAutoFinalists(players));
    const updates: Record<string, boolean> = {};
    Object.keys(players).forEach((pid) => {
      updates[`players/${pid}/isFinalist`] = finalistIds.has(pid);
    });
    await update(ref(db), updates);
    alert("各ブロック1位3名＋残り12名から上位2名の計5名を決勝進出にセットしました！");
  };

  const handleToggleFinalist = async (player: Player) => {
    await update(ref(db, `players/${player.id}`), {
      isFinalist: !player.isFinalist,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setNewTopicImageDataUrl(dataUrl);
    } catch (err) {
      alert(err instanceof Error ? err.message : "画像の読み込みに失敗しました");
      setNewTopicImageDataUrl("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleClearSelectedFile = () => {
    setNewTopicImageDataUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedText = newTopicText.trim();
    if (!trimmedText && !newTopicImageDataUrl) return;

    const nextTopic: Topic = newTopicImageDataUrl
      ? {
          id: `t_${Date.now()}`,
          type: "image",
          content: trimmedText || "画像お題",
          imageUrl: newTopicImageDataUrl,
        }
      : {
          id: `t_${Date.now()}`,
          type: "text",
          content: trimmedText,
        };

    const nextTopics = [...topics, nextTopic];
    await set(ref(db, "topics"), nextTopics);
    setNewTopicText("");
    handleClearSelectedFile();
  };

  const handleBulkAddTopics = async () => {
    const lines = bulkTopicsText
      .split(/\r?\n/)
      .map((line) => line.replace(/^[・\-*●\d.)．、\s]+/, "").trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) {
      alert("追加するお題を1行ずつ入力してください。");
      return;
    }

    const baseTime = Date.now();
    const added: Topic[] = lines.map((content, idx) => ({
      id: `t_${baseTime}_${idx}`,
      type: "text",
      content,
    }));

    const nextTopics = [...topics, ...added];
    await set(ref(db, "topics"), nextTopics);
    setBulkTopicsText("");
    alert(`${added.length} 件のお題を追加しました！`);
  };

  const handleClearAllTopics = async () => {
    if (!confirm("登録済みのお題をすべて削除し、空のお題を1件だけ残しますか？")) {
      return;
    }
    const placeholder: Topic[] = [
      { id: `t_${Date.now()}`, type: "text", content: "（お題を入力してください）" },
    ];
    await set(ref(db, "topics"), placeholder);
    await update(ref(db, "gameState"), {
      currentTopicIndex: 0,
      status: "idle",
      activePlayerId: null,
    });
  };

  const handleDeleteTopic = async (indexToDelete: number) => {
    if (topics.length <= 1) {
      alert("お題は最低1つ残してください。");
      return;
    }
    const nextTopics = topics.filter((_, idx) => idx !== indexToDelete);
    await set(ref(db, "topics"), nextTopics);

    if (gameState && gameState.currentTopicIndex >= nextTopics.length) {
      await update(ref(db, "gameState"), {
        currentTopicIndex: Math.max(0, nextTopics.length - 1),
      });
    }
  };

  const handleSavePlayerName = async (playerId: string) => {
    const nextName = (playerNameDrafts[playerId] ?? "").trim();
    await update(ref(db, `players/${playerId}`), {
      name: nextName,
    });
  };

  const handleClearAllPlayers = async () => {
    if (
      !confirm(
        "現在の出場者名（仮名など）をすべて空欄にし、スコア・決勝フラグもリセットしますか？"
      )
    ) {
      return;
    }

    const updates: Record<string, string | number | boolean | null> = {};
    Object.keys(players).forEach((pid) => {
      updates[`players/${pid}/name`] = "";
      updates[`players/${pid}/blockScore`] = 0;
      updates[`players/${pid}/finalScore`] = 0;
      updates[`players/${pid}/isFinalist`] = false;
    });
    updates["gameState/activePlayerId"] = null;
    updates["gameState/status"] = "idle";

    await update(ref(db), updates);
    alert("出場者名をすべて空欄にし、スコアをリセットしました！");
  };

  const handleBulkApplyPlayers = async () => {
    const lines = bulkPlayersText
      .split(/\r?\n/)
      .map((line) => line.replace(/^[・\-*●\d.)．、\s]+/, "").trim())
      .filter((line) => line.length > 0);

    const playerEntries = Object.entries(players);
    if (lines.length === 0) {
      alert("登録したい出場者名を1行ずつ入力してください。");
      return;
    }
    if (lines.length > playerEntries.length) {
      alert(
        `登録できる最大人数は ${playerEntries.length} 名です（現在 ${lines.length} 名入力されています）。`
      );
      return;
    }

    const blocks: ("blockA" | "blockB" | "blockC")[] = [
      "blockA",
      "blockB",
      "blockC",
    ];
    const updates: Record<string, string | number | boolean | null> = {};

    playerEntries.forEach(([pid], idx) => {
      const name = lines[idx] ?? "";
      updates[`players/${pid}/name`] = name;
      updates[`players/${pid}/block`] = blocks[idx % 3];
      updates[`players/${pid}/blockScore`] = 0;
      updates[`players/${pid}/finalScore`] = 0;
      updates[`players/${pid}/isFinalist`] = false;
    });
    updates["gameState/activePlayerId"] = null;
    updates["gameState/status"] = "idle";

    await update(ref(db), updates);
    setBulkPlayersText("");
    alert(`${lines.length} 名の出場者を登録し、A・B・Cブロックに振り分けました！`);
  };

  const handleRebalanceBlocks = async () => {
    const activeList = Object.values(players).filter(isActivePlayer);
    if (activeList.length === 0) {
      alert("参加者が0人です。先に回答者名を入力してください。");
      return;
    }

    const blocks: ("blockA" | "blockB" | "blockC")[] = [
      "blockA",
      "blockB",
      "blockC",
    ];
    const updates: Record<string, string> = {};

    activeList.forEach((p, idx) => {
      updates[`players/${p.id}/block`] = blocks[idx % 3];
    });

    await update(ref(db), updates);
    alert(
      `参加者 ${activeList.length} 名をA・B・Cの3ブロックに均等振り分けました！`
    );
  };

  if (!gameState || !settings) {
    return (
      <main className="min-h-screen bg-neutral-900 text-white p-8 flex flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-black">IPPONグランプリ 運営画面</h1>
        <p className="text-neutral-300">
          まだデータベースに初期データが入っていません。下のボタンを押してください。
        </p>
        <button
          onClick={handleInitializeData}
          className="bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-black px-8 py-4 rounded-xl text-xl shadow-lg cursor-pointer"
        >
          🚀 初期データを投入してスタートする
        </button>
      </main>
    );
  }

  const currentTopic = topics[gameState.currentTopicIndex];
  const activeDenom =
    gameState.status === "voting" ||
    gameState.status === "ippon" ||
    gameState.status === "failed"
      ? gameState.fixedDenominator
      : settings.denominatorMode === "auto"
      ? Math.max(1, onlineCount)
      : settings.manualDenominator;
  const activePercent =
    gameState.status === "voting" ||
    gameState.status === "ippon" ||
    gameState.status === "failed"
      ? gameState.fixedThresholdPercent
      : settings.thresholdPercent;
  const requiredVotes = getRequiredVotes(activeDenom, activePercent);
  const currentPercent =
    activeDenom > 0 ? Math.round((voteCount / activeDenom) * 100) : 0;

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-4 md:p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-neutral-900 p-4 rounded-xl border border-neutral-800">
        <div className="flex items-center gap-3">
          <span className="bg-yellow-400 text-neutral-950 font-black px-3 py-1 rounded text-sm">
            ADMIN
          </span>
          <h1 className="text-xl font-black">運営コントロールパネル</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() =>
              update(ref(db, "gameState"), {
                showQrModal: !gameState.showQrModal,
              })
            }
            className={`px-4 py-2 rounded-lg font-bold text-sm cursor-pointer ${
              gameState.showQrModal
                ? "bg-yellow-400 text-neutral-950"
                : "bg-neutral-800 hover:bg-neutral-700 text-white"
            }`}
          >
            {gameState.showQrModal ? "📱 QR表示中（閉じる）" : "📱 スクリーンにQR表示"}
          </button>

          <button
            onClick={handleInitializeData}
            className="bg-red-900/70 hover:bg-red-800 text-red-100 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
          >
            全データ初期化
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-3">
          <h2 className="text-sm font-bold text-neutral-400">① ステージ・ブロック切替</h2>
          <div className="grid grid-cols-4 gap-2">
            {(["blockA", "blockB", "blockC", "final"] as StageId[]).map((st) => (
              <button
                key={st}
                onClick={() => handleStageChange(st)}
                className={`py-2.5 rounded-lg font-black text-sm cursor-pointer ${
                  gameState.currentStage === st
                    ? "bg-yellow-400 text-neutral-950"
                    : "bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
                }`}
              >
                {st === "blockA"
                  ? "Aブロック"
                  : st === "blockB"
                  ? "Bブロック"
                  : st === "blockC"
                  ? "Cブロック"
                  : "決勝戦"}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-400">
              ② お題コントロール（{gameState.currentTopicIndex + 1} / {topics.length}）
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => handleTopicChange(gameState.currentTopicIndex - 1)}
                disabled={gameState.currentTopicIndex <= 0}
                className="bg-neutral-800 disabled:opacity-40 px-3 py-1 rounded text-sm font-bold cursor-pointer"
              >
                ← 前のお題
              </button>
              <button
                onClick={() => handleTopicChange(gameState.currentTopicIndex + 1)}
                disabled={gameState.currentTopicIndex >= topics.length - 1}
                className="bg-neutral-800 disabled:opacity-40 px-3 py-1 rounded text-sm font-bold cursor-pointer"
              >
                次のお題 →
              </button>
            </div>
          </div>
          <p className="bg-neutral-950 p-3 rounded-lg text-sm font-bold border border-neutral-800">
            {currentTopic ? currentTopic.content : "お題なし"}
          </p>
        </div>
      </section>

      <section className="bg-neutral-900 p-5 rounded-xl border-2 border-yellow-500/50 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black text-yellow-400">
            ③ 回答者選択 ＆ 採点進行
          </h2>
          <div className="text-sm font-bold bg-neutral-950 px-4 py-1.5 rounded-full border border-neutral-800">
            状態：
            <span className="text-yellow-400 ml-1">
              {stageWinner
                ? `🏆 10本先取で自動終了（勝者：${stageWinner.name}）`
                : gameState.status === "idle"
                ? "待機中（回答者を選んでください）"
                : gameState.status === "ready"
                ? "回答者セット完了（投票開始待ち）"
                : gameState.status === "voting"
                ? `採点受付中！残り ${remainingSec} 秒`
                : gameState.status === "ippon"
                ? "🎉 IPPON達成！（結果表示中）"
                : "判定終了（結果表示中）"}
            </span>
          </div>
        </div>

        {stageWinner && (
          <div className="bg-yellow-400 text-neutral-950 p-4 rounded-xl font-black flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <span>
              🏆 {stageWinner.name} さんが10本に到達したため、このステージは自動終了・停止しました！
            </span>
            <span className="text-xs bg-neutral-950 text-yellow-400 px-3 py-1.5 rounded-full">
              ①から次のブロック／決勝戦へ切り替えてください（誤加算時は下の -1 で戻せます）
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {stagePlayers.map((p) => {
            const isSelected = gameState.activePlayerId === p.id;
            const score =
              gameState.currentStage === "final" ? p.finalScore : p.blockScore;
            return (
              <button
                key={p.id}
                onClick={() => handleSelectPlayer(p.id)}
                disabled={
                  gameState.status === "voting" ||
                  gameState.status === "ippon" ||
                  !!stageWinner
                }
                className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isSelected
                    ? "bg-yellow-400 text-neutral-950 border-white font-black scale-[1.02]"
                    : "bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-white"
                }`}
              >
                <div className="text-base font-black truncate">{p.name}</div>
                <div className="text-xs font-bold opacity-80 mt-1">
                  現在 {score} / 10 本 {isSelected ? "（再クリックで解除）" : ""}
                </div>
              </button>
            );
          })}
        </div>

        {!stageWinner && (
          <div className="flex flex-wrap items-center gap-4 pt-2">
            {gameState.status === "ready" && (
              <button
                onClick={handleStartVoting}
                className="flex-1 min-w-[240px] bg-green-500 hover:bg-green-400 text-neutral-950 font-black py-4 px-6 rounded-xl text-xl shadow-lg cursor-pointer"
              >
                ▶ 投票開始（10秒カウントスタート）
              </button>
            )}

            {(gameState.status === "ippon" || gameState.status === "failed") && (
              <button
                onClick={handleNextTurn}
                className="flex-1 min-w-[240px] bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-black py-4 px-6 rounded-xl text-xl shadow-lg cursor-pointer"
              >
                次へ（待機状態に戻す） →
              </button>
            )}

            {gameState.status === "voting" && (
              <div className="flex-1 bg-neutral-950 p-4 rounded-xl border border-yellow-400 flex items-center justify-between">
                <span className="font-bold text-yellow-400">
                  投票受付中...（{voteCount} / {requiredVotes} 票でIPPON）
                </span>
                <span className="text-2xl font-black">{remainingSec}s</span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-3">
          <h2 className="text-sm font-bold text-neutral-400">④ リアルタイム投票モニター</h2>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-neutral-950 p-3 rounded-lg">
              <div className="text-xs text-neutral-400">オンライン人数</div>
              <div className="text-2xl font-black text-green-400">{onlineCount} 人</div>
            </div>
            <div className="bg-neutral-950 p-3 rounded-lg">
              <div className="text-xs text-neutral-400">現在票数 / 必要票数</div>
              <div className="text-2xl font-black text-yellow-400">
                {voteCount} / {requiredVotes}
              </div>
            </div>
            <div className="bg-neutral-950 p-3 rounded-lg">
              <div className="text-xs text-neutral-400">現在投票率</div>
              <div className="text-2xl font-black">{currentPercent}%</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-800">
            <button
              onClick={() => handleAddDummyVotes(1)}
              disabled={!!stageWinner}
              className="bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-yellow-300 px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
            >
              +1票テスト
            </button>
            <button
              onClick={() => handleAddDummyVotes(5)}
              disabled={!!stageWinner}
              className="bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-yellow-300 px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
            >
              +5票テスト
            </button>
            <button
              onClick={() => handleAddDummyVotes(requiredVotes)}
              disabled={!!stageWinner}
              className="bg-yellow-500/20 hover:bg-yellow-500/30 disabled:opacity-40 text-yellow-300 border border-yellow-500/50 px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
            >
              達成ラインまで一気に票を入れる
            </button>
            <button
              onClick={handleClearRoundVotes}
              className="bg-neutral-800 hover:bg-neutral-700 text-neutral-300 px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
            >
              この回の票をリセット
            </button>
          </div>
        </div>

        <div className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-3">
          <h2 className="text-sm font-bold text-neutral-400">⑤ 分母・達成ライン・QR用URL設定</h2>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <select
              value={settings.denominatorMode}
              onChange={(e) =>
                update(ref(db, "settings"), {
                  denominatorMode: e.target.value,
                })
              }
              className="bg-neutral-800 px-3 py-2 rounded-lg font-bold"
            >
              <option value="auto">自動（オンライン人数）</option>
              <option value="manual">手動（固定人数）</option>
            </select>

            {settings.denominatorMode === "manual" && (
              <label className="flex items-center gap-1">
                分母:
                <input
                  type="number"
                  min={1}
                  value={settings.manualDenominator}
                  onChange={(e) =>
                    update(ref(db, "settings"), {
                      manualDenominator: Math.max(1, Number(e.target.value)),
                    })
                  }
                  className="w-20 bg-neutral-800 px-2 py-1.5 rounded font-bold"
                />
                人
              </label>
            )}

            <label className="flex items-center gap-1">
              達成ライン:
              <input
                type="number"
                min={1}
                max={100}
                value={settings.thresholdPercent}
                onChange={(e) =>
                  update(ref(db, "settings"), {
                    thresholdPercent: Math.min(100, Math.max(1, Number(e.target.value))),
                  })
                }
                className="w-20 bg-neutral-800 px-2 py-1.5 rounded font-bold"
              />
              %
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-800 text-xs">
            <span className="text-neutral-400 font-bold">QR用URL:</span>
            <input
              type="text"
              value={settings.voteUrl || ""}
              onChange={(e) =>
                update(ref(db, "settings"), {
                  voteUrl: e.target.value.trim(),
                })
              }
              placeholder="https://xxxx.trycloudflare.com/vote"
              className="flex-1 min-w-[200px] bg-neutral-800 px-2.5 py-1.5 rounded font-mono text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  update(ref(db, "settings"), {
                    voteUrl: `${window.location.origin}/vote`,
                  });
                }
              }}
              className="bg-yellow-400 hover:bg-yellow-300 text-neutral-950 px-2.5 py-1.5 rounded font-black cursor-pointer shrink-0"
            >
              今の画面のURLを反映
            </button>
          </div>
        </div>
      </section>

      <section className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-neutral-400">
            ⑥ スコア手動補正（現在のステージ）＆ 決勝進出者管理
          </h2>
          <button
            onClick={handleAutoSetFinalists}
            className="bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black px-4 py-2 rounded-lg text-xs cursor-pointer"
          >
            🏆 予選結果から決勝進出5名を自動選出する
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          {stagePlayers.map((p) => {
            const score =
              gameState.currentStage === "final" ? p.finalScore : p.blockScore;
            return (
              <div
                key={p.id}
                className="bg-neutral-950 p-3 rounded-lg flex items-center justify-between border border-neutral-800"
              >
                <div>
                  <div className="text-sm font-bold">{p.name}</div>
                  <div className="text-xs text-yellow-400 font-black">{score} / 10 本</div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleAdjustScore(p, -1)}
                    className="w-8 h-8 bg-neutral-800 hover:bg-neutral-700 rounded font-black cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    onClick={() => handleAdjustScore(p, 1)}
                    disabled={!!stageWinner}
                    className="w-8 h-8 bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 rounded font-black cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-neutral-800">
          <p className="text-xs text-neutral-400 mb-2">
            出場中メンバー一覧（チェックが入っている5名が「決勝戦」に表示されます・同点時は手動調整可）
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-xs">
            {Object.values(players)
              .filter(isActivePlayer)
              .map((p) => (
                <label
                  key={p.id}
                  className={`flex items-center justify-between p-2 rounded border cursor-pointer ${
                    p.isFinalist
                      ? "bg-yellow-400/20 border-yellow-400 text-white"
                      : "bg-neutral-950 border-neutral-800 text-neutral-400"
                  }`}
                >
                  <span className="truncate font-bold">
                    [{p.block.replace("block", "")}] {p.name} ({p.blockScore}本)
                  </span>
                  <input
                    type="checkbox"
                    checked={p.isFinalist}
                    onChange={() => handleToggleFinalist(p)}
                    className="ml-2 accent-yellow-400"
                  />
                </label>
              ))}
          </div>
        </div>
      </section>

      <section className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-neutral-400">
            ⑦ お題の追加・一覧管理（1件追加／改行区切り一括追加／ファイル選択対応）
          </h2>
          <button
            type="button"
            onClick={handleClearAllTopics}
            className="bg-red-950 hover:bg-red-900 text-red-200 px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
          >
            お題を全削除
          </button>
        </div>

        <form onSubmit={handleAddTopic} className="space-y-3">
          <div className="flex flex-col md:flex-row gap-2">
            <input
              type="text"
              value={newTopicText}
              onChange={(e) => setNewTopicText(e.target.value)}
              placeholder="お題テキストを入力（画像お題でも補足文として表示できます）"
              className="flex-1 bg-neutral-950 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white"
            />

            <label className="bg-neutral-800 hover:bg-neutral-700 text-white font-bold px-4 py-2 rounded-lg text-sm cursor-pointer shrink-0 text-center">
              {isProcessingImage ? "画像処理中..." : "📁 画像ファイルを選ぶ"}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={isProcessingImage || (!newTopicText.trim() && !newTopicImageDataUrl)}
              className="bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-neutral-950 font-black px-5 py-2 rounded-lg text-sm cursor-pointer shrink-0"
            >
              ＋ お題を追加
            </button>
          </div>

          {newTopicImageDataUrl && (
            <div className="flex items-center gap-3 bg-neutral-950 p-2.5 rounded-lg border border-yellow-400/50">
              <img
                src={newTopicImageDataUrl}
                alt="プレビュー"
                className="w-16 h-12 object-cover rounded border border-neutral-700"
              />
              <span className="text-xs font-bold text-yellow-300 truncate flex-1">
                画像をセットしました
              </span>
              <button
                type="button"
                onClick={handleClearSelectedFile}
                className="bg-neutral-800 hover:bg-neutral-700 text-xs font-bold px-2.5 py-1 rounded cursor-pointer"
              >
                画像を外す
              </button>
            </div>
          )}
        </form>

        <div className="bg-neutral-950/70 p-3 rounded-lg border border-neutral-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-300">
              📋 改行区切りでお題を一括追加（メモ帳やLINEからそのまま貼り付けOK）
            </span>
            <button
              type="button"
              onClick={handleBulkAddTopics}
              className="bg-neutral-800 hover:bg-yellow-400 hover:text-neutral-950 text-yellow-300 font-black px-3.5 py-1.5 rounded text-xs cursor-pointer shrink-0"
            >
              まとめて追加
            </button>
          </div>
          <textarea
            rows={3}
            value={bulkTopicsText}
            onChange={(e) => setBulkTopicsText(e.target.value)}
            placeholder={"1行に1つずつお題を入力\n例：\nこんなコンビニはイヤだ\n卒業文集に書かれていたら困る一言"}
            className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="space-y-2">
          {topics.map((t, idx) => {
            const isCurrent = idx === gameState.currentTopicIndex;
            return (
              <div
                key={t.id || idx}
                className={`flex items-center justify-between gap-3 p-3 rounded-lg border text-sm ${
                  isCurrent
                    ? "bg-yellow-400/15 border-yellow-400"
                    : "bg-neutral-950 border-neutral-800"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-black px-2 py-0.5 rounded bg-neutral-800 text-yellow-400 shrink-0">
                    #{idx + 1}
                  </span>
                  {t.type === "image" && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                      画像
                    </span>
                  )}
                  <span className="font-bold truncate">{t.content}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTopicChange(idx)}
                    className="bg-neutral-800 hover:bg-neutral-700 px-3 py-1 rounded text-xs font-bold cursor-pointer"
                  >
                    このお題にする
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTopic(idx)}
                    className="bg-red-950 hover:bg-red-900 text-red-200 px-2.5 py-1 rounded text-xs font-bold cursor-pointer"
                  >
                    削除
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-neutral-900 p-4 rounded-xl border border-neutral-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-neutral-400">
              ⑧ 出場者設定（空欄で不参加・仮名全消去／改行区切り一括登録）
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleClearAllPlayers}
              className="bg-red-950 hover:bg-red-900 text-red-200 font-bold px-3.5 py-2 rounded-lg text-xs cursor-pointer"
            >
              🧹 仮名を全消去（空欄リセット）
            </button>
            <button
              type="button"
              onClick={handleRebalanceBlocks}
              className="bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black px-4 py-2 rounded-lg text-xs cursor-pointer"
            >
              ⚖️ 入力済みの回答者をA・B・Cに均等振り分け
            </button>
          </div>
        </div>

        <div className="bg-neutral-950/70 p-3 rounded-lg border border-neutral-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-300">
              📋 改行区切りで出場者名を一括入力（最大15名・上からA→B→Cブロックに自動振り分け）
            </span>
            <button
              type="button"
              onClick={handleBulkApplyPlayers}
              className="bg-yellow-400 hover:bg-yellow-300 text-neutral-950 font-black px-3.5 py-1.5 rounded text-xs cursor-pointer shrink-0"
            >
              一括登録してA・B・Cに振り分け
            </button>
          </div>
          <textarea
            rows={4}
            value={bulkPlayersText}
            onChange={(e) => setBulkPlayersText(e.target.value)}
            placeholder={"1行に1人ずつ名前を入力（残りの枠は自動で空欄になります）\n例：\n山田 太郎\n鈴木 花子\n佐藤 次郎"}
            className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {Object.values(players).map((p) => {
            const isEmpty = !(p.name ?? "").trim();
            return (
              <div
                key={p.id}
                className={`flex items-center gap-2 p-2.5 rounded-lg border ${
                  isEmpty
                    ? "bg-neutral-950/40 border-neutral-800/60 opacity-60"
                    : "bg-neutral-950 border-neutral-800"
                }`}
              >
                <span className="text-xs font-black text-yellow-400 w-6 shrink-0">
                  {p.block.replace("block", "")}
                </span>
                <input
                  type="text"
                  value={playerNameDrafts[p.id] ?? p.name}
                  placeholder="空欄で不参加"
                  onChange={(e) =>
                    setPlayerNameDrafts((prev) => ({
                      ...prev,
                      [p.id]: e.target.value,
                    }))
                  }
                  className="flex-1 min-w-0 bg-neutral-900 border border-neutral-700 rounded px-2.5 py-1 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => handleSavePlayerName(p.id)}
                  className="bg-neutral-800 hover:bg-yellow-400 hover:text-neutral-950 text-white font-bold px-3 py-1 rounded text-xs cursor-pointer shrink-0"
                >
                  保存
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
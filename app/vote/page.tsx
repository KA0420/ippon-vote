"use client";

import React, { useEffect, useState } from "react";
import { ref, onValue, set, serverTimestamp, onDisconnect } from "firebase/database";
import { db } from "../../lib/firebase";
import { GameState, Player } from "../../types/game";

function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "server";
  let id = localStorage.getItem("ippon_device_id");
  if (!id) {
    id = "dev_" + Math.random().toString(36).slice(2, 11) + "_" + Date.now();
    localStorage.setItem("ippon_device_id", id);
  }
  return id;
}

export default function VotePage() {
  const [deviceId, setDeviceId] = useState<string>("");
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [votedRoundId, setVotedRoundId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);

  // 端末ID初期化＆ローカル保存済みの投票履歴読み込み
  useEffect(() => {
    const id = getOrCreateDeviceId();
    setDeviceId(id);
    const savedRound = localStorage.getItem("ippon_voted_round");
    if (savedRound) setVotedRoundId(savedRound);
  }, []);

  // オンラインプレゼンス登録（離脱時は自動削除）
  useEffect(() => {
    if (!deviceId || deviceId === "server") return;

    const connectedRef = ref(db, ".info/connected");
    const myPresenceRef = ref(db, `presence/${deviceId}`);

    const unsub = onValue(connectedRef, (snap) => {
      if (snap.val() === true) {
        onDisconnect(myPresenceRef).remove();
        set(myPresenceRef, {
          online: true,
          lastSeen: serverTimestamp(),
        });
      }
    });

    return () => {
      unsub();
    };
  }, [deviceId]);

  // ゲーム状態＆プレイヤー情報購読
  useEffect(() => {
    const unsubState = onValue(ref(db, "gameState"), (snap) => {
      if (snap.exists()) setGameState(snap.val());
    });
    const unsubPlayers = onValue(ref(db, "players"), (snap) => {
      if (snap.exists()) setPlayers(snap.val());
    });
    return () => {
      unsubState();
      unsubPlayers();
    };
  }, []);

  const hasVotedThisRound =
    !!gameState?.roundId && votedRoundId === gameState.roundId;

  const handleVote = async () => {
    if (!gameState || gameState.status !== "voting") return;
    if (!deviceId || hasVotedThisRound || isSending) return;

    setIsSending(true);
    try {
      await set(ref(db, `votes/${gameState.roundId}/${deviceId}`), true);
      localStorage.setItem("ippon_voted_round", gameState.roundId);
      setVotedRoundId(gameState.roundId);
    } catch (err) {
      console.error("投票エラー:", err);
      alert("通信エラーが発生しました。もう一度タップしてください。");
    } finally {
      setIsSending(false);
    }
  };

  if (!gameState) {
    return (
      <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-4 border-yellow-400 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-xl font-bold">会場システムに接続中...</p>
      </main>
    );
  }

  const activePlayer = gameState.activePlayerId
    ? players[gameState.activePlayerId]
    : null;

  return (
    <main className="min-h-screen bg-neutral-950 text-white flex flex-col justify-between p-6 select-none">
      {/* ヘッダー */}
      <header className="text-center border-b border-neutral-800 pb-4">
        <span className="inline-block bg-yellow-400 text-neutral-950 font-black px-4 py-1 rounded-full text-sm tracking-wider">
          同窓会 IPPONグランプリ 審査員席
        </span>
      </header>

      {/* メインエリア */}
      <section className="flex-1 flex flex-col items-center justify-center my-6">
        {gameState.status === "voting" ? (
          <div className="w-full max-w-md flex flex-col items-center gap-6">
            <div className="text-center">
              <p className="text-sm font-bold text-yellow-400 mb-1">現在の回答者</p>
              <h1 className="text-3xl font-black">
                {activePlayer ? `${activePlayer.name} さん` : "採点中！"}
              </h1>
            </div>

            {hasVotedThisRound ? (
              <div className="w-full aspect-square max-w-[280px] rounded-full bg-neutral-800 border-8 border-yellow-400 flex flex-col items-center justify-center p-6 text-center shadow-[0_0_40px_rgba(250,204,21,0.4)]">
                <span className="text-4xl font-black text-yellow-400 mb-2">
                  投票完了！
                </span>
                <p className="text-sm text-neutral-300 font-bold">
                  スクリーンをご覧ください
                </p>
              </div>
            ) : (
              <button
                onClick={handleVote}
                disabled={isSending}
                className="w-full aspect-square max-w-[280px] rounded-full bg-gradient-to-b from-yellow-300 via-yellow-400 to-amber-500 active:scale-95 transition-transform border-8 border-white shadow-[0_0_50px_rgba(250,204,21,0.85)] flex flex-col items-center justify-center p-6 text-neutral-950 cursor-pointer"
              >
                <span className="text-5xl font-black italic tracking-tighter mb-2">
                  IPPON!
                </span>
                <span className="text-lg font-extrabold bg-neutral-950 text-yellow-400 px-4 py-1 rounded-full">
                  面白ければタップ！
                </span>
              </button>
            )}
          </div>
        ) : gameState.status === "ippon" ? (
          <div className="text-center space-y-4">
            <div className="inline-block bg-yellow-400 text-neutral-950 text-5xl font-black italic px-8 py-4 rounded-2xl border-4 border-white shadow-lg">
              IPPON!
            </div>
            <p className="text-xl font-bold text-neutral-200">
              {activePlayer ? `${activePlayer.name} さん 1本獲得！` : "IPPON達成！"}
            </p>
          </div>
        ) : gameState.status === "failed" ? (
          <div className="text-center space-y-3">
            <p className="text-3xl font-black text-neutral-400">判定終了</p>
            <p className="text-base text-neutral-400">
              次の回答をお待ちください
            </p>
          </div>
        ) : (
          <div className="text-center space-y-4 max-w-sm">
            <div className="w-16 h-16 mx-auto rounded-full bg-neutral-900 border-2 border-yellow-500/50 flex items-center justify-center text-2xl">
              🎤
            </div>
            <h2 className="text-2xl font-black">
              {gameState.status === "ready" && activePlayer
                ? `次は ${activePlayer.name} さんの回答です`
                : "次の回答をお待ちください"}
            </h2>
            <p className="text-sm text-neutral-400 leading-relaxed">
              回答が出たら画面に大きな投票ボタンが現れます。面白かったらタップしてください！
            </p>
          </div>
        )}
      </section>

      {/* フッター */}
      <footer className="text-center text-xs text-neutral-500">
        ※画面は開いたままにしておいてください
      </footer>
    </main>
  );
}
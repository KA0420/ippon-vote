export type StageId = "blockA" | "blockB" | "blockC" | "final";

export type GameStatus =
  | "idle"    // 待機中
  | "ready"   // 回答者セット完了（投票開始待ち）
  | "voting"  // 10秒採点受付中
  | "ippon"   // IPPON達成（結果維持中）
  | "failed"; // 時間切れ未達（結果維持中）

export interface GameState {
  currentStage: StageId;
  status: GameStatus;
  currentTopicIndex: number;
  activePlayerId: string | null;
  roundId: string;
  votingStartedAt: number | null;
  fixedDenominator: number;
  fixedThresholdPercent: number;
  ipponAchievedAt: number | null;
  showQrModal: boolean;
}

export interface GameSettings {
  denominatorMode: "auto" | "manual";
  manualDenominator: number;
  thresholdPercent: number;
  voteUrl: string;
}

export interface Player {
  id: string;
  name: string;
  block: "blockA" | "blockB" | "blockC";
  blockScore: number;
  finalScore: number;
  isFinalist: boolean;
}

export interface Topic {
  id: string;
  type: "text" | "image";
  content: string;
  imageUrl?: string;
}
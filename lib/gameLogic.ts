import { Player, StageId } from "../types/game";

export function isActivePlayer(player: Player): boolean {
  const trimmed = (player.name ?? "").trim();
  return (
    trimmed.length > 0 &&
    trimmed !== "—" &&
    trimmed !== "-" &&
    trimmed !== "なし"
  );
}

export function getRequiredVotes(
  denominator: number,
  thresholdPercent: number
): number {
  const safeDenom = Math.max(1, denominator);
  const safePercent = Math.min(100, Math.max(1, thresholdPercent));
  return Math.max(1, Math.ceil((safeDenom * safePercent) / 100));
}

export function calculateFrameLevel(
  voteCount: number,
  denominator: number,
  thresholdPercent: number
): number {
  if (voteCount <= 0) return 0;
  const requiredVotes = getRequiredVotes(denominator, thresholdPercent);
  if (voteCount >= requiredVotes) return 10;
  return Math.min(9, Math.max(1, Math.floor((voteCount / requiredVotes) * 10)));
}

export function getStagePlayers(
  players: Record<string, Player>,
  stage: StageId
): Player[] {
  const list = Object.values(players).filter(isActivePlayer);
  if (stage === "final") {
    return list.filter((p) => p.isFinalist);
  }
  return list.filter((p) => p.block === stage);
}

export function computeAutoFinalists(players: Record<string, Player>): string[] {
  const all = Object.values(players).filter(isActivePlayer);
  const blocks: ("blockA" | "blockB" | "blockC")[] = [
    "blockA",
    "blockB",
    "blockC",
  ];
  const selectedIds = new Set<string>();

  for (const b of blocks) {
    const blockPlayers = all
      .filter((p) => p.block === b)
      .sort((a, b2) => b2.blockScore - a.blockScore);
    if (blockPlayers.length > 0) {
      selectedIds.add(blockPlayers[0].id);
    }
  }

  const remaining = all
    .filter((p) => !selectedIds.has(p.id))
    .sort((a, b) => b.blockScore - a.blockScore);

  for (const p of remaining.slice(0, 2)) {
    selectedIds.add(p.id);
  }

  return Array.from(selectedIds);
}
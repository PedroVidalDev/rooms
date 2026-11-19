import type { Player } from "../../../../../../colyseus/RoomState";

export const getPlayerDisplayName = (player: Player, fallbackSessionId: string): string => {
  return player.name?.trim() || fallbackSessionId;
};

export const canKickTargetPlayer = (
  localSessionId: string | null | undefined,
  ownerSessionId: string | undefined,
  targetSessionId: string,
): boolean => {
  if (!localSessionId || !ownerSessionId) {
    return false;
  }
  return localSessionId === ownerSessionId && targetSessionId !== localSessionId;
};

import type { Player } from "../../../../../../colyseus/RoomState";

export type KickTargetPlayer = {
  sessionId: string;
  name: string;
};

export type PlayersListProps = {
  players: Record<string, Player>;
  sessionId?: string | null;
  ownerSessionId?: string;
  onKickPlayer?: (targetSessionId: string) => void;
  onClose: () => void;
};

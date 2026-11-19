import type { Player } from "../../../../colyseus/RoomState";

export type RoomHudProps = {
  roomName: string;
  roomId?: string;
  players: Record<string, Player>;
  maxClients: number;
  sessionId?: string | null;
  ownerSessionId?: string;
  onKickPlayer?: (targetSessionId: string) => void;
  onLeaveRoom: () => void;
};

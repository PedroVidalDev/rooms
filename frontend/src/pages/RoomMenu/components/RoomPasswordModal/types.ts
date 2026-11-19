import type { LobbyRoomEntry } from "../../types";

export type RoomPasswordModalProps = {
  room: LobbyRoomEntry | null;
  onClose: () => void;
  onConfirmPassword: (roomId: string, password: string) => void;
};

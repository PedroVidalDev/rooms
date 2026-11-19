import type { LobbyRoomEntry } from "../../types";

export type RoomPrivacyFilter = "all" | "public" | "private";

export type RoomFilters = {
  name: string;
  clientsCount: string;
  maxClientsCount: string;
  privacy: RoomPrivacyFilter;
  onlyWithVacancies: boolean;
};

export type AvailableRoomsProps = {
  rooms: LobbyRoomEntry[];
  onJoinRoom: (roomId: string) => void;
};

export type LobbyRoomEntry = {
  roomId: string;
  clients: number;
  maxClients: number;
  locked?: boolean;
  metadata?: {
    roomName?: string;
    hasPassword?: boolean;
  };
};

export type RoomMenuLocationState = {
  error?: string;
};

export type CreateRoomLocationState = {
  roomName?: string;
  maxClients?: number;
  password?: string;
};

export type ThreeRoomProps = {
  mode?: 'create' | 'join';
  roomId?: string;
  onLeave?: () => void;
};


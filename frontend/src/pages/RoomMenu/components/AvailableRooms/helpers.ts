import type { LobbyRoomEntry } from "../../types";
import { ROOMS_PER_PAGE } from "./consts";
import type { RoomFilters } from "./types";

export const isRoomFull = (room: LobbyRoomEntry): boolean => {
  return room.clients >= room.maxClients || Boolean(room.locked);
};

export const isRoomPrivate = (room: LobbyRoomEntry): boolean => {
  return Boolean(room.metadata?.hasPassword);
};

export const getRoomDisplayName = (room: LobbyRoomEntry): string => {
  return room.metadata?.roomName || room.roomId;
};

export const filterRooms = (
  rooms: LobbyRoomEntry[],
  filters: RoomFilters,
): LobbyRoomEntry[] => {
  const normalizedName = filters.name.trim().toLowerCase();
  const parsedClientsCount =
    filters.clientsCount.trim() !== "" ? Number(filters.clientsCount) : null;
  const parsedMaxClientsCount =
    filters.maxClientsCount.trim() !== "" ? Number(filters.maxClientsCount) : null;

  return rooms.filter((room) => {
    if (normalizedName) {
      const displayName = getRoomDisplayName(room).toLowerCase();
      const matchesName =
        displayName.includes(normalizedName) ||
        room.roomId.toLowerCase().includes(normalizedName);
      if (!matchesName) {
        return false;
      }
    }

    if (parsedClientsCount !== null && !Number.isNaN(parsedClientsCount)) {
      if (room.clients !== parsedClientsCount) {
        return false;
      }
    }

    if (parsedMaxClientsCount !== null && !Number.isNaN(parsedMaxClientsCount)) {
      if (room.maxClients !== parsedMaxClientsCount) {
        return false;
      }
    }

    if (filters.privacy === "public" && isRoomPrivate(room)) {
      return false;
    }

    if (filters.privacy === "private" && !isRoomPrivate(room)) {
      return false;
    }

    if (filters.onlyWithVacancies && isRoomFull(room)) {
      return false;
    }

    return true;
  });
};

export const countActiveFilters = (filters: RoomFilters): number => {
  let count = 0;
  if (filters.name.trim() !== "") count += 1;
  if (filters.clientsCount.trim() !== "") count += 1;
  if (filters.maxClientsCount.trim() !== "") count += 1;
  if (filters.privacy !== "all") count += 1;
  if (filters.onlyWithVacancies) count += 1;
  return count;
};

export const paginateRooms = (
  rooms: LobbyRoomEntry[],
  currentPage: number,
  perPage: number = ROOMS_PER_PAGE,
): {
  paginatedRooms: LobbyRoomEntry[];
  totalPages: number;
  safePage: number;
} => {
  const totalPages = Math.max(1, Math.ceil(rooms.length / perPage));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * perPage;
  const paginatedRooms = rooms.slice(startIndex, startIndex + perPage);

  return {
    paginatedRooms,
    totalPages,
    safePage,
  };
};

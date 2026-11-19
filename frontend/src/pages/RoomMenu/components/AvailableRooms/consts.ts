import type { RoomFilters } from "./types";

export const ROOMS_PER_PAGE = 6;

export const DEFAULT_ROOM_FILTERS: RoomFilters = {
  name: "",
  clientsCount: "",
  maxClientsCount: "",
  privacy: "all",
  onlyWithVacancies: false,
};

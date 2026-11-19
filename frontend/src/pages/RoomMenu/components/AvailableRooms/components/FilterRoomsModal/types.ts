import type { RoomFilters } from "../../types";

export type FilterRoomsModalProps = {
  isOpen: boolean;
  filters: RoomFilters;
  onClose: () => void;
  onApplyFilters: (filters: RoomFilters) => void;
  onClearFilters: () => void;
};

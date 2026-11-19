import { useState } from "react";
import { FilterRoomsModal } from "./components/FilterRoomsModal";
import { RoomCard } from "./components/RoomCard";
import { DEFAULT_ROOM_FILTERS, ROOMS_PER_PAGE } from "./consts";
import { countActiveFilters, filterRooms, paginateRooms } from "./helpers";
import type { AvailableRoomsProps, RoomFilters } from "./types";

export const AvailableRooms = (props: AvailableRoomsProps) => {
  const { rooms, onJoinRoom } = props;

  const [filters, setFilters] = useState<RoomFilters>(DEFAULT_ROOM_FILTERS);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const filteredRooms = filterRooms(rooms, filters);
  const activeFiltersCount = countActiveFilters(filters);
  const { paginatedRooms, totalPages, safePage } = paginateRooms(
    filteredRooms,
    currentPage,
    ROOMS_PER_PAGE,
  );

  const handleApplyFilters = (nextFilters: RoomFilters) => {
    setFilters(nextFilters);
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setFilters(DEFAULT_ROOM_FILTERS);
    setCurrentPage(1);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "#e7edf5",
            opacity: 0.75,
          }}
        >
          Salas Disponíveis
        </span>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: "3px 9px",
              borderRadius: 999,
              background: "rgba(103, 209, 191, 0.14)",
              color: "#67d1bf",
            }}
          >
            {filteredRooms.length}
          </span>

          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 10px",
              borderRadius: 8,
              border:
                activeFiltersCount > 0
                  ? "1px solid #dfbe62"
                  : "1px solid #44505c",
              background:
                activeFiltersCount > 0
                  ? "rgba(223, 190, 98, 0.14)"
                  : "#1d232b",
              color: activeFiltersCount > 0 ? "#dfbe62" : "#e7edf5",
              fontSize: 11,
              fontWeight: 700,
              fontFamily: "system-ui, sans-serif",
              cursor: "pointer",
            }}
          >
            <span>⚙ Filtrar</span>
            {activeFiltersCount > 0 && (
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  padding: "1px 5px",
                  borderRadius: 999,
                  background: "#dfbe62",
                  color: "#12202b",
                }}
              >
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {rooms.length === 0 ? (
        <div
          style={{
            background: "#1d232b",
            border: "1px solid #44505c",
            borderRadius: 10,
            padding: "16px 12px",
            textAlign: "center",
            fontSize: 13,
            color: "rgba(231, 237, 245, 0.58)",
          }}
        >
          Nenhuma sala ativa no momento. Crie uma nova sala abaixo!
        </div>
      ) : filteredRooms.length === 0 ? (
        <div
          style={{
            background: "#1d232b",
            border: "1px solid #44505c",
            borderRadius: 10,
            padding: "16px 12px",
            textAlign: "center",
            fontSize: 13,
            color: "rgba(231, 237, 245, 0.68)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span>Nenhuma sala encontrada com os filtros aplicados.</span>
          <button
            type="button"
            onClick={handleClearFilters}
            style={{
              border: "1px solid rgba(223, 190, 98, 0.45)",
              borderRadius: 8,
              background: "rgba(223, 190, 98, 0.12)",
              color: "#dfbe62",
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              maxHeight: 370,
              overflowY: "auto",
              paddingRight: 2,
            }}
          >
            {paginatedRooms.map((room) => (
              <RoomCard key={room.roomId} room={room} onJoin={onJoinRoom} />
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              paddingTop: 2,
            }}
          >
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(safePage - 1)}
              style={{
                border: "1px solid #44505c",
                borderRadius: 8,
                background: safePage <= 1 ? "#171d24" : "#1d232b",
                color:
                  safePage <= 1 ? "rgba(231, 237, 245, 0.35)" : "#e7edf5",
                padding: "5px 10px",
                fontSize: 12,
                fontWeight: 700,
                cursor: safePage <= 1 ? "not-allowed" : "pointer",
              }}
            >
              ← Anterior
            </button>

            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "rgba(231, 237, 245, 0.72)",
              }}
            >
              Página <strong style={{ color: "#e7edf5" }}>{safePage}</strong> de{" "}
              <strong style={{ color: "#e7edf5" }}>{totalPages}</strong>
            </span>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(safePage + 1)}
              style={{
                border: "1px solid #44505c",
                borderRadius: 8,
                background: safePage >= totalPages ? "#171d24" : "#1d232b",
                color:
                  safePage >= totalPages
                    ? "rgba(231, 237, 245, 0.35)"
                    : "#e7edf5",
                padding: "5px 10px",
                fontSize: 12,
                fontWeight: 700,
                cursor: safePage >= totalPages ? "not-allowed" : "pointer",
              }}
            >
              Próxima →
            </button>
          </div>
        </>
      )}

      <FilterRoomsModal
        isOpen={isFilterModalOpen}
        filters={filters}
        onClose={() => setIsFilterModalOpen(false)}
        onApplyFilters={handleApplyFilters}
        onClearFilters={handleClearFilters}
      />
    </div>
  );
};

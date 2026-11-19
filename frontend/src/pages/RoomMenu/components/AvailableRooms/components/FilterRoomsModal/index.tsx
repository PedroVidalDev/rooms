import { useEffect, useState } from "react";
import { Button } from "../../../../../../components/Button";
import { TextInput } from "../../../../../../components/TextInput";
import { TEXT_INPUT_LABEL_STYLE } from "../../../../../../components/TextInput/consts";
import { DEFAULT_ROOM_FILTERS } from "../../consts";
import type { RoomFilters, RoomPrivacyFilter } from "../../types";
import type { FilterRoomsModalProps } from "./types";

const PRIVACY_OPTIONS: { value: RoomPrivacyFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "public", label: "Públicas" },
  { value: "private", label: "Privadas" },
];

export const FilterRoomsModal = (props: FilterRoomsModalProps) => {
  const { isOpen, filters, onClose, onApplyFilters, onClearFilters } = props;

  const [draftFilters, setDraftFilters] = useState<RoomFilters>(filters);

  useEffect(() => {
    if (isOpen) {
      setDraftFilters(filters);
    }
  }, [isOpen, filters]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleReset = () => {
    setDraftFilters(DEFAULT_ROOM_FILTERS);
    onClearFilters();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApplyFilters(draftFilters);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(6, 11, 17, 0.76)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        boxSizing: "border-box",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 440,
          padding: "28px 26px 26px",
          borderRadius: 20,
          background: "rgba(10, 18, 28, 0.96)",
          border: "1px solid rgba(88, 112, 138, 0.42)",
          boxShadow: "0 22px 54px rgba(0, 0, 0, 0.55)",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "15%",
            right: "15%",
            height: 3,
            borderRadius: "0 0 6px 6px",
            background: "#8ed1c2",
            boxShadow: "0 0 14px #5dc8b0",
          }}
        />

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#dfbe62",
              }}
            >
              Busca Avançada
            </span>
            <h2
              style={{
                margin: 0,
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#e7edf5",
              }}
            >
              Filtrar Salas
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            style={{
              border: "1px solid rgba(88, 112, 138, 0.36)",
              borderRadius: 8,
              background: "#1d232b",
              color: "#e7edf5",
              width: 30,
              height: 30,
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TextInput
            id="filter-room-name"
            label="Nome da Sala"
            type="text"
            autoFocus
            placeholder="Buscar por nome ou ID..."
            value={draftFilters.name}
            onChange={(e) =>
              setDraftFilters((prev) => ({ ...prev, name: e.target.value }))
            }
          />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <TextInput
              id="filter-room-clients"
              label="Jogadores Online"
              type="number"
              min={0}
              max={8}
              placeholder="Qualquer (0 - 8)"
              value={draftFilters.clientsCount}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  clientsCount: e.target.value,
                }))
              }
            />

            <TextInput
              id="filter-room-max-clients"
              label="Limite da Sala (Máx.)"
              type="number"
              min={2}
              max={8}
              placeholder="Qualquer (2 - 8)"
              value={draftFilters.maxClientsCount}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  maxClientsCount: e.target.value,
                }))
              }
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={TEXT_INPUT_LABEL_STYLE}>Tipo de Sala</span>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {PRIVACY_OPTIONS.map((option) => {
                const isSelected = draftFilters.privacy === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        privacy: option.value,
                      }))
                    }
                    style={{
                      borderRadius: 10,
                      padding: "9px 10px",
                      fontSize: 13,
                      fontWeight: 700,
                      fontFamily: "system-ui, sans-serif",
                      cursor: "pointer",
                      border: isSelected
                        ? "1px solid #67d1bf"
                        : "1px solid #44505c",
                      background: isSelected
                        ? "rgba(103, 209, 191, 0.16)"
                        : "#1d232b",
                      color: isSelected ? "#67d1bf" : "#e7edf5",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={TEXT_INPUT_LABEL_STYLE}>Disponibilidade</span>
            <label
              htmlFor="filter-room-vacancies"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                borderRadius: 10,
                padding: "11px 12px",
                border: draftFilters.onlyWithVacancies
                  ? "1px solid #67d1bf"
                  : "1px solid #44505c",
                background: draftFilters.onlyWithVacancies
                  ? "rgba(103, 209, 191, 0.12)"
                  : "#1d232b",
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 600, color: "#e7edf5" }}>
                Mostrar apenas salas com vagas disponíveis
              </span>
              <input
                id="filter-room-vacancies"
                type="checkbox"
                checked={draftFilters.onlyWithVacancies}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    onlyWithVacancies: e.target.checked,
                  }))
                }
                style={{
                  width: 16,
                  height: 16,
                  accentColor: "#67d1bf",
                  cursor: "pointer",
                }}
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              style={{ flex: 1, color: "#e7edf5" }}
            >
              Limpar Filtros
            </Button>
            <Button
              type="submit"
              variant="primary"
              style={{ flex: 1 }}
            >
              Aplicar Filtros
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

import { useEffect, useRef, useState } from "react";
import { KickConfirmModal } from "./components/KickConfirmModal";
import { canKickTargetPlayer, getPlayerDisplayName } from "./helpers";
import type { KickTargetPlayer, PlayersListProps } from "./types";

export const PlayersList = (props: PlayersListProps) => {
  const { players, sessionId, ownerSessionId, onKickPlayer, onClose } = props;

  const [openDropdownSessionId, setOpenDropdownSessionId] = useState<string | null>(null);
  const [kickTarget, setKickTarget] = useState<KickTargetPlayer | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openDropdownSessionId) {
      return;
    }

    const handleClickOutside = (event: MouseEvent) => {
      if (
        listContainerRef.current &&
        !listContainerRef.current.contains(event.target as Node)
      ) {
        setOpenDropdownSessionId(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [openDropdownSessionId]);

  const handleToggleDropdown = (targetSessionId: string) => {
    setOpenDropdownSessionId((prev) =>
      prev === targetSessionId ? null : targetSessionId,
    );
  };

  const handleRequestKick = (targetSessionId: string, displayName: string) => {
    setOpenDropdownSessionId(null);
    setKickTarget({
      sessionId: targetSessionId,
      name: displayName,
    });
  };

  const handleConfirmKick = (targetSessionId: string) => {
    onKickPlayer?.(targetSessionId);
    setKickTarget(null);
  };

  const playerEntries = Object.entries(players);

  return (
    <div
      ref={listContainerRef}
      style={{
        display: "flex",
        width: "100%",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 12,
      }}
    >
      <span
        style={{
          fontSize: 12,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          fontWeight: 700,
        }}
      >
        Lista de jogadores:
      </span>

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          margin: 0,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {playerEntries.map(([playerSessionId, player]) => {
          const displayName = getPlayerDisplayName(player, playerSessionId);
          const isDropdownOpen = openDropdownSessionId === playerSessionId;
          const isSelf = playerSessionId === sessionId;
          const isOwner = Boolean(ownerSessionId && playerSessionId === ownerSessionId);
          const canKick = canKickTargetPlayer(sessionId, ownerSessionId, playerSessionId);

          return (
            <li
              key={playerSessionId}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                width: "100%",
                padding: "6px 8px",
                borderRadius: 8,
                background: "rgba(29, 35, 43, 0.72)",
                border: "1px solid rgba(88, 112, 138, 0.28)",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    opacity: 0.9,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {displayName}
                </span>

                {isOwner && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 700,
                      padding: "1px 5px",
                      borderRadius: 999,
                      background: "rgba(223, 190, 98, 0.16)",
                      color: "#dfbe62",
                      textTransform: "uppercase",
                      flexShrink: 0,
                    }}
                  >
                    Host
                  </span>
                )}

                {isSelf && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 700,
                      padding: "1px 5px",
                      borderRadius: 999,
                      background: "rgba(103, 209, 191, 0.16)",
                      color: "#67d1bf",
                      textTransform: "uppercase",
                      flexShrink: 0,
                    }}
                  >
                    Você
                  </span>
                )}
              </div>

              <div style={{ position: "relative", flexShrink: 0 }}>
                <button
                  type="button"
                  aria-label={`Opções para ${displayName}`}
                  onClick={() => handleToggleDropdown(playerSessionId)}
                  style={{
                    border: "1px solid rgba(88, 112, 138, 0.36)",
                    borderRadius: 6,
                    background: isDropdownOpen ? "#2a3441" : "#1d232b",
                    color: "#e7edf5",
                    width: 24,
                    height: 24,
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                  }}
                >
                  ⋮
                </button>

                {isDropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "calc(100% + 4px)",
                      right: 0,
                      zIndex: 30,
                      minWidth: 140,
                      padding: 4,
                      borderRadius: 8,
                      background: "rgba(10, 18, 28, 0.98)",
                      border: "1px solid rgba(88, 112, 138, 0.45)",
                      boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                    }}
                  >
                    <button
                      type="button"
                      disabled={!canKick}
                      onClick={() => handleRequestKick(playerSessionId, displayName)}
                      style={{
                        border: "none",
                        borderRadius: 6,
                        padding: "7px 10px",
                        textAlign: "left",
                        fontSize: 12,
                        fontWeight: 700,
                        fontFamily: "system-ui, sans-serif",
                        background: "transparent",
                        color: canKick ? "#d96b6b" : "rgba(231, 237, 245, 0.35)",
                        cursor: canKick ? "pointer" : "not-allowed",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Expulsar
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={onClose}
        style={{
          border: "none",
          borderRadius: 10,
          padding: "6px 10px",
          fontWeight: 700,
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
          background: "#67d1bf",
          color: "#12202b",
          margin: "0 auto",
        }}
      >
        Fechar lista
      </button>

      <KickConfirmModal
        targetPlayer={kickTarget}
        onCancel={() => setKickTarget(null)}
        onConfirm={handleConfirmKick}
      />
    </div>
  );
};

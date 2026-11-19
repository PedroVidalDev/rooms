import { useEffect } from "react";
import { Button } from "../../../../../../../../components/Button";
import type { KickConfirmModalProps } from "./types";

export const KickConfirmModal = (props: KickConfirmModalProps) => {
  const { targetPlayer, onCancel, onConfirm } = props;

  useEffect(() => {
    if (!targetPlayer) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [targetPlayer, onCancel]);

  if (!targetPlayer) {
    return null;
  }

  return (
    <div
      onClick={onCancel}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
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
          maxWidth: 400,
          padding: "28px 26px 24px",
          borderRadius: 20,
          background: "rgba(10, 18, 28, 0.96)",
          border: "1px solid rgba(88, 112, 138, 0.42)",
          boxShadow: "0 22px 54px rgba(0, 0, 0, 0.55)",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          position: "relative",
          overflow: "hidden",
          color: "#e7edf5",
          fontFamily: "system-ui, sans-serif",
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
            background: "#d96b6b",
            boxShadow: "0 0 14px rgba(217, 107, 107, 0.75)",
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
                color: "#d96b6b",
              }}
            >
              Moderação da Sala
            </span>
            <h2
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#e7edf5",
              }}
            >
              Expulsar Jogador
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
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
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: 14,
            lineHeight: 1.5,
            color: "rgba(231, 237, 245, 0.78)",
          }}
        >
          Tem certeza que deseja expulsar{" "}
          <strong style={{ color: "#e7edf5" }}>{targetPlayer.name}</strong> da sala?
        </p>

        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            style={{ flex: 1, color: "#e7edf5" }}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => onConfirm(targetPlayer.sessionId)}
            style={{ flex: 1 }}
          >
            Expulsar
          </Button>
        </div>
      </div>
    </div>
  );
};

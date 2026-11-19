import { useEffect, useState } from "react";
import { Button } from "../../../../components/Button";
import { ErrorBanner } from "../../../../components/ErrorBanner";
import { TextInput } from "../../../../components/TextInput";
import type { RoomPasswordModalProps } from "./types";

export const RoomPasswordModal = (props: RoomPasswordModalProps) => {
  const { room, onClose, onConfirmPassword } = props;

  const [password, setPassword] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    setPassword("");
    setModalError(null);
  }, [room?.roomId]);

  useEffect(() => {
    if (!room) {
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
  }, [room, onClose]);

  if (!room) {
    return null;
  }

  const displayName = room.metadata?.roomName || room.roomId;

  const handleClose = () => {
    setPassword("");
    setModalError(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedPassword = password.trim();

    if (!trimmedPassword) {
      setModalError("Informe a senha para entrar na sala.");
      return;
    }

    setModalError(null);
    onConfirmPassword(room.roomId, trimmedPassword);
  };

  return (
    <div
      onClick={handleClose}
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
          maxWidth: 420,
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
            background: "#dfbe62",
            boxShadow: "0 0 14px rgba(223, 190, 98, 0.75)",
          }}
        />

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#dfbe62",
              }}
            >
              🔒 Sala Privada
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
              Digite a Senha
            </h2>
            <span
              style={{
                fontSize: 13,
                color: "rgba(231, 237, 245, 0.65)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              Entrando em: <strong style={{ color: "#e7edf5" }}>{displayName}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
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

        <ErrorBanner message={modalError} onDismiss={() => setModalError(null)} />

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <TextInput
            id="join-room-password"
            label="Senha da Sala"
            type="password"
            autoFocus
            placeholder="Digite a senha de acesso..."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              style={{ flex: 1, color: "#e7edf5" }}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              style={{ flex: 1 }}
            >
              Entrar na Sala
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

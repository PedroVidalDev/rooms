import type { KickTargetPlayer } from "../../types";

export type KickConfirmModalProps = {
  targetPlayer: KickTargetPlayer | null;
  onCancel: () => void;
  onConfirm: (targetSessionId: string) => void;
};

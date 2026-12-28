interface Props {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ title, message, confirmLabel = "Confirm", danger, onConfirm, onCancel }: Props) {
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-card small" onClick={(e) => e.stopPropagation()}>
        <h2 style={{ fontSize: 20 }}>{title}</h2>
        <p>{message}</p>
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button className="ghost" onClick={onCancel}>Cancel</button>
          <button className={`ghost ${danger ? "danger" : ""}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

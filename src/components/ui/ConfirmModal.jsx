import React, { useEffect, useRef } from "react";
import { WarningCircle, Check } from "@phosphor-icons/react";

export function ConfirmModal({
  isOpen = false,
  title = "Confirm Action",
  message = "Are you sure you want to proceed?",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "danger",
  icon: IconComponent = WarningCircle,
  onConfirm,
  onCancel,
}) {
  const modalRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onCancel();
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="confirm-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="confirm-modal-backdrop" onClick={onCancel} />
      <div className="confirm-modal-card" ref={modalRef}>
        <div className="confirm-modal-header">
          <div className={`confirm-modal-icon-badge ${confirmVariant}`}>
            <IconComponent size={24} weight="fill" />
          </div>
          <div className="confirm-modal-text">
            <h3 id="modal-title" className="confirm-modal-title">{title}</h3>
            <p className="confirm-modal-message">{message}</p>
          </div>
        </div>

        <div className="confirm-modal-actions">
          <button
            type="button"
            className="confirm-modal-btn cancel"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`confirm-modal-btn confirm ${confirmVariant}`}
            onClick={onConfirm}
          >
            {confirmVariant === "danger" ? (
              <WarningCircle size={15} weight="bold" />
            ) : (
              <Check size={15} weight="bold" />
            )}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

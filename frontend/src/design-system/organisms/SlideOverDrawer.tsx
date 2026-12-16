import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export const SlideOverDrawer: React.FC<{
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ open, onOpenChange, title, description, children }) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="cs-dialog-overlay" />
      <Dialog.Content className="cs-drawer-content">
        <div className="cs-dialog-hdr">
          <Dialog.Title className="cs-dialog-title">{title}</Dialog.Title>
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="Закрыть панель"
              style={{
                background: "transparent",
                border: "none",
                color: "inherit",
                cursor: "pointer",
                display: "inline-flex",
                padding: 4,
              }}
            >
              <X size={16} />
            </button>
          </Dialog.Close>
        </div>
        <div className="cs-dialog-body">
          <Dialog.Description style={{ margin: 0, fontSize: 12, color: "var(--ink-secondary)" }}>
            {description}
          </Dialog.Description>
          {children}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

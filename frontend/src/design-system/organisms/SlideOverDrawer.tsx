import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Icons } from "../icons";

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
              className="cs-btn cs-btn-ghost cs-btn-sm"
              style={{ width: 28, padding: 0 }}
            >
              <Icons.Close size={16} />
            </button>
          </Dialog.Close>
        </div>
        <div className="cs-dialog-body">
          <Dialog.Description style={{ margin: 0, fontSize: 12.5, color: "var(--ink-secondary)" }}>
            {description}
          </Dialog.Description>
          {children}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

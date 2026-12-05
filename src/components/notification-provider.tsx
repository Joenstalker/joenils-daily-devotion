"use client";

import { Toaster } from "sonner";

export function NotificationProvider() {
  return (
    <Toaster
      closeButton
      duration={4300}
      expand={false}
      position="top-right"
      toastOptions={{
        className: "sanctuary-toast",
        style: { background: "var(--paper-strong)", color: "var(--ink)", borderColor: "var(--line)" },
        classNames: {
          title: "sanctuary-toast-title",
          description: "sanctuary-toast-description",
          actionButton: "sanctuary-toast-action",
          cancelButton: "sanctuary-toast-cancel",
        },
      }}
    />
  );
}

"use client";

import type { ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  Info,
  LoaderCircle,
  X,
} from "lucide-react";
import Swal from "sweetalert2";

type NoticeAction = { label: string; onClick: () => void };
type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

const icons = {
  success: <Check size={17} strokeWidth={2.2} aria-hidden="true" />,
  error: <X size={17} strokeWidth={2.2} aria-hidden="true" />,
  info: <Info size={17} strokeWidth={2} aria-hidden="true" />,
  warning: <AlertTriangle size={17} strokeWidth={2} aria-hidden="true" />,
  loading: <LoaderCircle size={17} strokeWidth={2} aria-hidden="true" />,
} satisfies Record<string, ReactNode>;

export function showSuccess(message: string) {
  toast.success(message, { icon: icons.success });
}

export function showError(message: string, action?: NoticeAction) {
  toast.error(message, {
    icon: icons.error,
    ...(action ? { action: { label: action.label, onClick: action.onClick } } : {}),
    duration: 6500,
  });
}

export function showInfo(message: string) {
  toast(message, { icon: icons.info });
}

export function showWarning(message: string, action?: NoticeAction) {
  toast.warning(message, {
    icon: icons.warning,
    ...(action ? { action: { label: action.label, onClick: action.onClick } } : {}),
    duration: 6000,
  });
}

export function showLoading(message: string, id: string) {
  toast.loading(message, { id, icon: icons.loading, duration: Infinity });
}

export function dismissNotification(id: string) {
  toast.dismiss(id);
}

export async function showConfirm({
  title,
  message,
  confirmLabel = "Continue",
  cancelLabel = "Cancel",
  danger = false,
}: ConfirmOptions) {
  const result = await Swal.fire({
    title,
    text: message,
    icon: danger ? "warning" : "question",
    showCancelButton: true,
    confirmButtonText: confirmLabel,
    cancelButtonText: cancelLabel,
    reverseButtons: true,
    buttonsStyling: false,
    customClass: {
      container: "sanctuary-dialog-backdrop",
      popup: "sanctuary-dialog",
      title: "sanctuary-dialog-title",
      htmlContainer: "sanctuary-dialog-copy",
      icon: danger ? "sanctuary-dialog-icon sanctuary-dialog-icon-danger" : "sanctuary-dialog-icon",
      actions: "sanctuary-dialog-actions",
      confirmButton: danger ? "sanctuary-dialog-confirm sanctuary-dialog-confirm-danger" : "sanctuary-dialog-confirm",
      cancelButton: "sanctuary-dialog-cancel",
    },
    focusCancel: true,
    returnFocus: true,
    allowEscapeKey: true,
    allowOutsideClick: false,
  });
  return result.isConfirmed;
}

export async function showPrompt({
  title,
  message,
  value = "",
  placeholder = "",
  confirmLabel = "Save",
}: {
  title: string;
  message?: string;
  value?: string;
  placeholder?: string;
  confirmLabel?: string;
}) {
  const result = await Swal.fire<string>({
    title,
    text: message,
    input: "text",
    inputValue: value,
    inputPlaceholder: placeholder,
    inputAttributes: { "aria-label": title },
    showCancelButton: true,
    confirmButtonText: confirmLabel,
    cancelButtonText: "Cancel",
    reverseButtons: true,
    buttonsStyling: false,
    customClass: {
      container: "sanctuary-dialog-backdrop",
      popup: "sanctuary-dialog",
      title: "sanctuary-dialog-title",
      htmlContainer: "sanctuary-dialog-copy",
      input: "sanctuary-dialog-input",
      actions: "sanctuary-dialog-actions",
      confirmButton: "sanctuary-dialog-confirm",
      cancelButton: "sanctuary-dialog-cancel",
    },
    focusConfirm: false,
    returnFocus: true,
    allowEscapeKey: true,
    allowOutsideClick: false,
  });
  return result.isConfirmed ? result.value ?? "" : null;
}

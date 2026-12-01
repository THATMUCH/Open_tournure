"use client";
import { useEffect } from "react";
import { useToastStore } from "@/lib/stores/toast-store";
import "./toast.css";
import { Check } from "../../atoms/icons";

/** Envoie un message à l'utilisateur ; le <Toaster /> du layout racine l'affiche. */
export function useToast() {
  return { toast: useToastStore((s) => s.notify) };
}

export function Toaster() {
  const message = useToastStore((s) => s.message);
  const seq = useToastStore((s) => s.seq);
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(dismiss, 2800);
    return () => clearTimeout(t);
  }, [message, seq, dismiss]);
  return message ? <div className="toast" role="status"><Check />{message}</div> : null;
}

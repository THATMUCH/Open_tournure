"use client";

import { useEffect } from "react";
import { useToast } from "@/components/molecules/toast";

const MESSAGES: Record<string, string> = {
  ok: "Merci ! Votre paiement est enregistré, votre forfait est activé.",
  modifie: "Votre forfait a été modifié. La différence est facturée au prorata.",
  annule: "Paiement annulé : rien n’a été débité.",
};

/** Affiche le résultat du paiement une seule fois, puis retire le paramètre de l'adresse (il ne revient pas après actualisation). */
export function PaymentNotice({ paiement }: { paiement?: string }) {
  const { toast } = useToast();
  useEffect(() => {
    if (!paiement || !MESSAGES[paiement]) return;
    toast(MESSAGES[paiement]);
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [paiement, toast]);
  return null;
}

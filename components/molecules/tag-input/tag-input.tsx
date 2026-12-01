"use client";
import { useState } from "react";
import { Close } from "../../atoms/icons";

export function TagInput({ id, value, onChange, placeholder, avoid }: {
  id: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string; avoid?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const parts = draft.split(",").map((s) => s.trim()).filter(Boolean).filter((s) => !value.includes(s));
    if (parts.length) onChange([...value, ...parts]);
    setDraft("");
  };
  return (
    <div className="stack gap-xs">
      {value.length > 0 && (
        <div className="row wrap gap-xxs">
          {value.map((t) => (
            <span key={t} className={`tag${avoid ? " avoid" : ""}`}>
              {t}
              <button type="button" aria-label={`Retirer ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}><Close size={13} /></button>
            </span>
          ))}
        </div>
      )}
      <input
        id={id} className="input" value={draft} placeholder={placeholder ?? "Ajouter, puis Entrée"}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        onBlur={add}
      />
    </div>
  );
}

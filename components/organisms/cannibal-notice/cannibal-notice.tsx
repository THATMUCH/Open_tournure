"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CloseTopic, Overlap, QueryHit } from "@/lib/similarity";

export function CannibalNotice({ profileId, keyword, markdown }: { profileId: string; keyword: string; markdown?: string }) {
  const t = useTranslations("cannibal");
  const [close, setClose] = useState<CloseTopic[]>([]);
  const [copied, setCopied] = useState<Overlap[]>([]);
  const [queries, setQueries] = useState<QueryHit[]>([]);

  useEffect(() => {
    if (keyword.trim().length < 3) return;
    const handle = setTimeout(() => {
      void fetch("/api/cannibalisation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, keyword, markdown }),
      }).then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { close: CloseTopic[]; copied: Overlap[]; queries: QueryHit[] };
        setClose(data.close ?? []);
        setCopied(data.copied ?? []);
        setQueries(data.queries ?? []);
      }).catch(() => undefined);
    }, 400);
    return () => clearTimeout(handle);
  }, [profileId, keyword, markdown]);

  if (!close.length && !copied.length && !queries.length) return null;
  return (
    <section className="card card-pad stack gap-s" aria-live="polite">
      <h2 className="fs-m">{t("title")}</h2>
      {close.map((item) => (
        <p key={item.href} className="alert alert-warn">
          {t("close", { title: item.title })} <Link href={item.href}>{t("open")}</Link>
          <span className="hint"> {t("refresh")}</span>
        </p>
      ))}
      {queries.map((item) => (
        <p key={item.query} className="hint">{t("query", { query: item.query, count: item.urls.length })}</p>
      ))}
      {copied.map((item) => (
        <p key={item.excerpt} className="alert alert-warn">{t("overlap")} {item.excerpt}</p>
      ))}
    </section>
  );
}

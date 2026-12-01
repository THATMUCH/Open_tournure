import Link from "next/link";
import { creditsLeftOf, getActiveProfile, getSession } from "@/lib/session";
import { Generator, type BlockedReason } from "./generator";

export const metadata = { title: "Nouvel article" };

export default async function NewArticle({ searchParams }: { searchParams: Promise<{ mot?: string }> }) {
  const { mot } = await searchParams;
  if (!(await getActiveProfile())) {
    return (
      <div className="card empty">
        <h1 className="fs-xl">Il faut d’abord un site.</h1>
        <p className="muted">C’est lui qui donne à l’article le ton de votre marque.</p>
        <Link className="btn btn-primary" href="/sites/nouveau">Ajouter un site</Link>
      </div>
    );
  }
  const { account } = await getSession();
  const left = creditsLeftOf(account);
  const blockedReason: BlockedReason | null = left !== null && left <= 0 ? "quota" : null;
  return <Generator initialKeyword={mot} blockedReason={blockedReason} />;
}

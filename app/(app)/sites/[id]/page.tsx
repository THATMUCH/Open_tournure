import { notFound } from "next/navigation";
import { getProfiles } from "@/lib/session";
import { ProfileEditor } from "./profile-editor";

export const metadata = { title: "Paramètres du site" };

export default async function ProfilPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> }) {
  const { id } = await params;
  const { onglet } = await searchParams;
  const data = (await getProfiles()).find((p) => p.id === id);
  if (!data) notFound();
  return <ProfileEditor initial={data} initialTab={onglet} />;
}

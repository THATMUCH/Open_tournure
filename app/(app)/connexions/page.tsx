import { createClient } from "@/lib/supabase/server";
import { getActiveProfile } from "@/lib/session";
import { PublisherForm } from "@/components/organisms/publisher-form/publisher-form";
import { Connections, type Conn, type GscConn } from "./connections";

export const metadata = { title: "Connexions" };

export default async function ConnexionsPage({ searchParams }: { searchParams: Promise<{ gsc?: string }> }) {
  const { gsc } = await searchParams;
  const site = await getActiveProfile();
  if (!site) return <Connections connections={[]} gscConnections={[]} notice={gsc} />;
  const supabase = await createClient();
  const [{ data: conns }, { data: gscConns }] = await Promise.all([
    supabase.from("cms_connections").select("id,profile_id,kind,site_url,username,publish_mode,config").eq("profile_id", site.id).returns<Conn[]>(),
    supabase.from("gsc_connections").select("id,profile_id,property,google_email").eq("profile_id", site.id).returns<GscConn[]>(),
  ]);
  return (
    <>
      <Connections connections={conns ?? []} gscConnections={gscConns ?? []} notice={gsc} />
      <PublisherForm profileId={site.id} />
    </>
  );
}

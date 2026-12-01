import { getProfiles } from "@/lib/session";
import { maxProfiles } from "@/lib/limits";
import { Onboarding } from "./onboarding";

export const metadata = { title: "Nouveau site" };

export default async function Page() {
  const profiles = await getProfiles();
  const max = maxProfiles();
  // Le verrou est géré par l'assistant : le rafraîchissement qui suit l’ajout du dernier site ne doit pas masquer son écran final
  return <Onboarding locked={max !== null && profiles.length >= max} maxSites={max} />;
}

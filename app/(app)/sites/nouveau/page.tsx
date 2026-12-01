import { getProfiles } from "@/lib/session";
import { MAX_PROFILES } from "@/lib/limits";
import { Onboarding } from "./onboarding";

export const metadata = { title: "Nouveau site" };

export default async function Page() {
  const profiles = await getProfiles();
  // Le verrou est géré par l'assistant : le rafraîchissement qui suit l’ajout du dernier site ne doit pas masquer son écran final
  return <Onboarding locked={profiles.length >= MAX_PROFILES} />;
}

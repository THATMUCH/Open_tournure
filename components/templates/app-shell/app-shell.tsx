import { quotaLimits } from "@/lib/credits";
import { getActiveProfile, getCmsKinds, getProfiles, getSession } from "@/lib/session";
import { toSummary } from "@/lib/profile-summary";
import { Sidebar } from "../../organisms/sidebar";
import { SessionProvider } from "@/lib/stores/session-store";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const [{ user, account }, profiles, cms, active] = await Promise.all([getSession(), getProfiles(), getCmsKinds(), getActiveProfile()]);

  return (
    <SessionProvider user={user} account={account} limits={quotaLimits()} profiles={profiles.map(toSummary)} cms={cms} activeProfileId={active?.id ?? null}>
    <div className="app">
      <Sidebar />
      <main className="main">
        <div className="container">{children}</div>
      </main>
    </div>
    </SessionProvider>
  );
}

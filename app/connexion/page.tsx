import { LoginForm } from "./login-form";

export const metadata = { title: "Connexion" };

/** Rendue à chaque requête : une page de connexion ne doit pas être servie depuis un cache partagé. */
export const dynamic = "force-dynamic";

export default function Connexion() {
  return <LoginForm />;
}

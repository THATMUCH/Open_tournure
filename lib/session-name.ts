/**
 * Prénom ou nom d'affichage de l'utilisateur connecté. Le compte lu est celui de l'espace de travail : pour un membre,
 * c'est celui du propriétaire, dont le nom ne doit jamais s'afficher à sa place. `display_name` est aussi, par défaut,
 * le début de l'e-mail : ce n'est pas un prénom.
 */
export function ownDisplayName(account: { user_id: string; display_name: string | null } | null, user: { id: string; email: string } | null) {
  if (!account || !user || account.user_id !== user.id) return null;
  const name = account.display_name?.trim();
  if (!name || name === user.email.split("@")[0]) return null;
  return name;
}

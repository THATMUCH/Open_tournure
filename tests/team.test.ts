import { describe, expect, it } from "vitest";
import { teamErrorMessage } from "../lib/team";
import { ownDisplayName } from "../lib/session-name";

describe("teamErrorMessage", () => {
  it("traduit les codes de la base en messages lisibles", () => {
    expect(teamErrorMessage("INVITATION_EXPIREE")).toMatch(/expiré/);
    expect(teamErrorMessage("INVITATION_UTILISEE")).toMatch(/déjà été utilisée/);
    expect(teamErrorMessage("COMPTE_AVEC_PROFILS")).toMatch(/autre adresse e-mail/);
    expect(teamErrorMessage("EQUIPE_COMPLETE")).toMatch(/5 membres/);
  });

  it("ne renvoie jamais le texte brut d'une erreur inconnue", () => {
    expect(teamErrorMessage("relation \"x\" does not exist")).toMatch(/réessayez/);
  });
});

describe("ownDisplayName", () => {
  const user = { id: "u1", email: "marie.dupont@exemple.fr" };

  it("renvoie le prénom saisi par l'utilisateur", () => {
    expect(ownDisplayName({ user_id: "u1", display_name: "Marie" }, user)).toBe("Marie");
  });

  it("ignore le nom par défaut, qui est le début de l'adresse e-mail", () => {
    expect(ownDisplayName({ user_id: "u1", display_name: "marie.dupont" }, user)).toBeNull();
    expect(ownDisplayName({ user_id: "u1", display_name: null }, user)).toBeNull();
  });

  it("ne renvoie jamais le nom du propriétaire à un membre", () => {
    expect(ownDisplayName({ user_id: "proprietaire", display_name: "Thomas" }, user)).toBeNull();
  });
});

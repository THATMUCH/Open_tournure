# Authentication emails

Paste these into Supabase: **Authentication > Emails > Templates**. Supabase fills `{{ .ConfirmationURL }}` and `{{ .Email }}`.

Send as "Tournure" from your own domain, with SPF and DKIM in place. Supabase templates are not selected from the in-app locale, so keep one language per project or maintain both and pick the one your audience uses.

## Magic link

Subject (French): `Votre lien de connexion à Tournure`

Subject (English): `Your Tournure sign-in link`

```html
<h2>Your sign-in link</h2>
<p>Hello,</p>
<p>Use the button below to sign in to Tournure. The link works once and expires after one hour.</p>
<p><a href="{{ .ConfirmationURL }}">Sign in</a></p>
<p>If you did not ask for this link, you can ignore this message.</p>
```

French body: same structure, with "Votre lien de connexion", "Cliquez sur le bouton ci-dessous pour vous connecter à Tournure. Le lien ne fonctionne qu'une fois et expire au bout d'une heure.", and "Me connecter".

## Confirm signup

Subject (English): `Welcome to Tournure: confirm your email`

Subject (French): `Bienvenue sur Tournure : confirmez votre adresse`

Ask the reader to confirm the address before the account can write articles. Button label: "Confirm my email" / "Confirmer mon adresse".

## Invite user

Subject (English): `You are invited to Tournure`

Subject (French): `Vous êtes invité sur Tournure`

Explain that a team invited them to write articles, and that accepting creates their access. Button: "Accept the invitation" / "Accepter l'invitation".

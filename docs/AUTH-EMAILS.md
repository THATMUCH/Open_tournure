# Auth emails

Paste these into Supabase, **Authentication > Emails > Templates**. Supabase fills `{{ .ConfirmationURL }}` and `{{ .Email }}`.

Send as "Tournure" from the product domain, with your own SMTP (SPF and DKIM in place).

The application interface is bilingual. Supabase sends one template per event, so pick the language your instance uses, or maintain both and switch the template when you need to. Team invitations sent by the app follow the sender's interface language (`lib/team-mail.ts`).

## Magic link

Subject (French): `Votre lien de connexion à Tournure`

Subject (English): `Your Tournure sign-in link`

```html
<h2>Your sign-in link</h2>
<p>Hello,</p>
<p>Use the button below to sign in to Tournure. The link works once and expires after one hour.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 22px;background:#3b2086;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">Sign in</a></p>
<p style="color:#666;font-size:13px">If you did not ask for this link, you can ignore this message.</p>
```

French body:

```html
<h2>Votre lien de connexion</h2>
<p>Bonjour,</p>
<p>Cliquez sur le bouton ci-dessous pour vous connecter à Tournure. Le lien ne fonctionne qu'une fois et expire au bout d'une heure.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 22px;background:#3b2086;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">Me connecter</a></p>
<p style="color:#666;font-size:13px">Si vous n'avez pas demandé ce lien, vous pouvez ignorer ce message.</p>
```

## Confirm signup

Subject (English): `Welcome to Tournure: confirm your address`

Subject (French): `Bienvenue sur Tournure : confirmez votre adresse`

```html
<h2>Welcome to Tournure</h2>
<p>Hello,</p>
<p>Confirm your email address to create your account and start writing.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 22px;background:#3b2086;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">Confirm my address</a></p>
```

## Invite user

Subject (English): `You are invited to Tournure`

```html
<h2>You are invited to Tournure</h2>
<p>Hello,</p>
<p>A team invites you to write with Tournure. Accept the invitation to create your access.</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:12px 22px;background:#3b2086;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600">Accept the invitation</a></p>
```

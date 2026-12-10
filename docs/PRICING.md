# Estimated model prices

Amounts are **estimates** in US dollars per million tokens (input / output). They are not invoices from the provider. Update this table when a provider changes its list price, or override one model without a deploy:

```bash
AI_PRICE_OVERRIDES={"gpt-4.1":{"in":2,"out":8}}
```

| Model | Input | Output |
| --- | ---: | ---: |
| claude-opus-5-5 | 15 | 75 |
| claude-sonnet-5-5 | 3 | 15 |
| gpt-4.1 | 2 | 8 |
| gpt-4.1-mini | 0.40 | 1.60 |
| gemini-2.5-pro | 1.25 | 10 |
| gemini-2.5-flash | 0.15 | 0.60 |
| mistral-large-latest | 2 | 6 |
| mistral-small-latest | 0.10 | 0.30 |
| demo-local | 0 | 0 |
| any other model | 1 | 3 |

Token counts are `ceil(characters / 4)` because providers do not all return usage on the same field. One generated image is estimated at **$0.04** (`GOOGLE_IMAGE_MODEL`).

`MONTHLY_SPEND_LIMIT_USD` is an account-wide cap for the calendar month (UTC). Each site can set its own cap on the account page (`brand_profiles.spend_limit_usd`). A call is refused **before** it is sent when the estimate would cross either cap. Unset means unlimited. `AI_DEMO_MODE=1` records `$0` and never blocks.

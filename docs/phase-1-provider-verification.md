# Phase 1 provider verification (OQ-5)

Checked on 2026-12-07. This is a technical documentation check, not approval of an xAI account or its terms.

- xAI documents `https://api.x.ai/v1` as the API base URL, and its API references include chat completions and Responses endpoints. Source: [xAI API overview](https://x.ai/api), [xAI REST API reference](https://api.x.ai/docs/).
- The current pricing documentation lists several available models, including Grok 4.7, 4.6, 4.5, and 4.20 variants; model details document structured outputs for supported models. The correct model, endpoint shape, limits, and cost must be selected for the account and intended workload. Sources: [xAI pricing/model list](https://docs.x.ai/developers/pricing), [Grok 4.7 model docs](https://docs.x.ai/developers/models/grok-4.7).
- xAI advertises Zero Data Retention as an Enterprise control that team administrators can enable; business-plan materials also describe no-training options. The public material does not establish this project's account tier, whether ZDR is enabled, or the applicable account-specific retention/data-use terms. Sources: [xAI API overview](https://x.ai/api), [xAI plan comparison](https://x.ai/pricing).

**Gate status: OPEN.** The implementation intentionally leaves `GROK_MODEL` and `GROK_BASE_URL` unset. A project owner must confirm the chosen model, structured-output behavior/limits, account-level data retention and no-training terms, and acceptable cost before those values or credentials are populated. The provider adapter does not make a network request while configuration is empty.

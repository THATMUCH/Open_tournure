# AI-search readiness (GEO)

The GEO score is a **structure proxy**. It checks whether a draft is easy for an answer engine to quote: a direct opening, a definition, a question heading, a list or table, a sourced figure, an FAQ, and an author signal.

It does **not** predict a ranking, a citation in an AI Overview, or traffic. The checks are deterministic and the same in French and English. An optional prompt switch, *optimise for AI answers*, only adds those instructions to the draft. It does not call a separate model.

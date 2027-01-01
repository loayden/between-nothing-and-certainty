# Platform expansion

## Content audit

- The project already contains the complete 463-page manuscript, organized into eight stages and 70 named chapters.
- It already has a 254-item sourced question bank, question categories/topics, a question discovery and reading-progress experience, learning paths, knowledge cards, a knowledge map, a daily discovery, and a local source-aware assistant.
- The miracle catalog currently maps the manuscript’s dedicated discussion chapters (40–66) to 29 routes, including three separate routes for the signs grouped in chapter 59. This is a chapter-coverage pass, **not yet a scholarly, line-by-line audit of every claim in the complete manuscript**.
- Browser review found visibly garbled extracted text in at least one source chapter. The source viewer does expose the manuscript text, but extracted passages must be checked against the supplied edition before being treated as verified quotations or polished explanations. No such repair or full audit is claimed here.
- Rather than create a second generic Q&A product or infer unsupported scientific claims, the expansion should make these foundations easier to discover and connect.

## Implementation

1. **Chapter-backed Quran topic library — implemented; editorial audit pending.** Added a filterable, searchable `معجزات القرآن` library. Its 29 entries map to named chapter discussions 40–66; the chapter’s “three other signs” is split into moon, dawn, and water routes. Each detail page loads manuscript text, surfaces extracted Quranic passages and source text, and links back to the reader. The legislative chapter is labeled as a reading of legislation, not presented as an empirical scientific miracle. The extracted text still needs source-edition verification.
2. **Doubts and questions — strengthened.** Promoted the existing 254 sourced answers as `الرد على الشبهات`. Each answer can now resolve at a shareable `/questions/:id` path while preserving the current question library and its existing query-string links.
3. **Unified discovery — in progress.** Added the miracle library to desktop/mobile navigation. Existing learning paths, knowledge map, daily discovery, and assistant remain the supporting discovery layer; future work should connect them to verified topic-level entries rather than duplicate their content.
4. **Warm publication identity — in progress.** Shifted the global design tokens and primary shell, navigation, discovery, question, search, assistant, and new miracle surfaces to parchment/ivory/antique-gold. The reader’s explicit night theme remains available. A full component-by-component visual review is still needed before calling this complete.
5. **Quality — in progress.** Added route, catalog-count, search/filter, source-content, and reader-link regressions. The suite and production build pass. Remaining work: verify extracted text against the supplied edition, complete the manuscript-wide content audit, visually audit remaining warm-theme surfaces, and review desktop/mobile screenshots.

## Editorial guardrails

- A catalog entry is included only when there is a corresponding named manuscript discussion.
- Detail pages display the book’s own source text and Quranic excerpts; they do not silently add external scientific claims.
- Where a chapter presents a topic for evaluation (including numerical claims), the page describes it as the book’s discussion rather than asserting consensus or proof beyond the source.
- Extracted manuscript text can be corrupted; verify against the supplied edition before presenting a passage as an exact quotation or validated claim.

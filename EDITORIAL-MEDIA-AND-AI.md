# Editorial media, audio, and AI notes

## Chapter visual system

`src/content/chapter-media.ts` assigns an editorial visual treatment to each of the 70 printed chapters. The chapter title and subject come from `src/content/book.ts`; they are not paraphrased into a generated summary. Chapter opening visuals are supplementary. Their captions identify them as added material, and original SVG plates are explicitly labeled as visual metaphors rather than data or scientific evidence.

The SVG illustrations are authored in `src/components/ChapterVisual.tsx`. They use no generated or externally sourced imagery. Their movement is a one-time reveal when the chapter opening enters view and is disabled by the reduced-motion preference.

## Source register

| File | Book location | Source and credit | Rights and editorial use |
| --- | --- | --- | --- |
| `public/assets/visuals/nasa-universe-expansion.webp` | Chapter 40, “كونٌ يتّسع، وأغلبه خفيّ” | [NASA Scientific Visualization Studio](https://science.nasa.gov/svs/universe-expansion-funnel/), produced by Scott Wiessinger | NASA SVS material is generally public domain unless an item says otherwise. Credit NASA; do not imply NASA endorses this book. This is an expansion-history visualization, not a photograph or an independent argument for a religious conclusion. |
| `public/assets/visuals/niaid-human-blastocyst.webp` | Chapter 52, “قبل أن ترى النور” | [NIAID BioArt 209](https://bioart.niaid.nih.gov/bioart/209), NIAID Visual & Medical Arts, Ryan Kissinger, courtesy NIAID | The BioArt record marks it public domain. Caption it as a scientific representation, not as an image from the manuscript or as a micrograph of a particular embryo. |

NASA use guidance: [NASA Images and Media](https://www.nasa.gov/nasa-brand-center/images-and-media/) and [NASA SVS FAQ](https://science.nasa.gov/svs/svs-faq/). The NASA visual is stored locally and optimized; the video action opens the NASA SVS page in a new tab. It does not autoplay and is not embedded.

## Arabic listening

The current player uses the browser Web Speech API. It only accepts local voices (`localService`) whose reported language begins with `ar`, preferring `ar-EG` when the device exposes one. The available voices are installed by the reader’s operating system or browser, so pronunciation and quality vary. The interface states this and never falls back to an English voice. Text is passed to the local speech engine; this implementation makes no network request.

Quranic `verse` blocks and bibliography `sources` blocks are excluded from generic speech synthesis. The exact printed verse remains visible in the reader. No verified recitation recording is bundled, so the player does not claim to provide Quran recitation. Playback, pause/resume, paragraph navigation, speed selection, chapter-page following, and current-paragraph highlighting are implemented.

For a future professional voice service, keep credentials server-side and benchmark actual Arabic audio before selecting a default. Provider voice catalogs change; current references include [Azure Speech language support](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts) and [Google Cloud Text-to-Speech voices](https://cloud.google.com/text-to-speech/docs/list-voices-and-types). Do not send the full manuscript to a provider as part of ordinary playback.

## Grounded AI companion

No project AI provider configuration or backend credentials are present. There is no simulated chatbot. A safe implementation needs a server route and a provider decision before it can answer questions. Recommended boundary:

1. Keep the private manuscript source and any provider credentials on the server. Do not expose a model key in the browser.
2. Split the extracted manuscript into searchable passages with chapter, printed page, and exact source text. Retrieve passages before generating an answer.
3. Return separate fields for `author_claim`, `manuscript_source`, and `additional_explanation`. Every author claim must cite a retrieved chapter and printed page; validate citations against retrieval results.
4. Quote Quranic text only from an exact manuscript passage and preserve its reference. If retrieval is missing or ambiguous, say the manuscript does not establish the answer.
5. Label any external explanation and its source separately. Never manufacture a source, verse, or author quotation.
6. Apply request limits, input size limits, server-side secret storage, and a deletion policy before any third-party processing. Tell readers when their question leaves their device.

The existing local search can remain the fallback. The AI control should be added only when this server boundary and real provider configuration are available.


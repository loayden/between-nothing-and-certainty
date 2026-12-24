# Arabic typography review

## Decision

Use **Amiri** as the book face for manuscript paragraphs, chapter titles, reflections, and Quranic quotations. Keep **IBM Plex Sans Arabic** for controls and labels. Keep Noto Naskh Arabic as the final serif fallback.

Amiri gave the manuscript the most convincing classical book voice in direct browser previews while keeping its body text legible at 390 px. Its Naskh forms, diacritics, and verse marks also held together well in the Quranic sample. The existing 22 px reading size and generous 2.08 line-height remain in place; Amiri's proportions did not require making the mobile text smaller.

## Candidate comparison

| Face | Actual page preview | Reading impression | Decision |
| --- | --- | --- | --- |
| Noto Naskh Arabic | [Desktop chapter](output/typeface-comparison/desktop-noto-naskh-arabic-chapter-opening.png) · [Mobile chapter](output/typeface-comparison/mobile-noto-naskh-arabic-chapter-opening.png) · [Mobile verse](output/typeface-comparison/mobile-noto-naskh-arabic-quran-passage.png) | Clear and compact, but more neutral than the literary direction requested. | Retained as fallback. |
| Amiri | [Final desktop chapter](output/typeface-comparison/final-amiri-desktop.png) · [Final mobile chapter](output/typeface-comparison/final-amiri-mobile.png) · [Mobile long verse](output/typeface-comparison/mobile-amiri-long-quran.png) | Best balance of classical character, connected forms, and readable mobile texture. | Selected. |
| Scheherazade New | [Desktop chapter](output/typeface-comparison/desktop-scheherazade-new-chapter-opening.png) · [Mobile chapter](output/typeface-comparison/mobile-scheherazade-new-chapter-opening.png) · [Mobile verse](output/typeface-comparison/mobile-scheherazade-new-quran-passage.png) | Legible, but taller and more spacious on these pages. SIL describes its connecting forms as simplified, with fewer optional ligatures and contextual alternates. | Not shipped. |

The samples use the actual chapter one title, paragraphs, and reflection passages, plus Quranic excerpts from chapters 23 and 52. Screenshots were captured at 1440 px desktop and 390 px mobile widths. Chapter 52 page 294's extracted verse contains irregular inter-letter spaces inherited from PDF text extraction; the reader preserves that source text and now keeps its multi-line verse block together. The typeface cannot repair source extraction.

Noto Naskh Arabic UI was considered for controls rather than the manuscript. Noto documents it as a family for app and website interfaces; the current IBM Plex Sans Arabic controls already provide the needed compact contrast. It is not bundled.

## Implementation

- Amiri is self-hosted from `@fontsource/amiri`, regular and bold, with Arabic and Latin subsets. The font is licensed under SIL OFL 1.1; the package contains its license.
- `--book` now resolves to Amiri, then Noto Naskh Arabic, then a serif system fallback. `--ui` stays IBM Plex Sans Arabic.
- Removed negative letter-spacing from Arabic display titles to preserve natural word spacing and connected letterforms. Increased the largest title line-height slightly to avoid crowding marks.
- Existing adjustable reader sizing, paragraph rhythm, RTL layout, and distinct Quran treatment remain active.

References: [Amiri project and Arabic/Quranic coverage](https://aliftype.com/amiri/english.html) · [Scheherazade New design](https://software.sil.org/scheherazade/design/) · [Noto Naskh Arabic UI specimen](https://notofonts.github.io/noto-docs/specimen/NotoNaskhArabicUI/)


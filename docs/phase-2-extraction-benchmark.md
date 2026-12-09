# OQ-6 extraction benchmark

**Run date:** 2026-12-07  
**Status:** The preliminary benchmark candidates are now implemented for local PDF/PPTX extraction. Representative Staging validation remains open before production approval.

## Method and samples

Used synthetic, non-domain fixtures generated locally: a 1-page and a 200-page PDF, a 10-slide and a 200-slide PPTX, and one truncated/corrupt file for each format. The PDF pages contain repeated neutral text with known page markers; PPTX slides contain one neutral text marker each. File sizes were 2.1 KB, 353 KB, 4.0 KB, and 64.2 KB respectively. The 200-page/slide fixture matches the current MAX_DOCUMENT_PAGES baseline. No customer documents were used.

Each candidate ran in a fresh Node 22.19 process. Timings include module startup and parsing, and memory deltas are process RSS/heap before versus after extraction. These local synthetic results do not replace the planned Staging test with representative, permissioned documents.

A follow-up PPTX ordering probe reversed the ten `p:sldId` entries while leaving slide part names and relationships intact. A relationship-based OOXML probe returned slide 10 first and slide 1 last. `node-pptx-parser` returned slide 1 first and slide 10 last, so it does not preserve the presentation order for this reordered fixture.

Candidates:
- PDF.js direct: pdfjs-dist 6.5.438.
- PDF wrapper: pdf-parse 2.4.5, which resolved pdfjs-dist 5.4.296.
- PPTX library: node-pptx-parser 1.0.1.
- PPTX OOXML prototype: fflate 0.8.2 plus fast-xml-parser 5.12.1; this prototype discovers slide XML parts and parses each one. It is not yet validated against presentation relationship ordering.

## Results

| Format / candidate | Small sample | 200-page/slide sample | Corrupt sample | Notes |
|---|---:|---:|---|---|
| PDF.js direct | 1 page; 268 ms; +32.6 MB RSS; +15.1 MB heap | 200 pages; 426 ms; +49.4 MB RSS; +19.7 MB heap; 207,672 extracted chars | Rejected as invalid PDF structure | Page-by-page extraction is directly exposed; no wrapper dependency. |
| pdf-parse | 1 page; 327 ms; +43.3 MB RSS; +15.8 MB heap | 200 pages; 446 ms; +60.1 MB RSS; +17.6 MB heap; 214,564 extracted chars | Rejected as invalid PDF structure | Page count matched; text length differs from direct PDF.js because text joining/spacing differs. |
| node-pptx-parser | 10 slides; 168 ms; +14.9 MB RSS; +5.2 MB heap | 200 slides; 304 ms; +27.3 MB RSS; +12.8 MB heap; 7,292 extracted chars | Rejected with invalid archive error | Returned all expected slide markers in the generated ordered fixture. Package last published two years ago; it brings unzipper and xml2js. |
| OOXML prototype | 10 slides; 25 ms; +6.7 MB RSS; +1.3 MB heap | 200 slides; 45 ms; +11.5 MB RSS; +2.0 MB heap; 7,292 extracted chars | Rejected as invalid ZIP | Fastest/smallest on this synthetic fixture, but slide relationship order, malformed OOXML behavior, resource bounds, and real Office variants remain unverified. |

## Preliminary assessment

- **PDF:** The app now uses direct PDF.js `6.5.438`. It preserves page references, caps extraction at `MAX_DOCUMENT_PAGES`, records empty/unreadable pages honestly, and does not perform OCR.
- **PPTX:** The app now uses `fflate` `0.8.3` with `fast-xml-parser` `5.12.1`. It follows presentation relationships for slide order, extracts only the presentation/relationship/slide XML entries, and bounds archive entry count and selected XML expansion before parsing.
- **No OCR was tested or added.** Scanned PDFs remain unreadable by design and must produce an honest failure/partial-read note.
- **OQ-6 remains OPEN for production approval.** The local implementation has been exercised against the neutral synthetic benchmark fixtures, including 200-page/slide documents, reversed PPTX slide order, and corrupt inputs. Real representative Office files, Staging memory/latency, and hostile archive review remain outstanding.

## Approval needed

Review and approve the implemented PDF/PPTX approach after Staging benchmarking with representative, permissioned files. The local synthetic benchmark is not production acceptance; if these results are insufficient, request the expanded benchmark before deployment.



# v2.16.0 verification

The website adds opt-in, browser-local OCR for scanned PDF pages,
with the upstream OCR projects and authors credited in the converter UI. OCR
components and language files are fetched only when needed and verified before
use. The BAE interface is a local, rule-based converter for supported sentence
patterns, not a general-purpose translator. It does not send text to a server.

The Python suite reported 345 passed, one skipped and 159 subtests passed.
Browser-related Node checks covered the converter, OCR resource integrity and
cancellation, UI language changes, ICML copy and BAE pattern handling.
The integrated page was also checked with a temporary H-drive Edge profile:
the BAE controls switched languages, an accepted sentence produced a result,
an unsupported sentence showed a no-match status, and no example buttons
were present. The ICML card displayed the shortened description. Evidence:
`build/v2.16.0/bae-acceptance/report.json`.

Regular-profile Edge converted synthetic scanned and mixed text/scanned PDFs
to Word, and the downloaded files were independently opened and inspected.
The English marker was recognized; the Chinese sample contained an incorrect
character and added spaces. Cancel followed by an immediate retry succeeded.
The already-open page also converted using a warmed OCR cache while its main
tab was simulated offline. Worker network traffic and a fresh offline reload
were not fully tested. Evidence: `build/v2.16.0/ocr-acceptance/report.json`.

Cloudflare Worker `20d230f8-da44-47ca-bde4-dd1348dabfdc` serves v2.16.0 at 100%
traffic. The frozen website manifest SHA-256 is
`3c1053586665d8e6b2a4344ff51ee5c245c4c0f498a51738d1987b060bd484ba`.

The public preview and production site both passed an Edge check with a
temporary profile. The BAE tool converted a sentence with a noun subject in
the Chinese UI and preserved the English output when switching languages. The
converter displayed author credits and produced a downloadable Word document
with native PDF text and recognized English and Chinese. The page target made
no requests for the seven OCR runtime files before OCR was enabled. Once
enabled, it fetched those files with same-origin GETs. This check did not
trace every worker target. Reports are under `build/v2.16.0/web-acceptance/`.

Both production domains verified 232 resources each against the frozen build.
All 464 checks passed across 484 GET requests with zero errors. The audit
report is `build/v2.16.0/production/deployment-verification.json`.

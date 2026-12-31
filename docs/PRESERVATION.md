# Preservation and test report

The following records the first implementation at 7791e47. See [follow-up verification](STAGING.md) for the authorized MF accessible-name addition, updated tests, live GitHub checks and isolated PostgreSQL results.

Branch `portfolio-v2-content-locked` began at `ecc5f12b65534d06649c24482d5b6f29d7de1b78` with a clean checkout. The 98 original paths and SHA-256 values in [qa/base.sha](../qa/base.sha) were captured before development. No Git LFS pointers were found.

**No original content, images, certificates, PDFs, résumé, personal details, project text, quiz data or original destinations changed.** No original paths were deleted, moved or renamed. Of 98 original files, 93 are byte-identical, including all 12 content documents, all 11 paths in assets/uploads, 28 JPEGs, four PNGs, one SVG, the PDF, quiz scripts, CMS configuration and original stylesheets. Counts overlap. The résumé SHA-256 is `b49e0751183da0092eeff05fc6f18df45ec9ab7e58537e761cdebe6d8d07800e`.

Five original source files have different byte hashes. These are the complete exceptions.

| Path | Change |
|---|---|
| index.html | Additional stylesheet and script, guarded theme storage |
| game.html | Additional stylesheet and independent companion adapter |
| assets/js/content-loader.js | Generated snapshot support, timeout, fallback and retry |
| assets/js/content-renderer.js | Published project lookup separate from original document |
| assets/js/portfolio.js | Storage protection and use of that lookup |

The public build verifies original Git objects, working and staged files, and the output allowlist. It compares the HTML after reversing the specified additions. Generated HTML includes the original loading markup in a template, a pre-rendered hero and menu, published data, and a picture source referring to the exact published portrait. Both original image files remain intact. The original CSS cropped the square portrait. The new frame shows it in full. Changes to the three JS modules require code review and browser comparisons. The baseline manifest covers the actual tree including extensionless files. No release is authorized by these checks.

## Evidence

- [Desktop before](evidence/before-1440.png) and [after](evidence/after-1440.png) at 1440 × 960. [Phone before](evidence/before-390.png) and [after](evidence/after-390.png) at 390 × 844. Same reduced-motion setting, external requests blocked.
- [Command Center](evidence/center.png) in an isolated database with test feature flags. [Mini Fasal states](evidence/poses.png) and [toggle and theme demo](evidence/mini.gif).
- [Mobile Lighthouse results](evidence/lighthouse.json) from three simulated mobile runs of the loopback build with Lighthouse 13.9.1. Performance 100/96/96, accessibility 100/100/100, best practices 96/96/96 and SEO 100/100/100. Google Fonts failed with ERR_TUNNEL_CONNECTION_FAILED. Lab median LCP 2.63 seconds, CLS 0.036. No live p75 or INP claim. The initial build transferred about 2,225 KiB including a 1,974,532-byte placeholder. Final lab transfer was 307,518 bytes. Added public CSS and orbit script total 13,459 bytes uncompressed. The mascot adds 9,011 bytes on activation.
- The original validator passed before and after for 12 JSON files, six projects and four certificates. The archived baseline and built root matched across 16 ordered DOM snapshots covering homepage text and selected metadata, labels, links and image attributes, five cases, four certificates, five filter states and the quiz shell. Only local origin differences are normalized in URLs. New marked UI and script/style bodies are outside the text comparison.
- Chromium checks passed for the root and project path. Home, lab and game showed zero horizontal overflow at 320, 360, 390, 430, 768, 1024, 1440 and 844 × 390 landscape. The editor was checked at all seven portrait widths. Touch emulation covered ten quick edge taps, rotation, 125% root text, a long synthetic title in memory, case reload/Back and mobile menu. Keyboard Enter, Escape and star focus return passed. A real browser download used the original filename. Two consecutive renders retained six cards. The returning quiz test completed a round while preserving the seeded best score. Partial JSON failure, generated fallback, retry prompt and denied storage on the portfolio were exercised. Without JavaScript the built hero and links are present. Interactive features still need JavaScript.
- Axe in dark and light mode reported one remaining label-content-name-mismatch on the original MF monogram whose accessible name is “Muhammed Fasal, home”. Changing that name requires a separate content decision. No automated contrast violations remained in the tested homepage states. This is not a WCAG certification.
- Ten isolated Django tests passed. Coverage includes failed login, owner MFA, expiration, throttling, CSRF, enrollment rollback, direct publish denial, stale/concurrent saves, private export, media checks, redaction and cancellation, disabled AI, budget rejection and public request validation. Browser checks submitted a fictional inquiry and opt-in metrics to an isolated loopback database and verified sign-in, private draft save and logout. Three lab reports imported locally. No real messages were sent.
- Untested or limited areas include physical phones, Firefox, WebKit, browser zoom beyond the text simulation, hidden-tab timing, assistive technology, exhaustive motion collision cases, every quiz mode, external destination availability, production PostgreSQL and proxy configuration, actual AI calls, GitHub API monitoring, production traffic and deployed CI. The draft preview is a width-adjustable text comparison. Appearance controls preview private preferences. GitHub checks are on demand. Assistant tasks use preset requests. Cancellation suppresses saving but cannot recall dispatched requests. The optional PWA was skipped to avoid stale documents.

See [owner and hosting guide](GALAXY.md) for setup, credentials, retention and rollback. No live release, CMS write or merge was performed.

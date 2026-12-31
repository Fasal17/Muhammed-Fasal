# Verification and release notes

## Scope and preservation

The feature branch starts at the content-locked Galaxy portfolio, `c93d710`. No path from the original 98-file manifest changed between that revision and the companion implementation. Against the original main commit `ecc5f12`, 93 files remain byte-identical. Five existing source files retain the earlier v2 integration changes documented in [the preservation report](../PRESERVATION.md) and [staging update](../STAGING.md). No original path was deleted or moved. The original content, photographs, certificates, quiz data, site metadata, documents, résumé and legacy CMS remain unchanged.

The build checked all 98 checksums against the original Git tree and verified the index, worktree and allowlisted output with the documented code exceptions. The static build contained 111 files. All 16 rendering comparisons passed with the earlier MF accessible-name adjustment. Content validation passed on the 12 JSON documents, six projects and four certifications.

| View | Original site | Galaxy before 3D | Enabled 3D |
|---|---|---|---|
| Desktop | [Original](../evidence/before-1440.png) | [Before](../evidence/after-1440.png) | [After](desktop.png) |
| Mobile | [Original](../evidence/before-390.png) | [Before](../evidence/after-390.png) | [After at 2× density](mobile.png) |

## Browser and server results

- Chromium 156 on Linux with Playwright and software WebGL passed opt-in, actual triangle counts, invalid arguments, walk and run to safe positions, desktop drag and landing, five-tap dance, keyboard controls, local Q&A, unknown input, tour pause and completion, both themes, pause, minimize, outfit persistence, destruction and restart. The clock-accelerated idle test observed sleep and wake. A separate 125-second run at normal speed observed the watch, stretch, coffee and laptop states, sleep at 121 seconds and a wake response to pointer movement.
- Mobile emulation passed touch reaction, touch drag and landing, keyboard-independent controls, page width and actor hit checks at 320, 360, 375, 390, 412, 430, 480, 768, 820, 1024, 1280, 1366, 1440, 1920 and 2560 CSS pixels. Also covered 844 × 390 landscape, navigation, dialog history, project deep links, text scaling and Lab controls. The full and low models both recovered after a forced context loss. Blocking the full GLB produced the low model. Disabling WebGL left the static character. Reduced motion stopped continuous frames and rejected walking.
- Local axe-core 4.14.1 reported no violations in either theme on the tested homepage and open companion controls. Keyboard behavior and focus were tested in Chromium. Automated checks cannot establish full WCAG compliance.
- Root and project-path regressions covered anchors, PDF download, filtering and project dialogs, the Lab, the original quiz, unavailable storage and partial content recovery. Disabled JavaScript preserved the built hero actions.
- Fifteen Django tests passed. A temporary browser session verified password and TOTP, owner preview, six clips available, clip playback, model switching, draft save, JSON export, existing editor and logout. Synthetic inquiry and opted-in project event were stored once each in an isolated test DB. The local PostgreSQL rehearsal verified TLS, HTTPS login, HSTS, secure sessions and restore to another database.
- The Git CMS generator created a feature-scoped configuration outside the repository. No GitHub CMS save, external AI request or production change was performed.

## Performance

[Raw three-run samples](performance.json) used Lighthouse 13.9.1 mobile simulation on loopback. The baseline was the staged v2 site. Both sets measured the default disabled state. Network and CPU conditions can vary. These are lab results, not visitor analytics.

| Median | Before | With invitation |
|---|---:|---:|
| Performance / 100 | 97 | 96 |
| Accessibility / 100 | 100 | 100 |
| Best practices / 100 | 96 | 96 |
| SEO / 100 | 100 | 100 |
| First contentful paint | 1.53 s | 1.53 s |
| Largest contentful paint | 2.55 s | 2.63 s |
| Total blocking time | 56 ms | 80 ms |
| Layout shift | 0.004 | 0.036 |
| Script boot time | 66 ms | 72 ms |
| Transfer | 307,543 B | 311,032 B |

The measured LCP exceeded 2.5 seconds. The startup page requested no character modules or GLBs before opt-in. The local Three.js bundle is approximately 585 kB before transfer compression. In a separate enabled run with external requests blocked, the 1440 × 960 and 390 × 844 views loaded their models in 247 ms and 124 ms respectively, including module initialization on loopback. The professional base outfit used one draw call. The wave averaged 27.4 and 28.9 rendered frames/s over 1.9 seconds respectively. This falls short of the desktop target of 60. Both idle samples averaged 15 frames/s over three seconds, with zero while paused. These figures come from SwiftShader and do not predict hardware GPU speeds.

A Chromium heap sample after garbage collection measured 1.98 MB before loading, 8.71 MB after interactive use including axe, 8.87, 8.93 and 9.00 MB after three restarts, and 8.33 MB after destruction. This short check does not prove absence of leaks. Imported modules, cached model data and the audit tool stay resident. GPU memory and long-duration thermal stability were not measured.

## Security and outstanding checks

The public preview denied access to private, docs and tools paths with 404 responses. The private editor serves only specifically allowed model files and modules after existing owner verification. Draft POSTs require CSRF protection and validate field names, ranges, categories and source version. No server secrets are needed by the model. A static site cannot protect secrets. Publish only reviewed public JSON. A Git branch in this repository is public. No private database, supplied GIF or environment file is part of the review.

Outstanding checks include physical phones and tablets, Safari, Edge, real assistive technology, speech voice availability, sustained hardware frame rates, a live Sveltia write and production infrastructure. Firefox and WebKit downloads were unavailable locally. See the [PR checks](https://github.com/Fasal17/Muhammed-Fasal/pull/3/checks) for hosted runs. The mobile script logs the actual input events because Firefox may report zero touch points in emulation. The private AI provider still needs server-side configuration. This implementation uses stylized procedural animation, shared gesture variations and accessory-based outfits. The local guide is limited to the published portfolio. Facial likeness and movement quality require owner review.

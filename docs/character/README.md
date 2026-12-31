# Mini Fasal

[Play the 7.5 second capture](preview.mp4) · [Front, three-quarter and profile views](angles.png) · [Desktop](desktop.png) · [Mobile](mobile.png) · [Controls](controls.png) · [Private editor with test data](center.png)

![Recorded WebGL gestures](preview.gif)

## Try it

Select **Mini Fasal** in the top bar beside the theme switch. The first visit stays still until you opt in. Tap the model to react, try five quick taps, drag to reposition or hold for controls. Choose **Limit motion** in the appearance settings to reduce movement. The system reduced-motion preference always takes priority. Use Tab, Enter, arrow keys and Home to reach, operate and reposition the character. Escape closes the controls. Use Hide or toggle Mini Fasal off to remove it. On the quiz page the reactions work independently of the portfolio guide.

Scroll slowly to walk and quickly to run. The stride advances with the page distance, reverses facing when you scroll up and settles after 160 ms without scrolling. On pages with a clear left margin, the model stays in that margin. On smaller displays it uses the icon space beside the toggle. This keeps scrolling content and controls clear.

Ask about WebSafeScan, projects, skills, experience, research, certifications, education, the résumé or contact details. The local guide matches words to published data. It has no connection to private drafts or any AI provider. **Show me around** starts a visitor-paced tour with pause, resume, previous, next, skip and exit. Browser speech requires an available local English voice. Audio is off initially.

## Build and review

Use the repository root on `feature/mini-fasal-companion`. These commands need Python 3.12, Node 24 and a fresh output location. A system Chromium works too.

```sh
python -m venv ../mf-review
. ../mf-review/bin/activate
pip install -r private/requirements.txt playwright==1.62.0
python -m playwright install chromium
node scripts/validate-content.js
OUT=$(mktemp -d)
BASE=ecc5f12b65534d06649c24482d5b6f29d7de1b78
python qa/build.py "$BASE" "$OUT/Muhammed-Fasal"
python -m http.server 8103 --bind 127.0.0.1 --directory "$OUT/Muhammed-Fasal"
```

In a second shell with the same environment active, run the following. The character test exercises WebGL through software rendering. To record fresh evidence, add `--record` to the character test. The demo requires FFmpeg. Use the [workflow](../../.github/workflows/content-lock.yml) for the complete baseline comparison, project subpath, browser and DB matrix.

```sh
python qa/character.py http://127.0.0.1:8103/
python qa/interaction.py http://127.0.0.1:8103/
python qa/failure.py http://127.0.0.1:8103/
python qa/mobile.py chromium
python qa/demo.py http://127.0.0.1:8103/
python qa/private_browser.py
export DJANGO_SECRET_KEY="$(openssl rand -hex 48)"
(cd private && python manage.py test)
```

**Release only after owner approval.** Publish only the contents of the generated `Muhammed-Fasal` directory as the Pages artifact at the project path. Switch any root-of-branch Pages publishing to artifact deployment before merging. Never serve a repository checkout. The private application, Blender project, editor templates, test data and tooling stay out of the artifact. Check both GLBs return a binary response, test a deep link to a case and a mobile tour, then retain the previous verified artifact for rollback. Restore that artifact if necessary. See [hosting and owner setup](../GALAXY.md) and [staging requirements](../STAGING.md) for the separate HTTPS service, secrets, jobs, provider checks and backups. This branch builds upon the v2 work. It does not need the separate PR #2 renderer.

## Owner workflow

Use **Character** in the existing private Command Center after password and TOTP verification. Rotate and zoom the preview, compare the low model, play a clip, and switch faces, gestures, lighting or outfits. Desktop and mobile views are model previews. The public site handles actual responsive layout and collision checks. Expand Dialogue to edit one thought per line and click within any line to preview it. The category names are fixed to known events. Suggested topic buttons and allowed answer sources are separate controls.

Save creates a private version. Download the saved `settings.json` and `thoughts.json` and review both as public material. Only place approved files at the two matching paths in `assets/character/` on a review branch. Reset creates a fresh revision from Git. A conflicting version or changed public source blocks a stale save. Keep all secrets, private drafts, visitor data and generated proposals out of these files.

For public edits using Sveltia, run `python tools/character/cms.py /tmp/mini-editor` once on a pushed feature branch, then `python -m http.server 8110 --bind 127.0.0.1 --directory /tmp/mini-editor`. This prepares a separate local copy of the existing CMS entry page, with the repository backend pointed at the current feature branch and only two JSON documents configured. Inspect the generated config before opening the editor. It uses the existing Sveltia CDN and GitHub sign-in flow. A CMS save writes to Git and may be public immediately. Review the resulting diff and run the allowlisted build before release. The original `admin/` editor remains unchanged and targets main. No live CMS write was tested.

## Model and motion

The available references were the uploaded GIF and the repository portrait. The named WebP was absent. The character was built locally using procedural geometry, a single vertex-painted skin, garment and hair forms, joint-weighted limbs and a 41-bone skeleton. The two lip morphs complement the jaw, eye, brow and hand controls. The shield, watch, hair and shoes are modeled. Cyber, developer and galaxy modes add accessories to the base blazer. Vertex colors need no texture downloads. The UV channel is retained for editing.

Open [the Blender source](../../tools/character/mini-fasal.blend) to edit the rig, mesh, shape keys or imported clip actions. Preserve bone names, scale, origin and the Frown and Purse keys. Alternatively edit `tools/character/model.js` for geometry, paint, topology, skinning and level of detail, and `clips.js` for the six baked clips. From that directory run the following. The last command regenerates the Blender file from the full GLB, so save any hand edits separately first.

```sh
npm ci --ignore-scripts
npm run build
blender -b -t 2 -P blend.py
```

The bundle uses pinned Three.js 0.180.0 and its GLTFLoader under the MIT license included in the bundle. The production renderer loads from the site origin after opt-in. The editor exposes the six baked clips. The visitor controller instead blends procedural poses on those bones, so gaze, blinking, jaw motion and step distance can respond independently. Edit `motion.js` for 25 mood presets and 56 action names, including variations sharing a base pose. Keep the gesture list in `private/center/character_config.py` synchronized. The bigger avatar uses 28,344 triangles and 1,888,004 bytes. The low model uses 12,406 triangles and 930,120 bytes. Both validated with zero errors and warnings and one informational unused UV notice each.

## Public API

Use `await MiniFasal.show()` to initialize. A true result means the controller mounted. Check `MiniFasal.stats().quality` after loading for high, medium, low or fallback. Helpers reject unavailable actions. Motion can be declined when paused, in reduced motion, inside a dialog or without a safe path. Coordinates are client pixels.

| Purpose | Methods on MiniFasal |
|---|---|
| Visibility and motion | show(), hide(), minimize(), pause(), resume(), resetPosition(), destroy() |
| Performance and appearance | stats(), setQuality('auto'), setOutfit('professional') |
| Expression | wave(), smile(), setEmotion('curious'), playAnimation('dance') |
| Navigation | walkTo(x,y), runTo(x,y), lookAt(x,y), pointAt(element) |
| Dialogue | open(), say(text), think(text), startTour(), stopTour() |

Destroy removes the active controller, observers, timers, audio and renderer. The entry button remains available for an explicit restart. Downloaded model bytes and imported modules may remain cached for the page lifetime. The public API creates plain text only. Preferences store toggles, final placement and presentation choices locally. Pointer paths, guide questions and form values are never sent by the companion. Placement uses bounding boxes and text ranges. When no path is clear it can point, use the portrait dock, or hide. Failed high-quality loading falls back to the small model and then the static illustration. If the controller cannot load, the portfolio remains usable.

[Verification results](VERIFICATION.md) · [Changed files](changes.txt)

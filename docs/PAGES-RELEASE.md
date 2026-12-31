# Public release 6218c4d

[GitHub Pages](https://fasal17.github.io/Muhammed-Fasal/) serves main from the root. [Release workflow](https://github.com/Fasal17/Muhammed-Fasal/actions/runs/52960761259) succeeded. The gh-pages branch is unused.

Source and the [backend hosting package](../private/HOSTING.md) live on feature/mini-fasal-companion. Keep the full source branch separate from main. Never publish the checkout or merge the draft source PR into the Pages root.

## Reproduce

Follow [the build prerequisites](GALAXY.md). From the repository root, use a fresh output directory.

```sh
BASE=ecc5f12b65534d06649c24482d5b6f29d7de1b78
OUT=$(mktemp -d)
node scripts/validate-content.js
LIVE_CONTENT=1 python qa/build.py "$BASE" "$OUT/Muhammed-Fasal"
python -m http.server 8102 --bind 127.0.0.1 --directory "$OUT"
```

The live build reads the Sveltia JSON files at runtime and includes a generated fallback for network failures. Before any further release, compare current main with the last release. Stop and reconcile any changes made through the editor before copying updated files. Keep the original checksum baseline intact. Review the CI results and test the project path. Copy only the verified artifact to a clean main worktree, leaving existing documents and scripts intact. Copy qa/pages.yml to _config.yml there. Review the diff for unintended changes and exclude private source, credentials, QA and authoring files. After approval push a fast-forward release and verify the Pages build and public links. Roll back with a reviewed revert that preserves any later content edits.

## Checks

All 98 original paths were retained. 93 were byte-identical. Presentation changes affected index.html, game.html, content-loader.js, content-renderer.js and portfolio.js. The build verifies the original HTML after removing the known presentation additions. All original content JSON, media, documents, quiz data and editor files kept their hashes. The public artifact contains 111 files.

Live checks matched 28 responses byte-for-byte, including the homepage, editor and configuration, résumé, profile picture, both 3D models, lab, quiz, scripts, fallback and all 12 content JSON files. Requests for private/manage.py, qa/base.sha, the Blender source and the owner guide returned 404. These checks ran both with and without a release query parameter.

See [visual evidence](evidence/), [character verification](character/VERIFICATION.md) and [the preservation report](PRESERVATION.md).

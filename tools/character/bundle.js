import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const bundle = await build({
  write: false,
  stdin: {
    resolveDir: process.cwd(),
    contents: `
export {WebGLRenderer, OrthographicCamera, Scene, HemisphereLight, DirectionalLight, Mesh, MeshStandardMaterial, SphereGeometry, BoxGeometry,TorusGeometry, Group, Color, AnimationMixer, LoopOnce} from 'three'
export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
`,
  },
  bundle: true,
  format: "esm",
  minify: true,
  banner: {
    js: "/* " + readFileSync("node_modules/three/LICENSE", "utf8") + " */",
  },
  outfile: "../../assets/character/three.js",
});
// Normalize trailing blanks in the embedded GLSL sources.
for (const file of bundle.outputFiles) {
  writeFileSync(file.path, file.text.replace(/[\t ]+$/gm, ""));
}

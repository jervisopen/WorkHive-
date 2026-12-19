// Bundles the Freelansters riso pieces and their web host into the React app.
import { build } from "esbuild";
await build({
  entryPoints: ["src/web/entry.ts"], bundle: true, format: "esm", minify: true, target: "es2017",
  outfile: "../Client/src/art/riso.js",
  banner: { js: "/* eslint-disable */\n// GENERATED from art/src (anidoodle riso pieces). Do not edit: run `npm run build:web` in art/." },
});
console.log("built ../Client/src/art/riso.js");

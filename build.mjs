import { build } from "esbuild"; import { readFileSync, writeFileSync } from "fs";
const r = await build({ entryPoints: ["src/app.js"], bundle: true, minify: true, format: "iife", write: false, legalComments: "inline", charset: "utf8" });
writeFileSync("index.html", readFileSync("src/page.html", "utf8").replace("/*BUNDLE*/", () => r.outputFiles[0].text.replaceAll("</script", "<\\/script")));

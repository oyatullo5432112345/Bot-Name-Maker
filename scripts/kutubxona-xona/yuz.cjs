// Blender chiqargan qirralar (yuz_<nuqta>_<tomon>.png) -> saytdagi cubemap: px va nx almashadi, py va ny 180 gradus buriladi
//   node scripts/kutubxona-xona/yuz.cjs <png papka> a b c d
const path = require("node:path");
const sharp = require(path.join(__dirname, "../../artifacts/api-server/node_modules/sharp"));
const [papka, ...nuqtalar] = process.argv.slice(2), chiqish = path.join(__dirname, "../../artifacts/platform/public/kutubxona");

(async () => {
  for (const n of nuqtalar) await Promise.all(["px", "nx", "py", "ny", "pz", "nz"].map(async (f) => {
    const nom = { px: "nx", nx: "px" }[f] ?? f, tik = f[1] === "y";
    for (const [tur, eni, sifat] of [["k", 768, 72], ["t", 1536, 78]]) {
      const xom = sharp(path.join(papka, `yuz_${n}_${f}.png`));
      await (tik ? xom.rotate(180) : xom).resize(eni, eni).webp({ quality: sifat }).toFile(path.join(chiqish, `${n}-${nom}-${tur}.webp`));
    }
  }));
})();

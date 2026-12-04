import sharp from "sharp";
import { resolve } from "node:path";
import puppeteer from "puppeteer-core";
const ids = ["affiche","flyer","brochure","rapport","carrousel","pagevente","bord"];
const browser = await puppeteer.launch({ executablePath: "/opt/Accio/accio", headless: "new",
  args: ["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"] });
const [page] = await browser.pages();
await page.setViewport({ width: 1600, height: 1600, deviceScaleFactor: 2 });
await page.goto(`file://${resolve("docs/preview/planche-preuves.html")}`, { waitUntil: "load", timeout: 30000 });
for (const id of ids) {
  const h = await page.$(`#${id}`);
  if (!h) { console.log("absent", id); continue; }
  const png = await h.screenshot({ type: "png" });
  for (const [suf, w] of [["720",720],["360",360]]) {
    const info = await sharp(png).resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`public/preuves/${id}-${suf}.webp`);
    console.log(id, suf, `${info.width}x${info.height}`, `${Math.round(info.size/1024)} Ko`);
  }
}
await browser.close();

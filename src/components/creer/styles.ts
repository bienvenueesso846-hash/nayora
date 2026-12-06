export const CSS = `
body{margin:0;background:#0a0b10}
.creer{max-width:760px;margin:0 auto;padding:28px 18px 70px;color:#f8f4ec;font:16px/1.6 Inter,Arial,sans-serif}
.creer *{box-sizing:border-box}
.creer .retour{color:#d6b25e;text-decoration:none;letter-spacing:.15em;font-weight:700}
.creer h1{font:700 clamp(32px,6vw,52px)/1.1 "Playfair Display",Georgia,serif;margin:22px 0}
.creer fieldset{border:1px solid #ffffff22;border-radius:18px;padding:18px;margin:0 0 18px;min-width:0}
.creer legend{color:#d6b25e;font-weight:700;padding:0 8px}
.creer .grille{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.creer button{font:inherit;cursor:pointer;border-radius:12px;border:1px solid #ffffff2e;background:#14161f;color:inherit;padding:14px;text-align:left}
.creer button span{display:block;font-size:13px;opacity:.7}
.creer button[aria-pressed=true]{border-color:#d6b25e;background:#d6b25e22;box-shadow:0 0 0 1px #d6b25e}
.creer label{display:block;margin-top:12px;font-size:14px}
.creer input,.creer textarea{width:100%;margin-top:5px;font:inherit;color:inherit;background:#14161f;border:1px solid #ffffff2e;border-radius:12px;padding:12px}
.creer .principal{width:100%;text-align:center;background:linear-gradient(110deg,#d6b25e,#f6dfa0);color:#17130a;font-weight:700;border:0;border-radius:99px}
.creer .erreur{color:#ff9d8c;margin:6px 0}
.creer .avis{font-size:13px;opacity:.65;text-align:center}
.creer .avis[data-ton]{font-size:14px;opacity:1;text-align:left;margin:0 0 18px;padding:14px 16px;border-radius:14px;border-left:3px solid currentColor;line-height:1.5}
.creer .avis[data-ton=ok]{color:#8fd6a4;background:#8fd6a414}
.creer .avis[data-ton=attente]{color:#e8cf9a;background:#e8cf9a14}
.creer .avis[data-ton=erreur]{color:#ff9d8c;background:#ff9d8c14}
.creer .apercu,.creer .resultat{position:relative;margin-top:30px;border:1px solid #d6b25e;border-radius:18px;padding:20px;overflow:hidden}
.creer .apercu button,.creer .resultat button{width:100%;margin-top:10px;text-align:center}
.creer .filigrane{position:absolute;inset:0;display:grid;place-items:center;font:700 clamp(50px,14vw,110px) Georgia;opacity:.09;rotate:-24deg;pointer-events:none}
.creer iframe{width:100%;height:70vh;border:0;border-radius:12px;background:#fff}
.creer button:disabled{opacity:.6}
.creer a{color:#d6b25e;word-break:break-all}
``;

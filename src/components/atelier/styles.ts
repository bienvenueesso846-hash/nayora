export const CSS = `
body{margin:0;background:#0a0b10}
.atelier{max-width:1040px;margin:0 auto;padding:28px 18px 80px;color:#f8f4ec;font:16px/1.6 Inter,Arial,sans-serif}
.atelier *{box-sizing:border-box}
.atelier .retour{color:#d6b25e;text-decoration:none;letter-spacing:.15em;font-weight:700}
.atelier h1{font:700 clamp(32px,6vw,52px)/1.1 "Playfair Display",Georgia,serif;margin:22px 0 8px}
.atelier h2{font:700 26px/1.2 "Playfair Display",Georgia,serif;margin:36px 0 14px}
.atelier h3{font-size:18px;margin:22px 0 8px;color:#d6b25e}
.atelier .intro{opacity:.8;max-width:680px}
.atelier fieldset{border:1px solid #ffffff22;border-radius:18px;padding:18px;margin:0 0 18px;min-width:0}
.atelier legend{color:#d6b25e;font-weight:700;padding:0 8px}
.atelier .grille{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.atelier label{display:block;margin-top:12px;font-size:14px}
.atelier input[type=text],.atelier input:not([type]),.atelier input[inputmode]{width:100%;margin-top:5px;font:inherit;color:inherit;background:#14161f;border:1px solid #ffffff2e;border-radius:12px;padding:12px}
.atelier input[type=file]{color:inherit}
.atelier button{font:inherit;cursor:pointer;border-radius:12px;border:1px solid #ffffff2e;background:#14161f;color:inherit;padding:12px 16px}
.atelier button:disabled{opacity:.5;cursor:not-allowed}
.atelier .principal{background:linear-gradient(110deg,#d6b25e,#f6dfa0);color:#17130a;font-weight:700;border:0;border-radius:99px}
.atelier > .principal{width:100%}
.atelier .secondaire{margin-top:12px}
.atelier .trois{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.atelier .carte{text-align:left;padding:10px;display:flex;flex-direction:column;gap:6px}
.atelier .carte img{width:100%;height:auto;border-radius:8px;display:block;background:#000;aspect-ratio:1080/1350}
.atelier .carte span{font-size:13px;opacity:.7}
.atelier .carte[aria-pressed=true]{border-color:#d6b25e;background:#d6b25e22;box-shadow:0 0 0 1px #d6b25e}
.atelier .attente{aspect-ratio:1080/1350;display:grid;place-items:center;opacity:.6}
.atelier .detail{margin-top:26px;border:1px solid #d6b25e55;border-radius:18px;padding:6px 20px 20px}
.atelier .raisons{margin:0;padding-left:20px}
.atelier .problemes{margin:0;padding-left:20px}
.atelier .problemes li[data-gravite=critique],.atelier .problemes li[data-gravite=erreur]{color:#ff9d8c}
.atelier .problemes li[data-gravite=avertissement]{color:#e8cf9a}
.atelier .ok{color:#8fd6a4}
.atelier .note{font-size:13px;opacity:.7}
.atelier .avertissement{color:#e8cf9a;font-size:14px}
.atelier .erreur{color:#ff9d8c;margin:8px 0}
.atelier .exports{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.atelier .exports .secondaire{margin-top:0}

.atelier .ligne{display:flex;gap:8px;align-items:center}
.atelier .toile{position:relative;width:100%;max-width:540px;margin:10px auto;background:#000;border-radius:8px;overflow:hidden}
.atelier .toile .rendu,.atelier .toile .rendu svg{width:100%;height:100%;display:block}
.atelier .toile .calque{position:absolute;inset:0;width:100%;height:100%;outline:none}
.atelier .barre-edition{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.atelier .barre-edition .secondaire{margin-top:0}
.atelier textarea,.atelier select,.atelier input[type=number]{width:100%;margin-top:5px;font:inherit;color:inherit;background:#14161f;border:1px solid #ffffff2e;border-radius:12px;padding:12px}
.atelier .verif-prix{margin-top:14px}
@media (max-width:600px){
.atelier{padding:20px 8px 80px}
.atelier .detail{padding:4px 8px 16px;border-radius:12px}
.atelier .toile{max-width:none;border-radius:4px}
}
`;

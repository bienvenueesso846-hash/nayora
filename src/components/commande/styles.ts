/** Styles des pages de commande : même palette que l'accueil, tout préfixé par .cmd. */
export const CSS = `
.cmd{--encre:#0a0b10;--carte:#14161f;--papier:#f8f4ec;--or:#d6b25e;--or2:#f6dfa0;--ok:#7fd8a4;--err:#ff8f8f;--serif:"Playfair Display",Georgia,serif;--sans:Inter,"Helvetica Neue",Arial,sans-serif;
  min-height:100svh;background:var(--encre);color:var(--papier);font:16px/1.6 var(--sans);padding:0 0 80px}
.cmd *{box-sizing:border-box}
.cmd a{color:inherit}
.cmd .haut{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px clamp(16px,4vw,48px);border-bottom:1px solid #ffffff14}
.cmd .logo{font:700 18px var(--serif);letter-spacing:.2em;text-decoration:none}.cmd .logo i{color:var(--or);font-style:normal;margin-left:4px}
.cmd .haut nav{display:flex;gap:20px;font-size:14px;color:#cfc9bb;flex-wrap:wrap;align-items:center}
.cmd .corps{max-width:900px;margin:0 auto;padding:40px clamp(16px,4vw,32px) 0}
.cmd h1{font:700 clamp(30px,5vw,48px)/1.1 var(--serif);letter-spacing:-.015em;margin:8px 0 12px}
.cmd h2{font:700 22px/1.2 var(--serif);margin:32px 0 12px}
.cmd .sur{font-size:12px;letter-spacing:.26em;text-transform:uppercase;color:var(--or);font-weight:700}
.cmd .chapo{opacity:.75;max-width:40em}
.cmd .grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;margin-top:28px}
.cmd .carte{display:flex;flex-direction:column;gap:8px;padding:22px;border:1px solid #ffffff1f;border-radius:16px;background:var(--carte);text-decoration:none;transition:transform .2s,border-color .2s}
.cmd a.carte:hover{transform:translateY(-3px);border-color:var(--or)}
.cmd .carte b{font:700 20px var(--serif)}
.cmd .prix{color:var(--or);font-weight:700;font-size:18px}
.cmd .petit{font-size:13px;opacity:.7}
.cmd label{display:block;font-weight:600;font-size:14px;margin:18px 0 6px}
.cmd .aide{font-weight:400;opacity:.65;font-size:13px;display:block;margin-top:2px}
.cmd input[type=text],.cmd input[type=tel],.cmd input[type=url],.cmd textarea{width:100%;padding:12px 14px;border-radius:12px;border:1px solid #ffffff2e;background:#0f1118;color:var(--papier);font:inherit}
.cmd textarea{min-height:110px;resize:vertical}
.cmd input:focus-visible,.cmd textarea:focus-visible,.cmd button:focus-visible,.cmd a:focus-visible{outline:3px solid var(--or);outline-offset:2px}
.cmd .btn{display:inline-block;padding:14px 26px;border:0;border-radius:99px;font:700 15px var(--sans);cursor:pointer;color:#17130a;background:linear-gradient(110deg,var(--or),var(--or2),var(--or));text-decoration:none}
.cmd .btn:disabled{opacity:.5;cursor:wait}
.cmd .btn.fantome{background:none;color:var(--papier);border:1px solid #ffffff38}
.cmd .actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px;align-items:center}
.cmd .avis{padding:14px 16px;border-radius:12px;border:1px solid #ffffff22;background:#ffffff0a;margin:20px 0}
.cmd .avis[data-ton=ok]{border-color:var(--ok);color:var(--ok)}
.cmd .avis[data-ton=erreur]{border-color:var(--err);color:var(--err)}
.cmd .avis[data-ton=attente]{border-color:var(--or);color:var(--or2)}
.cmd .fichiers{list-style:none;padding:0;margin:10px 0;display:grid;gap:8px}
.cmd .fichiers li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 14px;border:1px solid #ffffff1f;border-radius:12px;background:var(--carte);font-size:14px;word-break:break-all}
.cmd .lien{background:none;border:0;color:var(--or);text-decoration:underline;cursor:pointer;font:inherit}
.cmd table{width:100%;border-collapse:collapse;font-size:14px}
.cmd th,.cmd td{text-align:left;padding:12px 8px;border-bottom:1px solid #ffffff14;vertical-align:top}
.cmd .etat{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;background:#ffffff14}
.cmd .etat[data-s=livree]{background:#7fd8a433;color:var(--ok)}
.cmd .etat[data-s=payee],.cmd .etat[data-s=en_cours]{background:#d6b25e33;color:var(--or2)}
.cmd .etat[data-s=annulee]{background:#ff8f8f22;color:var(--err)}
.cmd dl{display:grid;grid-template-columns:minmax(120px,200px) 1fr;gap:8px 16px;font-size:14px}
.cmd dt{opacity:.65}.cmd dd{margin:0;white-space:pre-wrap;word-break:break-word}
.cmd button.carte{font:inherit;color:inherit;text-align:left;cursor:pointer}
.cmd .modele[data-actif=true]{border-color:var(--or);box-shadow:0 0 0 1px var(--or)}
.cmd .vignette{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top left;border-radius:10px;background:#fff}
.cmd .demo{margin-top:48px;padding-top:8px;scroll-margin-top:16px}
.cmd .onglets{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}
.cmd .onglet{padding:8px 16px;border-radius:99px;border:1px solid #ffffff2e;background:none;color:var(--papier);font:600 14px var(--sans);cursor:pointer}
.cmd .onglet[data-actif=true]{background:var(--or);color:#17130a;border-color:var(--or)}
.cmd .grande{width:100%;height:auto;border-radius:14px;border:1px solid #ffffff1f;background:#fff}
.cmd select{width:100%;padding:12px 14px;border-radius:12px;border:1px solid #ffffff2e;background:#0f1118;color:var(--papier);font:inherit}
.cmd input[type=number]{width:100%;padding:12px 14px;border-radius:12px;border:1px solid #ffffff2e;background:#0f1118;color:var(--papier);font:inherit}
.cmd .trois{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.cmd .desc{max-width:44em;margin:8px 0 20px}.cmd .desc-titre{font:700 20px/1.25 var(--serif);margin:26px 0 8px;color:var(--or2)}.cmd .desc-texte{margin:8px 0;opacity:.85}.cmd .desc-liste{margin:8px 0;padding-left:20px;display:grid;gap:6px;opacity:.9}.cmd .desc-liste li::marker{color:var(--or)}
@media(max-width:560px){.cmd dl{grid-template-columns:1fr}.cmd dt{margin-top:8px}}
`;

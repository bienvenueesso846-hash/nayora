/** Styles de la page d'accueil, tous préfixés par .ny pour ne pas déborder sur le studio. */
export const CSS = `
.ny{--encre:#0a0b10;--papier:#f8f4ec;--or:#d6b25e;--or2:#f6dfa0;--serif:"Playfair Display",Georgia,serif;--sans:Inter,"Helvetica Neue",Arial,sans-serif;
  background:var(--encre);color:var(--papier);font:16px/1.65 var(--sans);overflow-x:clip}
.ny *{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
.ny a{color:inherit;text-decoration:none}
.ny h1,.ny h2,.ny h3{font-family:var(--serif);line-height:1.08;letter-spacing:-.015em}
.ny h1{font-size:clamp(40px,4.9vw,70px)}
.ny h2{font-size:clamp(32px,4.6vw,60px);margin:10px 0 20px}
.ny em{color:var(--or);font-style:italic}
.ny section{position:relative;scroll-margin-top:70px}
.progres{position:fixed;top:0;left:0;height:3px;width:100%;z-index:60;background:linear-gradient(90deg,var(--or),var(--or2));transform-origin:left;transform:scaleX(var(--progres,0))}
.barre{position:sticky;top:0;z-index:50;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px clamp(16px,4vw,48px);background:rgba(10,11,16,.82);backdrop-filter:blur(14px);border-bottom:1px solid #ffffff14}
.barre nav{display:flex;gap:28px;font-size:14px;color:#cfc9bb}
.logo{font:700 18px var(--serif);letter-spacing:.2em}.logo i{color:var(--or);font-style:normal;margin-left:4px}
.btn{display:inline-block;padding:15px 28px;border-radius:99px;font-weight:700;font-size:15px;color:#17130a!important;background:linear-gradient(110deg,var(--or),var(--or2),var(--or));background-size:200%;transition:transform .25s,background-position .5s,box-shadow .25s}
.btn:hover{transform:translateY(-3px);background-position:100%;box-shadow:0 16px 34px -12px #d6b25e99}
.btn.petit{padding:10px 18px;font-size:13px;white-space:nowrap}
.btn.fantome{background:none;color:var(--papier)!important;border:1px solid #ffffff38}
.btn.sombre{background:var(--encre);color:var(--papier)!important}
.ny a:focus-visible,.ny summary:focus-visible{outline:3px solid var(--or);outline-offset:3px}
.sur{font-size:12px;letter-spacing:.26em;text-transform:uppercase;color:var(--or);font-weight:700}
.chapo{font-size:clamp(17px,1.5vw,20px);opacity:.75;max-width:33em;margin-top:18px}
.centre{text-align:center;display:flex;flex-direction:column;align-items:center}
.halo{position:absolute;inset:-10% -10% auto;height:110%;pointer-events:none;background:radial-gradient(40% 50% at 75% 40%,#d6b25e33,transparent),radial-gradient(35% 45% at 15% 70%,#1d6b5440,transparent);animation:halo 12s ease-in-out infinite alternate}
.hero{display:grid;grid-template-columns:1.05fr 1fr;align-items:center;gap:30px;max-width:1280px;margin:0 auto;padding:60px clamp(20px,4vw,48px) 70px;min-height:min(calc(100svh - 70px),760px)}
.hero-texte{position:relative;z-index:2}.hero h1{margin-top:18px}.hero h1 em{display:block}
.mot{display:inline-block;animation:monte .9s cubic-bezier(.2,.7,.2,1) both}
.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.note{font-size:13px;opacity:.6;margin-top:18px}
.collage{position:relative;height:620px;container-type:inline-size;translate:0 calc(var(--defile,0) * -.05px)}
.p{position:absolute;animation:flotte 7s ease-in-out infinite alternate}
.p1{left:4%;top:6%;width:48%;rotate:-6deg}
.p2{right:2%;top:0;width:35%;rotate:7deg;animation-delay:-2s}
.p3{right:2%;bottom:0;width:32%;rotate:3deg;z-index:2;animation-delay:-4s}
.p4{left:0;bottom:8%;width:118px;z-index:3;animation-delay:-1s}
.p5{left:25%;bottom:1%;width:34%;z-index:3;animation-delay:-3s}
.bulle{background:#14161fee;border:1px solid #ffffff22;border-radius:18px;padding:14px;color:var(--or);box-shadow:0 30px 60px -20px #000;text-align:center}
.bulle small{display:block;font-size:10px;color:#aaa49a}.bulle.large svg{height:64px;width:100%}

.doc{container-type:inline-size;position:relative;aspect-ratio:3/4.2;width:100%;border-radius:10px;overflow:hidden;background:var(--f);color:var(--e);box-shadow:0 34px 60px -28px #000c}
.d-in{position:absolute;inset:0;display:flex;flex-direction:column;gap:4cqw;padding:8cqw}
.t-or{--f:#e0bd6c;--e:#221a08;--a:#7a2f14}.t-emeraude{--f:#0f3d31;--e:#f2efe2;--a:#e9b949}.t-nuit{--f:#121c3d;--e:#eef1ff;--a:#6fd0f2}
.t-corail{--f:#e8573a;--e:#fff6ef;--a:#ffd27a}.t-creme{--f:#f6f0e2;--e:#18150e;--a:#b0822c}.t-prune{--f:#3a1440;--e:#f9eefb;--a:#f08fb4}
.d-sur{font-size:5.2cqw;letter-spacing:.2em;text-transform:uppercase;color:var(--a);font-weight:700}
.d-mast{font:700 15cqw/1 var(--serif);text-align:center;border-bottom:.8cqw double;padding-bottom:3cqw;letter-spacing:-.01em;white-space:nowrap}
.mag .d-mast{font-size:13cqw}
.d-titre{font:700 11cqw/1.08 var(--serif)}
.d-pied{margin-top:auto;font-size:5cqw;border-top:1px solid;padding-top:3cqw;opacity:.8}
.d-lignes{display:block;flex:none;width:100%;height:15cqw;opacity:.28;background:repeating-linear-gradient(currentColor 0 1.2cqw,transparent 1.2cqw 4.4cqw)}
.d-graphe{flex:1;min-height:0;color:var(--a);display:flex}.d-graphe>*{width:100%;height:100%}
.d-duo{display:grid;grid-template-columns:30cqw 1fr;gap:5cqw;align-items:center;color:var(--a)}
.scene{position:relative;flex:1;min-height:28cqw;border-radius:3cqw;overflow:hidden;background:linear-gradient(160deg,var(--a),var(--f) 130%)}
.scene i{position:absolute;border-radius:50%}
.scene i:nth-child(1){width:46%;aspect-ratio:1;right:12%;top:12%;background:#fff5d6;opacity:.85}
.scene i:nth-child(2){width:120%;height:65%;left:-45%;bottom:-30%;background:var(--e);opacity:.55}
.scene i:nth-child(3){width:110%;height:55%;right:-40%;bottom:-30%;background:var(--f);opacity:.9}

.tel{width:min(270px,100%);aspect-ratio:9/18.5;background:#05060a;border:1px solid #ffffff30;border-radius:36px;padding:9px;box-shadow:0 40px 70px -30px #000;container-type:inline-size}
.tel-ecran{height:100%;border-radius:28px;background:var(--f);color:var(--e);padding:7cqw;display:flex;flex-direction:column;gap:3cqw;overflow:hidden}
.tel .d-mast{font-size:9cqw}.tel .d-titre{font-size:7.6cqw}
.tel-grille{display:grid;grid-template-columns:repeat(4,1fr);gap:2cqw}.tel-grille i{aspect-ratio:1;border-radius:2cqw;background:linear-gradient(140deg,#d9b46a,#6d4b1c)}
.tel-champ{border:1px solid #0002;border-radius:3cqw;padding:2cqw 4cqw;font-size:4.6cqw;opacity:.7}
.tel-bouton{background:#14532d;color:#fff;text-align:center;border-radius:99px;padding:3cqw;font-weight:700;font-size:5.4cqw}

.g-courbe{display:block;width:100%;height:100%;color:inherit}
.g-courbe polyline{stroke-dasharray:1;animation:trace 2.6s ease-out both;vector-effect:non-scaling-stroke}
.anime [data-reveal] .g-courbe polyline,.anime [data-reveal] .g-barres i{animation-play-state:paused}
.anime [data-reveal].vu .g-courbe polyline,.anime [data-reveal].vu .g-barres i{animation-play-state:running}
.g-barres{display:flex;align-items:flex-end;gap:6%;width:100%;height:100%}
.g-barres i{flex:1;background:currentColor;border-radius:3px 3px 0 0;transform-origin:bottom;animation:pousse 1.1s cubic-bezier(.2,.7,.2,1) both}
.g-anneau{display:block;width:100%;max-height:100%}

.galerie{padding:30px 0;background:#07080c;border-block:1px solid #ffffff12}
.defile{overflow:hidden;padding:12px 0}
.piste{display:flex;width:max-content;animation:glisse 55s linear infinite}.piste.inverse{animation-direction:reverse}
.defile:hover .piste{animation-play-state:paused}
.serie{display:flex;gap:22px;padding-right:22px;align-items:center}.serie>.doc{width:clamp(160px,18vw,230px);flex:none}
.mention{text-align:center;font-size:12px;opacity:.5;margin-top:8px}

.bloc{padding:clamp(70px,9vw,130px) clamp(20px,4vw,48px)}
.bloc.clair{background:var(--papier);color:var(--encre)}.clair em,.clair .sur{color:#8d6a1f}
.large-max{max-width:1180px;margin:0 auto}
.deux{display:grid;grid-template-columns:1fr 1fr;gap:clamp(30px,6vw,90px);align-items:center}
.deux+.deux{margin-top:110px}.envers>:first-child{order:2}
.deux>*{min-width:0}
.mutation{display:grid;grid-template-columns:1fr auto 1.1fr;gap:16px;align-items:center}
.brut{display:grid;gap:10px;background:#fff;padding:20px;border-radius:8px;box-shadow:0 20px 40px -26px #0008}
.brut i{height:5px;border-radius:5px;background:#18150e30}.brut i:nth-child(3n){width:65%}
.fleche{font-size:30px;color:#8d6a1f;animation:pointe 1.4s ease-in-out infinite alternate}
.graphes{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:70px;color:#8d6a1f}
.cadre{height:170px;background:#fff;border-radius:14px;padding:22px;box-shadow:0 24px 44px -30px #0007;display:flex;align-items:center;justify-content:center}
.ny figcaption{text-align:center;margin-top:12px;color:var(--encre);font:700 17px var(--serif)}
.schema{gap:5px;font-size:12px}.schema b{border:1.5px solid;border-radius:8px;padding:8px;color:var(--encre)}
.puces{list-style:none;margin-top:20px}.puces li{padding:13px 0;border-bottom:1px solid #ffffff1c}.puces li:before{content:"✦";color:var(--or);margin-right:12px}
.ny .centre>.tel{margin:0 auto}
.tableau{background:linear-gradient(160deg,#171a26,#10121a);border:1px solid #ffffff1c;border-radius:22px;padding:clamp(16px,3vw,28px);box-shadow:0 40px 70px -40px #000;color:var(--or)}
.tb-tete{display:flex;justify-content:space-between;color:var(--papier);gap:8px}.tb-tete span{font-size:11px;border:1px solid #ffffff30;border-radius:99px;padding:2px 10px;height:fit-content}
.tb-chiffres{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:18px 0}
.tb-chiffres div{background:#ffffff0a;border-radius:10px;padding:10px}.tb-chiffres small{display:block;color:#aaa49a;font-size:11px}.tb-chiffres strong{color:var(--papier);font-size:clamp(13px,1.6vw,19px)}
.tb-graphe{height:130px;margin-bottom:18px}.tableau>.g-courbe{height:70px}

.plans{display:grid;grid-template-columns:1fr 1fr;gap:26px;max-width:900px;margin:46px auto 0;align-items:start}
.plan{position:relative;background:#fff;color:var(--encre);border:1px solid #0000001a;border-radius:24px;padding:36px 30px;display:flex;flex-direction:column;box-shadow:0 34px 60px -44px #0009}
.plan.phare{background:var(--encre);color:var(--papier);border-color:var(--or)}.plan.phare .credits{color:var(--or)}
.ruban{position:absolute;top:-13px;right:24px;background:var(--or);color:#17130a;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;padding:5px 14px;border-radius:99px}
.plan h3{font-size:26px}.prix{font:700 clamp(46px,6vw,66px)/1.1 var(--serif);margin-top:10px}.prix small{font:600 15px var(--sans)}
.credits{font-weight:700;color:#8d6a1f}.plan ul{list-style:none;margin:20px 0 28px}
.plan li{padding:10px 0 10px 26px;border-bottom:1px solid #8884;position:relative;font-size:15px}.plan li:before{content:"✓";position:absolute;left:0;color:var(--or)}
.plan .btn{text-align:center}
.avis{max-width:900px;margin:26px auto 0;text-align:center;font-size:14px;border:1px dashed #8d6a1f;border-radius:12px;padding:14px}

.etapes{list-style:none;counter-reset:e;display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:40px}
.etapes li{counter-increment:e;border:1px solid #ffffff1c;border-radius:18px;padding:26px}
.etapes li:before{content:"0" counter(e);font:italic 700 40px var(--serif);color:var(--or)}.etapes h3{font-size:20px;margin:10px 0}.etapes p{opacity:.7;font-size:15px}
.ruban-metiers{margin:70px calc(-1 * clamp(20px,4vw,48px))}.metier{font:italic 400 clamp(26px,4vw,48px) var(--serif);color:#ffffff66;white-space:nowrap}
.faq{max-width:760px}.faq details{border-bottom:1px solid #ffffff22;padding:20px 0}.faq summary{cursor:pointer;font:700 19px var(--serif)}.faq p{opacity:.72;margin-top:10px}
.final{text-align:center;padding:130px 20px;overflow:hidden}.final h2{font-size:clamp(40px,7vw,92px);margin-bottom:34px}.final .btn{position:relative}
.pied{border-top:1px solid #ffffff18;padding:40px 20px;text-align:center}.pied p{font-size:13px;opacity:.55;margin-top:10px}

.anime [data-reveal]{opacity:0;transform:translateY(34px);transition:opacity .8s,transform .8s cubic-bezier(.2,.7,.2,1)}
.anime [data-reveal].vu{opacity:1;transform:none}
@keyframes monte{from{opacity:0;transform:translateY(.6em) rotate(3deg)}}
@keyframes flotte{to{transform:translateY(-16px)}}
@keyframes halo{to{transform:translate(-5%,6%) scale(1.12)}}
@keyframes glisse{to{transform:translateX(-50%)}}
@keyframes trace{from{stroke-dashoffset:1}}
@keyframes pousse{from{transform:scaleY(0)}}
@keyframes pointe{to{transform:translateX(7px)}}

@media(max-width:900px){
  .barre nav{display:none}
  .hero,.deux,.plans{grid-template-columns:minmax(0,1fr)}
  .envers>:first-child{order:0}
  .hero{padding-top:44px}.collage{height:120cqw;max-height:620px;min-height:390px;container-type:normal}
  .graphes,.etapes{grid-template-columns:1fr 1fr}
  .collage{height:min(125vw,620px)}
}
@media(max-width:520px){.etapes{grid-template-columns:1fr}.mutation{grid-template-columns:1fr}.fleche{justify-self:center;rotate:90deg}.cadre{height:130px;padding:14px}.p4{width:96px}}
@media(prefers-reduced-motion:reduce){.ny *{animation:none!important;transition:none!important}html{scroll-behavior:auto}.piste{width:auto}.defile{overflow-x:auto}}
`;

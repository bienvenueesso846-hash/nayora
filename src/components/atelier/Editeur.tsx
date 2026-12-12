"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Doc, Obj } from "@/modules/studio/domain/document";
import { rendre } from "@/modules/studio/domain/document";
import { annuler, debut, deplacer, deplacerExtremite, modifiable, pousser, redimensionner, rectDe, retablir, retoucher, supprimable, supprimer, trouver, type Coin, type Historique } from "@/modules/studio/domain/edition";

const NOM_TYPE: Record<Obj["kind"], string> = { image: "Photo", text: "Texte", shape: "Forme", line: "Trait" };
const NOM_ROLE: Record<string, string> = { hero: "photo du produit", title: "titre", price: "prix", cta: "bouton d'action", label: "atout", brand: "marque", body: "texte", decor: "décor", panel: "panneau", scrim: "voile", leader: "ligne d'ancrage", ghost: "filigrane" };
const libelle = (o: Obj) => `${NOM_TYPE[o.kind]} · ${NOM_ROLE[o.role] ?? o.role}${o.kind === "text" ? ` « ${o.lines[0] ?? ""} »` : ""}`;

type Drag =
  | { mode: "move"; id: string; x: number; y: number; base: Doc }
  | { mode: "resize"; id: string; coin: Coin; base: Doc }
  | { mode: "bout"; id: string; bout: 1 | 2; base: Doc };

interface Props {
  doc: Doc;
  photoUrl: string;
  /** Appelé à chaque changement validé (fin de geste, saisie, annuler, rétablir). */
  onChange: (d: Doc) => void;
}

export function Editeur({ doc, photoUrl, onChange }: Props) {
  const [h, setH] = useState<Historique>(() => debut(doc));
  const [live, setLive] = useState<Doc | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const affiche = live ?? h.present;

  const valider = (d: Doc) => {
    const n = pousser(h, d);
    if (n !== h) { setH(n); onChange(n.present); }
  };
  const aller = (n: Historique) => { setH(n); setSel((s) => (s && trouver(n.present, s) ? s : null)); onChange(n.present); };

  const svg = useMemo(() => rendre(affiche, { [Object.keys(affiche.assets)[0] ?? ""]: photoUrl }), [affiche, photoUrl]);
  const objets = useMemo(() => affiche.layers.filter((l) => l.visible).flatMap((l) => l.objects), [affiche]);
  const o = sel ? trouver(affiche, sel) : undefined;
  const edit = !!o && modifiable(affiche, o.id);

  function pt(e: { clientX: number; clientY: number }) {
    const s = svgRef.current!, m = s.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function demarrer(e: React.PointerEvent, d: Drag) {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = d;
  }
  function bouger(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = pt(e);
    if (d.mode === "move") setLive(deplacer(d.base, d.id, p.x - d.x, p.y - d.y));
    else if (d.mode === "resize") setLive(redimensionner(d.base, d.id, d.coin, p.x, p.y, e.shiftKey));
    else setLive(deplacerExtremite(d.base, d.id, d.bout, p.x, p.y));
  }
  function finir() {
    if (!drag.current) return;
    drag.current = null;
    if (live) valider(live);
    setLive(null);
  }
  function touche(e: React.KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return aller(e.shiftKey ? retablir(h) : annuler(h)); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); return aller(retablir(h)); }
    if (!sel) return;
    const pas = e.shiftKey ? 10 : 1;
    const dir: Record<string, [number, number]> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
    if (dir[e.key]) { e.preventDefault(); valider(deplacer(h.present, sel, dir[e.key]![0], dir[e.key]![1])); }
    else if (e.key === "Delete" || e.key === "Backspace") { if ((e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "INPUT") return; e.preventDefault(); valider(supprimer(h.present, sel)); }
  }

  // Si le document change de l'extérieur (nouvelle composition), l'éditeur est remonté par sa clé.
  useEffect(() => { setLive(null); }, [h.present]);

  const R = o ? rectDe(o) : null;
  const rot = o && o.kind !== "line" && o.rot && R ? `rotate(${o.rot} ${o.kind === "text" ? o.box.x + o.box.w / 2 : o.box.x + o.box.w / 2} ${o.box.y + o.box.h / 2})` : undefined;
  // Poignées ramenées dans le canevas : un coin de photo pleine largeur resterait sinon hors de l'écran.
  const dans = (v: number, max: number) => Math.min(Math.max(v, 26), max - 26);
  const coins: [Coin, number, number][] = R ? [["nw", R.x, R.y], ["ne", R.x + R.w, R.y], ["sw", R.x, R.y + R.h], ["se", R.x + R.w, R.y + R.h]] : [];
  const W = affiche.canvas.w, H = affiche.canvas.h;

  return (
    <div className="editeur" onKeyDown={touche}>
      <div className="barre-edition" role="toolbar" aria-label="Édition">
        <button className="secondaire" disabled={!h.passe.length} onClick={() => aller(annuler(h))}>Annuler</button>
        <button className="secondaire" disabled={!h.futur.length} onClick={() => aller(retablir(h))}>Rétablir</button>
        <button className="secondaire" disabled={!o || !edit || !supprimable(o)} onClick={() => sel && valider(supprimer(h.present, sel))}>Supprimer</button>
        <span className="note">{h.passe.length} modification(s) · glisse un élément pour le déplacer, tire un coin pour le redimensionner</span>
      </div>
      <div className="toile" style={{ aspectRatio: `${W}/${H}` }}>
        <div className="rendu" dangerouslySetInnerHTML={{ __html: svg }} />
        <svg ref={svgRef} className="calque" viewBox={`0 0 ${W} ${H}`} tabIndex={0} aria-label="Zone d'édition du visuel" onPointerMove={bouger} onPointerUp={finir} onPointerCancel={finir} onPointerDown={() => setSel(null)}>
          {objets.map((x) => {
            const r = rectDe(x), pad = x.kind === "line" ? 14 : 0, rt = x.kind !== "line" && x.rot ? `rotate(${x.rot} ${x.box.x + x.box.w / 2} ${x.box.y + x.box.h / 2})` : undefined;
            if (x.kind === "line") return <line key={x.id} data-testid={`obj-${x.id}`} x1={x.x1} y1={x.y1} x2={x.x2} y2={x.y2} stroke="transparent" strokeWidth={28} style={{ cursor: "pointer" }} onPointerDown={(e) => { setSel(x.id); if (modifiable(h.present, x.id)) { const p = pt(e); demarrer(e, { mode: "move", id: x.id, x: p.x, y: p.y, base: h.present }); } else e.stopPropagation(); }} />;
            return <rect key={x.id} data-testid={`obj-${x.id}`} x={r.x - pad} y={r.y - pad} width={r.w} height={r.h} transform={rt} fill="transparent" style={{ cursor: modifiable(affiche, x.id) ? "move" : "default" }} onPointerDown={(e) => { setSel(x.id); if (modifiable(h.present, x.id)) { const p = pt(e); demarrer(e, { mode: "move", id: x.id, x: p.x, y: p.y, base: h.present }); } else e.stopPropagation(); }} />;
          })}
          {o && R && edit && o.kind !== "line" && (
            <g transform={rot} pointerEvents="none">
              <rect x={R.x} y={R.y} width={R.w} height={R.h} fill="none" stroke="#2f9cff" strokeWidth={4} strokeDasharray="14 8" />
            </g>
          )}
          {o && R && edit && o.kind !== "line" && (
            <g transform={rot}>
              {coins.map(([c, x, y]) => <circle key={c} data-testid={`poignee-${c}`} cx={o.rot ? x : dans(x, W)} cy={o.rot ? y : dans(y, H)} r={22} fill="#2f9cff" stroke="#fff" strokeWidth={4} style={{ cursor: `${c}-resize`, touchAction: "none" }} onPointerDown={(e) => demarrer(e, { mode: "resize", id: o.id, coin: c, base: h.present })} />)}
            </g>
          )}
          {o && edit && o.kind === "line" && ([1, 2] as const).map((b) => <circle key={b} data-testid={`bout-${b}`} cx={b === 1 ? o.x1 : o.x2} cy={b === 1 ? o.y1 : o.y2} r={22} fill="#2f9cff" stroke="#fff" strokeWidth={4} style={{ touchAction: "none" }} onPointerDown={(e) => demarrer(e, { mode: "bout", id: o.id, bout: b, base: h.present })} />)}
        </svg>
      </div>

      <label>Élément à modifier
        <select value={sel ?? ""} onChange={(e) => setSel(e.target.value || null)} data-testid="liste-objets">
          <option value="">— choisir —</option>
          {objets.filter((x) => x.role !== "scrim").map((x) => <option key={x.id} value={x.id}>{libelle(x)}</option>)}
        </select>
      </label>

      {o && !edit && <p className="note">Cet élément est verrouillé.</p>}
      {o && edit && (
        <div className="reglages">
          <h3>{libelle(o)}</h3>
          {o.kind === "text" && (
            <>
              <label>Texte
                <textarea data-testid="champ-texte" rows={Math.max(2, o.lines.length)} value={o.lines.join("\n")} onChange={(e) => valider(retoucher(h.present, o.id, { lignes: e.target.value.split("\n") }))} />
              </label>
              {o.bind === "brief.prix" && <p className="note">Ce texte est lié au prix confirmé : s'il s'en écarte, l'export est bloqué.</p>}
              <div className="grille">
                <label>Taille (px)<input type="number" inputMode="numeric" min={10} max={400} value={Math.round(o.font.size)} onChange={(e) => valider(retoucher(h.present, o.id, { taille: Number(e.target.value) || o.font.size }))} /></label>
                <label>Couleur<input type="color" value={o.font.fill} onChange={(e) => valider(retoucher(h.present, o.id, { couleur: e.target.value }))} /></label>
              </div>
              <label className="ligne"><input type="checkbox" checked={o.font.weight >= 700} onChange={(e) => valider(retoucher(h.present, o.id, { gras: e.target.checked }))} /> Gras</label>
            </>
          )}
          {(o.kind === "shape" || o.kind === "line") && (
            <label>Couleur<input type="color" value={o.kind === "line" ? o.stroke : /^#[0-9a-f]{6}$/i.test(o.fill) ? o.fill : "#000000"} onChange={(e) => valider(retoucher(h.present, o.id, { couleur: e.target.value }))} /></label>
          )}
          <label>Opacité<input type="range" min={5} max={100} value={Math.round((o.opacity ?? 1) * 100)} onChange={(e) => valider(retoucher(h.present, o.id, { opacite: Number(e.target.value) / 100 }))} /></label>
          {o.kind === "image" && <p className="note">Photo : les proportions sont toujours conservées, elle n'est jamais déformée.</p>}
        </div>
      )}
    </div>
  );
}

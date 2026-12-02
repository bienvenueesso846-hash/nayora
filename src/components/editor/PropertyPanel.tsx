"use client";

/**
 * Panneau de propriétés — édition de l'objet sélectionné.
 *
 * Contrainte d'architecture : Fabric est piloté impérativement, React ne
 * re-rend jamais le canvas. Ce panneau ne lit donc pas l'objet Fabric : il
 * reçoit un instantané (`SelectionStyle`) que l'éditeur rafraîchit à chaque
 * sélection ou modification, et remonte des intentions (`StylePatch`).
 * Le canvas reste la seule source de vérité pour la géométrie.
 *
 * Aucun contrôle n'est affiché s'il ne s'applique pas au type sélectionné :
 * une taille de police sur une image serait un mensonge d'interface.
 */

export type SelectionKind = "text" | "shape" | "image" | "other" | null;

export type TextAlign = "left" | "center" | "right" | "justify";

export interface SelectionStyle {
  readonly kind: SelectionKind;
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly opacity: number;
  readonly fontSize: number;
  readonly fontFamily: string;
  readonly textAlign: TextAlign;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly angle: number;
  readonly locked: boolean;
}

export type StylePatch = Partial<Omit<SelectionStyle, "kind">>;

export const FONT_CHOICES = [
  { value: "Inter", label: "Inter" },
  { value: "Georgia", label: "Georgia" },
  { value: "Times New Roman", label: "Times" },
  { value: "Helvetica", label: "Helvetica" },
  { value: "Courier New", label: "Courier" },
] as const;

const KIND_LABEL: Record<Exclude<SelectionKind, null>, string> = {
  text: "Texte",
  shape: "Forme",
  image: "Image",
  other: "Objet",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-[0.6rem] text-paper-200/55">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded border border-white/15 bg-ink-950 px-2 py-1 text-caption text-paper-100 outline-none focus:border-brass-500/60 disabled:opacity-40";

export function PropertyPanel({
  selection,
  onChange,
  palette = [],
  fonts = [],
}: {
  selection: SelectionStyle | null;
  onChange: (patch: StylePatch) => void;
  /** Couleurs du brand kit, proposées comme pastilles. */
  palette?: readonly string[];
  /** Familles du brand kit ; à défaut, la liste générique. */
  fonts?: readonly string[];
}) {
  if (!selection || selection.kind === null) {
    return (
      <div>
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
          Propriétés
        </p>
        <p className="mt-2 text-[0.65rem] leading-relaxed text-paper-200/35">
          Sélectionnez un objet sur la page pour régler son apparence.
        </p>
      </div>
    );
  }

  const isText = selection.kind === "text";
  const canFill = selection.kind !== "image";
  const canStroke = selection.kind === "shape";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
          Propriétés
        </p>
        <span className="font-mono text-[0.5rem] uppercase tracking-[0.12em] text-brass-300">
          {KIND_LABEL[selection.kind]}
        </span>
      </div>

      <div className="mt-2 space-y-2.5">
        {canFill ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Remplissage">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(selection.fill) ? selection.fill : "#C6A15B"}
                onChange={(event) => onChange({ fill: event.target.value })}
                className="h-7 w-full cursor-pointer rounded border border-white/15 bg-ink-950"
                aria-label="Couleur de remplissage"
              />
            </Field>
            {canStroke ? (
              <Field label="Contour">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(selection.stroke) ? selection.stroke : "#C6A15B"}
                  onChange={(event) => onChange({ stroke: event.target.value })}
                  className="h-7 w-full cursor-pointer rounded border border-white/15 bg-ink-950"
                  aria-label="Couleur de contour"
                />
              </Field>
            ) : null}
          </div>
        ) : null}

        {palette.length > 0 && canFill ? (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Couleurs de la marque">
            {palette.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                aria-label={`Appliquer ${hex}`}
                onClick={() => onChange({ fill: hex })}
                style={{ backgroundColor: hex }}
                className={
                  selection.fill.toUpperCase() === hex.toUpperCase()
                    ? "h-5 w-5 rounded-full ring-2 ring-brass-300 ring-offset-1 ring-offset-ink-950"
                    : "h-5 w-5 rounded-full border border-white/25 hover:ring-1 hover:ring-white/40"
                }
              />
            ))}
          </div>
        ) : null}

        {canStroke ? (
          <Field label={`Épaisseur du contour · ${selection.strokeWidth} px`}>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={selection.strokeWidth}
              onChange={(event) => onChange({ strokeWidth: Number(event.target.value) })}
              className="w-full accent-brass-500"
            />
          </Field>
        ) : null}

        <Field label={`Opacité · ${Math.round(selection.opacity * 100)} %`}>
          <input
            type="range"
            min={5}
            max={100}
            step={1}
            value={Math.round(selection.opacity * 100)}
            onChange={(event) => onChange({ opacity: Number(event.target.value) / 100 })}
            className="w-full accent-brass-500"
          />
        </Field>

        {isText ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Police">
                <select
                  value={selection.fontFamily}
                  onChange={(event) => onChange({ fontFamily: event.target.value })}
                  className={inputClass}
                >
                  {(fonts.length > 0 ? fonts.map((family) => ({ value: family, label: family })) : FONT_CHOICES).map(
                    (font) => (
                      <option key={font.value} value={font.value}>
                        {font.label}
                      </option>
                    ),
                  )}
                </select>
              </Field>
              <Field label="Corps">
                <input
                  type="number"
                  min={6}
                  max={400}
                  value={selection.fontSize}
                  onChange={(event) => onChange({ fontSize: Number(event.target.value) })}
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid grid-cols-5 gap-1" role="group" aria-label="Style du texte">
              {(
                [
                  ["bold", "B", selection.bold],
                  ["italic", "I", selection.italic],
                ] as const
              ).map(([key, glyph, active]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ [key]: !active } as StylePatch)}
                  className={
                    active
                      ? "rounded border border-brass-500/60 bg-brass-500/20 py-1 text-[0.7rem] font-bold text-brass-200"
                      : "rounded border border-white/15 py-1 text-[0.7rem] text-paper-100 hover:bg-white/10"
                  }
                >
                  {glyph}
                </button>
              ))}
              {(["left", "center", "right"] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  aria-pressed={selection.textAlign === align}
                  aria-label={`Aligner ${align === "left" ? "à gauche" : align === "center" ? "au centre" : "à droite"}`}
                  onClick={() => onChange({ textAlign: align })}
                  className={
                    selection.textAlign === align
                      ? "rounded border border-brass-500/60 bg-brass-500/20 py-1 text-[0.65rem] text-brass-200"
                      : "rounded border border-white/15 py-1 text-[0.65rem] text-paper-100 hover:bg-white/10"
                  }
                >
                  {align === "left" ? "◧" : align === "center" ? "▣" : "◨"}
                </button>
              ))}
            </div>
          </>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Field label={`Rotation · ${Math.round(selection.angle)}°`}>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={Math.round(selection.angle)}
              onChange={(event) => onChange({ angle: Number(event.target.value) })}
              className="w-full accent-brass-500"
            />
          </Field>
          <div className="flex items-end">
            <button
              type="button"
              aria-pressed={selection.locked}
              onClick={() => onChange({ locked: !selection.locked })}
              className={
                selection.locked
                  ? "w-full rounded border border-brass-500/60 bg-brass-500/20 py-1.5 text-[0.65rem] text-brass-200"
                  : "w-full rounded border border-white/15 py-1.5 text-[0.65rem] text-paper-100 hover:bg-white/10"
              }
            >
              {selection.locked ? "Déverrouiller" : "Verrouiller"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

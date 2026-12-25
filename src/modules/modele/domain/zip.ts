import { inflateRawSync } from "node:zlib";

/** Lecture minimale d'un fichier ZIP (stockage simple ou deflate), sans dépendance. */
export interface EntreeZip {
  readonly nom: string;
  readonly donnees: Buffer;
}

export class ZipInvalide extends Error {
  constructor(readonly raison: "fin_introuvable" | "trop_d_entrees" | "trop_gros" | "corrompu" | "chiffre" | "methode") {
    super(`zip invalide : ${raison}`);
  }
}

export interface LimitesZip {
  readonly maxEntrees: number;
  /** Total décompressé maximal, en octets (protège d'une archive piégée). */
  readonly maxTotal: number;
}

const LIMITES: LimitesZip = { maxEntrees: 60, maxTotal: 25 * 1024 * 1024 };

export function lireZip(buf: Buffer, limites: LimitesZip = LIMITES): EntreeZip[] {
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new ZipInvalide("fin_introuvable");
  const total = buf.readUInt16LE(fin + 10);
  let p = buf.readUInt32LE(fin + 16);
  if (total > limites.maxEntrees) throw new ZipInvalide("trop_d_entrees");

  const sortie: EntreeZip[] = [];
  let somme = 0;
  for (let n = 0; n < total; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new ZipInvalide("corrompu");
    const drapeaux = buf.readUInt16LE(p + 8);
    const methode = buf.readUInt16LE(p + 10);
    const taillePack = buf.readUInt32LE(p + 20);
    const tailleBrute = buf.readUInt32LE(p + 24);
    const lNom = buf.readUInt16LE(p + 28);
    const lExtra = buf.readUInt16LE(p + 30);
    const lCom = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    if (p + 46 + lNom > buf.length) throw new ZipInvalide("corrompu");
    const nom = buf.toString("utf8", p + 46, p + 46 + lNom);
    p += 46 + lNom + lExtra + lCom;
    if (nom.endsWith("/")) continue;
    if (drapeaux & 1) throw new ZipInvalide("chiffre");
    somme += tailleBrute;
    if (somme > limites.maxTotal) throw new ZipInvalide("trop_gros");
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new ZipInvalide("corrompu");
    const debut = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    if (debut + taillePack > buf.length) throw new ZipInvalide("corrompu");
    const brut = buf.subarray(debut, debut + taillePack);
    let donnees: Buffer;
    if (methode === 0) donnees = Buffer.from(brut);
    else if (methode === 8) {
      try {
        donnees = inflateRawSync(brut, { maxOutputLength: tailleBrute + 1 });
      } catch {
        throw new ZipInvalide("corrompu");
      }
    } else throw new ZipInvalide("methode");
    if (donnees.length !== tailleBrute) throw new ZipInvalide("corrompu");
    sortie.push({ nom, donnees });
  }
  return sortie;
}

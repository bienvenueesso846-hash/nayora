import { deflateRawSync, inflateRawSync } from "node:zlib";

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

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = (TABLE_CRC[(c ^ (b[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Écrit un ZIP (deflate, noms en UTF-8), sans dépendance. */
export function ecrireZip(entrees: readonly EntreeZip[]): Buffer {
  const locaux: Buffer[] = [];
  const centraux: Buffer[] = [];
  let decalage = 0;
  for (const e of entrees) {
    const nom = Buffer.from(e.nom, "utf8");
    const pack = deflateRawSync(e.donnees);
    const crc = crc32(e.donnees);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0);
    l.writeUInt16LE(20, 4);
    l.writeUInt16LE(0x0800, 6);
    l.writeUInt16LE(8, 8);
    l.writeUInt32LE(crc, 14);
    l.writeUInt32LE(pack.length, 18);
    l.writeUInt32LE(e.donnees.length, 22);
    l.writeUInt16LE(nom.length, 26);
    locaux.push(l, nom, pack);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(pack.length, 20);
    c.writeUInt32LE(e.donnees.length, 24);
    c.writeUInt16LE(nom.length, 28);
    c.writeUInt32LE(decalage, 42);
    centraux.push(c, nom);
    decalage += 30 + nom.length + pack.length;
  }
  const centre = Buffer.concat(centraux);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(entrees.length, 8);
  fin.writeUInt16LE(entrees.length, 10);
  fin.writeUInt32LE(centre.length, 12);
  fin.writeUInt32LE(decalage, 16);
  return Buffer.concat([...locaux, centre, fin]);
}

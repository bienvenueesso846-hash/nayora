/**
 * Encodage BlurHash (algorithme de Wolt, spécification publique).
 *
 * Un BlurHash est une chaîne d'une trentaine de caractères qui résume une image
 * en quelques coefficients de fréquence. Le lecteur l'affiche pendant que le
 * fichier se charge : plus de rectangle gris, et pas de saut de mise en page
 * puisque les dimensions sont connues séparément.
 *
 * On n'implémente que l'encodage : le décodage vit dans le navigateur, où il
 * n'a pas besoin de `sharp`. Ajouter une dépendance pour vingt-huit caractères
 * aurait été disproportionné — l'algorithme tient en une page.
 *
 * Contrat d'entrée : pixels **RGB** (3 canaux, 8 bits), pas RGBA. Un canal
 * alpha inclus décalerait chaque composante et produirait une bouillie colorée.
 */

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";

export interface RgbImage {
  /** Largeur en pixels. */
  readonly width: number;
  /** Hauteur en pixels. */
  readonly height: number;
  /** Données RGB entrelacées, 3 octets par pixel. */
  readonly data: Uint8Array;
}

export class BlurhashError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlurhashError";
  }
}

function encode83(value: number, length: number): string {
  if (!Number.isInteger(value) || value < 0) {
    throw new BlurhashError(`valeur entière positive attendue, reçu ${value}`);
  }
  let result = "";
  for (let i = 1; i <= length; i += 1) {
    const digit = (Math.floor(value) / 83 ** (length - i)) % 83;
    result += ALPHABET[Math.floor(digit)];
  }
  return result;
}

/** sRGB → linear : la DCT doit travailler sur de la lumière, pas sur du code. */
function srgbToLinear(value: number): number {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(value: number): number {
  const v = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
}

function signPow(value: number, exp: number): number {
  return Math.sign(value) * Math.abs(value) ** exp;
}

/**
 * @param componentsX composantes horizontales (1 à 9)
 * @param componentsY composantes verticales (1 à 9)
 * @returns 28 caractères pour 4×3, la valeur recommandée par la spécification.
 */
export function encodeBlurhash(image: RgbImage, componentsX = 4, componentsY = 3): string {
  if (componentsX < 1 || componentsX > 9 || componentsY < 1 || componentsY > 9) {
    throw new BlurhashError("composantes hors bornes (1 à 9)");
  }
  if (image.data.length !== image.width * image.height * 3) {
    throw new BlurhashError(
      `buffer incohérent : ${image.data.length} octets pour ${image.width}×${image.height} RGB`,
    );
  }

  // Base de la DCT : cos(π · c · (x + 0,5) / taille).
  //
  // Le diviseur est la TAILLE DE L'IMAGE, pas le nombre de composantes. Avec
  // `componentsX` au dénominateur, une image parfaitement unie produisait des
  // composantes alternatives non nulles — un dégradé fantôme que le lecteur
  // aurait affiché.
  const cosX: number[][] = [];
  for (let cx = 0; cx < componentsX; cx += 1) {
    const row: number[] = [];
    for (let x = 0; x < image.width; x += 1) {
      row.push(Math.cos((Math.PI * cx * (x + 0.5)) / image.width));
    }
    cosX.push(row);
  }

  const cosY: number[][] = [];
  for (let cy = 0; cy < componentsY; cy += 1) {
    const row: number[] = [];
    for (let y = 0; y < image.height; y += 1) {
      row.push(Math.cos((Math.PI * cy * (y + 0.5)) / image.height));
    }
    cosY.push(row);
  }

  const coefficients: number[][] = Array.from({ length: componentsX * componentsY }, () => [0, 0, 0]);

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const index = (y * image.width + x) * 3;
      const r = srgbToLinear(image.data[index] ?? 0);
      const g = srgbToLinear(image.data[index + 1] ?? 0);
      const b = srgbToLinear(image.data[index + 2] ?? 0);

      for (let cy = 0; cy < componentsY; cy += 1) {
        for (let cx = 0; cx < componentsX; cx += 1) {
          const weight = (cosY[cy]?.[y] ?? 0) * (cosX[cx]?.[x] ?? 0);
          const target = coefficients[cy * componentsX + cx];
          if (!target) continue;
          target[0] = (target[0] ?? 0) + weight * r;
          target[1] = (target[1] ?? 0) + weight * g;
          target[2] = (target[2] ?? 0) + weight * b;
        }
      }
    }
  }

  const normalisation = 1 / (image.width * image.height);
  for (const coefficient of coefficients) {
    coefficient[0] = (coefficient[0] ?? 0) * normalisation;
    coefficient[1] = (coefficient[1] ?? 0) * normalisation;
    coefficient[2] = (coefficient[2] ?? 0) * normalisation;
  }

  let hash = encode83((componentsX - 1) + (componentsY - 1) * 9, 1);

  const maximumValue = Math.max(
    ...coefficients.slice(1).flatMap((coefficient) => coefficient.map(Math.abs)),
    0,
  );
  const quantised = Math.max(0, Math.min(82, Math.floor(maximumValue * 166 - 0.5)));
  hash += encode83(quantised, 1);

  const actualMaximum = (quantised + 1) / 166;
  const dc = coefficients[0] as number[];
  hash += encode83(linearToSrgb(dc[0] ?? 0) + (linearToSrgb(dc[1] ?? 0) << 8) + (linearToSrgb(dc[2] ?? 0) << 16), 4);

  for (let i = 1; i < coefficients.length; i += 1) {
    const coefficient = coefficients[i] as number[];
    const value =
      Math.floor(signPow(coefficient[0] ?? 0, 0.5) * actualMaximum * 9 + 9.5) +
      Math.floor(signPow(coefficient[1] ?? 0, 0.5) * actualMaximum * 9 + 9.5) * 19 +
      Math.floor(signPow(coefficient[2] ?? 0, 0.5) * actualMaximum * 9 + 9.5) * 19 * 19;
    hash += encode83(value, 2);
  }

  return hash;
}

/** Couleur moyenne approximative, utile pour un fond de remplacement. */
export function averageColor(image: RgbImage): string {
  let r = 0;
  let g = 0;
  let b = 0;
  const pixels = image.width * image.height;
  for (let i = 0; i < pixels; i += 1) {
    r += image.data[i * 3] ?? 0;
    g += image.data[i * 3 + 1] ?? 0;
    b += image.data[i * 3 + 2] ?? 0;
  }
  const hex = (value: number) => Math.round(value / pixels).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
}

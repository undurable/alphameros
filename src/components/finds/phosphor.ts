/**
 * A find drawn as amber points on a dark screen, like a 3D scan on an old
 * monitor. Every point belongs to a letter or to the object; when its part
 * fades, the point comes loose and falls. The shape is invented: only the text
 * is real.
 */
import { seeded } from '../../lib/seeded.ts';
import type { FindLevels } from '../../lib/finds/state.ts';

export const WIDTH = 880;
export const HEIGHT = 600;
/** Family of the letters cut on the object (src/styles/fonts.css). */
export const LETTER_FONT = "500 76px 'Fira Mono'";

/** Per point: x, y, z, light, part, and three random numbers. */
const FIELDS = 8;

export interface Cloud {
  points: Float32Array;
  letters: number;
}

/** Wrinkles and folds of a thin metal leaf. */
function relief(x: number, y: number): number {
  const foldX = Math.abs(Math.abs(x) - 135) < 7 ? 7 : 0;
  const foldY = Math.abs(y - 66) < 6 || Math.abs(y + 62) < 6 ? 5 : 0;
  return 7 * Math.sin(x * 0.013 + y * 0.006) + 5 * Math.sin(y * 0.021 - x * 0.008) - foldX - foldY;
}

/** `lines`: the words of each line, in capitals. Null when the browser has no canvas. */
export function buildLeaf(lines: string[][]): Cloud | null {
  const canvas = document.createElement('canvas');
  const cell = 120;
  canvas.width = canvas.height = cell;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return null;
  const random = seeded(7);
  const out: number[] = [];
  const letters = lines.flat().reduce((n, w) => n + Array.from(w).length, 0);
  const put = (x: number, y: number, light: number, part: number) =>
    out.push(x, y, relief(x, y), light, part, random(), random(), random());

  const step = 5;
  for (let y = -215; y <= 215; y += step) {
    const shift = (Math.round(y / step) & 1) * (step / 2);
    for (let x = -430 + shift; x <= 430; x += step) {
      const a = Math.atan2(y * 2, x);
      const edge =
        1 + 0.022 * Math.sin(a * 5 + 1) + 0.016 * Math.sin(a * 11) + 0.011 * Math.sin(a * 23 + 2);
      const q = Math.max(Math.abs(x) / 392, Math.abs(y) / 196) / edge;
      const tornCorner = x > 300 && y > 120 && x / 1.1 + y * 1.3 > 520;
      if (q > 1 || tornCorner) continue;
      const gx = (relief(x + 3, y) - relief(x - 3, y)) / 6;
      const gy = (relief(x, y + 3) - relief(x, y - 3)) / 6;
      put(x, y, Math.max(0.05, 0.17 - gx * 0.42 - gy * 0.5) + (q > 0.975 ? 0.26 : 0), letters);
    }
  }

  pen.font = `${LETTER_FONT}, monospace`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const gap = 0.55;
  let part = 0;
  lines.forEach((words, row) => {
    const count = words.reduce((n, w) => n + Array.from(w).length, 0) + (words.length - 1) * gap;
    const advance = Math.min(54, 700 / count);
    const top = (row - (lines.length - 1) / 2) * 124;
    let x = (-count * advance) / 2;
    for (const word of words) {
      for (const letter of Array.from(word)) {
        pen.clearRect(0, 0, cell, cell);
        pen.save();
        pen.translate(cell / 2, cell / 2);
        pen.scale(Math.min(1.08, advance / 46), 1.15);
        pen.fillText(letter, 0, 0);
        pen.restore();
        const { data } = pen.getImageData(0, 0, cell, cell);
        for (let py = 1; py < cell; py += 3)
          for (let px = 1; px < cell; px += 3)
            if ((data[(py * cell + px) * 4 + 3] ?? 0) > 110)
              put(x + advance / 2 + px - cell / 2, top + py - cell / 2, 0.93, part);
        x += advance;
        part++;
      }
      x += advance * gap;
    }
  });
  return { points: new Float32Array(out), letters };
}

/** Light to colour, from the dark screen through amber to almost white; ABGR, for a Uint32Array. */
function palette(strength: number): Uint32Array {
  return Uint32Array.from({ length: 256 }, (_, i) => {
    const v = i / 255;
    const mix = (dark: number, amber: number, white: number) =>
      Math.round(
        (v < 0.75
          ? dark + ((amber - dark) * v) / 0.75
          : amber + ((white - amber) * (v - 0.75)) / 0.25) * strength,
      );
    return (
      ((255 << 24) | (mix(8, 0, 120) << 16) | (mix(9, 176, 226) << 8) | mix(10, 255, 255)) >>> 0
    );
  });
}

/** Draws a cloud on a WIDTH × HEIGHT canvas, moving each part towards its level. */
export class PhosphorScreen {
  private readonly pen: CanvasRenderingContext2D;
  private readonly cloud: Cloud;
  private readonly light = new Float32Array(WIDTH * HEIGHT);
  private readonly image: ImageData;
  private readonly pixels: Uint32Array;
  private readonly line = palette(1);
  private readonly scanline = palette(0.72);
  private readonly now: Float32Array;
  private readonly goal: Float32Array;

  constructor(pen: CanvasRenderingContext2D, cloud: Cloud, from: FindLevels) {
    this.pen = pen;
    this.cloud = cloud;
    this.image = pen.createImageData(WIDTH, HEIGHT);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.now = Float32Array.from([...from.letters, from.body]);
    this.goal = this.now.slice();
  }

  setLevels(levels: FindLevels): void {
    this.goal.set([...levels.letters, levels.body]);
  }

  /** One frame at `time` ms, `elapsed` ms after the last one. */
  step(time: number, elapsed: number): void {
    const k = 1 - Math.exp(-elapsed / 420);
    for (let i = 0; i < this.now.length; i++)
      this.now[i] =
        (this.now[i] as number) + ((this.goal[i] as number) - (this.now[i] as number)) * k;
    this.draw(time, 0.6);
  }

  /** The final state at once, for those who prefer no motion. */
  still(): void {
    this.now.set(this.goal);
    this.draw(0, 0);
  }

  /** `glow`: how much of the last frame is still lit. */
  private draw(time: number, glow: number): void {
    const { light, pixels, now } = this;
    const { points, letters } = this.cloud;
    for (let i = 0; i < light.length; i++) light[i] = (light[i] as number) * glow;
    const dot = (x: number, y: number, v: number) => {
      const q = y * WIDTH + x;
      if ((light[q] as number) < v) light[q] = v;
    };

    const yaw = Math.sin(time / 4300) * 0.3;
    const pitch = 0.1 + Math.sin(time / 6100) * 0.07;
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    for (let i = 0; i < points.length; i += FIELDS) {
      const at = (field: number) => points[i + field] as number;
      const x = at(0);
      const y = at(1);
      const z = at(2);
      const part = at(4);
      const z0 = -x * sy + z * cy;
      const near = 1000 / (1000 - (y * sp + z0 * cp));
      let u = WIDTH / 2 + (x * cy + z * sy) * near;
      let v = 262 + (y * cp - z0 * sp) * near;
      let l = at(3) * (1 + (yaw * x) / 900);
      const fall = Math.min(1, Math.max(0, (1 - (now[part] as number) - at(5) * 0.8) / 0.2));
      if (fall > 0) {
        const e = fall * fall;
        u += (at(6) - 0.5) * 170 * e;
        v += (590 - at(7) ** 2.2 * 64 - v) * e;
        l += ((part < letters ? 0.34 : 0.13) - l) * e;
        l *= 1 - 0.25 * fall + 0.25 * fall * Math.sin(time / 500 + at(5) * 40);
      }
      const px = u | 0;
      const py = v | 0;
      if (px < 3 || py < 3 || px > WIDTH - 5 || py > HEIGHT - 5) continue;
      dot(px, py, l);
      dot(px + 1, py, l);
      dot(px, py + 1, l);
      dot(px + 1, py + 1, l);
      if (l > 0.5) {
        const halo = l * 0.34;
        for (let d = -2; d < 4; d++) {
          dot(px + d, py - 2, halo);
          dot(px + d, py + 3, halo);
          dot(px - 2, py + d, halo);
          dot(px + 3, py + d, halo);
        }
      }
    }

    for (let y = 0, q = 0; y < HEIGHT; y++) {
      const colours = y % 4 === 3 ? this.scanline : this.line;
      for (let x = 0; x < WIDTH; x++, q++)
        pixels[q] = colours[Math.min(255, ((light[q] as number) * 255) | 0)] as number;
    }
    this.pen.putImageData(this.image, 0, 0);
  }
}

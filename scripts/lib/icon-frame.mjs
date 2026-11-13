/**
 * Whether an item icon has its kind's frame baked into the picture. The game
 * art for most artifacts carries a red frame, for radiant items a gold one,
 * but some icons are bare art (the game lays the frame on top). Reads the
 * PNG (8-bit RGB or RGBA, not interlaced, as Data Dragon serves them) and
 * looks at a ring two pixels inside the edge: framed when most of it is
 * close to the frame colour. Pure: the caller passes the file's bytes.
 */
import { deflateSync, inflateSync } from "node:zlib";

/** @param {Uint8Array} bytes @returns {{ width: number, height: number, pixel: (x: number, y: number) => [number, number, number] }} */
export function readPng(bytes) {
  const buf = Buffer.from(bytes);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("not a PNG");
  let offset = 8;
  let width = 0, height = 0, channels = 0;
  const data = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const body = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const [depth, colour, , , interlace] = [body[8], body[9], body[10], body[11], body[12]];
      channels = { 2: 3, 6: 4 }[colour] ?? 0;
      if (depth !== 8 || !channels || interlace !== 0) throw new Error("unsupported PNG");
    } else if (type === "IDAT") data.push(body);
    else if (type === "IEND") break;
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? out[y * stride + i - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + i] : 0;
      const c = i >= channels && y > 0 ? out[(y - 1) * stride + i - channels] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      const add = [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
      out[y * stride + i] = (line[i] + add) & 0xff;
    }
  }
  return {
    width,
    height,
    pixel: (x, y) => {
      const i = y * stride + x * channels;
      return [out[i], out[i + 1], out[i + 2]];
    },
  };
}

/** The baked frame colours (their middle tone, sampled from the framed icons). */
export const FRAME_COLOURS = { artifact: [146, 51, 32], radiant: [221, 175, 52] };

/**
 * @param {Uint8Array} bytes the icon file
 * @param {[number, number, number]} colour the frame colour to look for
 */
export function hasBakedFrame(bytes, colour) {
  const { width, height, pixel } = readPng(bytes);
  const inset = Math.max(1, Math.round(width / 64));
  const ring = [];
  for (let x = inset; x < width - inset; x++) ring.push(pixel(x, inset), pixel(x, height - 1 - inset));
  for (let y = inset; y < height - inset; y++) ring.push(pixel(inset, y), pixel(width - 1 - inset, y));
  const near = ring.filter((p) => Math.hypot(p[0] - colour[0], p[1] - colour[1], p[2] - colour[2]) < 75).length;
  return near / ring.length > 0.6;
}

/** An RGBA PNG of `width` x `height` from `rgba` (4 bytes per pixel, rows top to bottom). */
export function writePng(width, height, rgba) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, body) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(type, 4, "ascii");
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), body])), 0);
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/**
 * The frame the game lays over a kind's icons, recovered from icons that have
 * it baked in: every pixel those pictures share (the same colour in nearly
 * all of them) belongs to the frame and keeps that colour; the rest is
 * clear. Uses the icons of the most common size (a few are smaller); null
 * with fewer than a handful of those.
 * @param {Uint8Array[]} framed icon files that have the frame baked in
 */
export function frameOverlay(framed, { minIcons = 5, agree = 0.9, tolerance = 12 } = {}) {
  const pictures = framed.map(readPng).filter((p) => p.width === p.height);
  const counts = new Map();
  for (const p of pictures) counts.set(p.width, (counts.get(p.width) ?? 0) + 1);
  const size = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const same = pictures.filter((p) => p.width === size);
  if (!size || same.length < minIcons) return null;
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const colours = same.map((p) => p.pixel(x, y));
      const median = [0, 1, 2].map((k) => colours.map((c) => c[k]).sort((a, b) => a - b)[colours.length >> 1]);
      const close = colours.filter((c) => Math.hypot(c[0] - median[0], c[1] - median[1], c[2] - median[2]) < tolerance).length;
      if (close / colours.length >= agree) rgba.set([...median, 255], (y * size + x) * 4);
    }
  }
  return { size, png: writePng(size, size, rgba) };
}

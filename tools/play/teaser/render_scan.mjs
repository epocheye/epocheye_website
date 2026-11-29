// A locked site's teaser picture: its point-cloud scan, drawn as dim glowing points on black, so
// the player can see something is there without seeing it clearly. No new data: it reads the scan
// the home page already ships (public/home/konark-points.bin, Int16 x, y, z, unit-normalised,
// y up).
//
//   node tools/play/teaser/render_scan.mjs <scan.bin> <out.webp> [yawDeg] [pitchDeg]
//
// Writes one 1200 x 750 WebP.

import { readFileSync } from "node:fs";
import sharp from "sharp";

const [, , src, out, yawArg = "-32", pitchArg = "14"] = process.argv;
if (!src || !out) {
	console.error("usage: render_scan.mjs <scan.bin> <out.webp> [yawDeg] [pitchDeg]");
	process.exit(1);
}

const W = 1200;
const H = 750;
const raw = readFileSync(src);
const cloud = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
const n = cloud.length / 3;

const yaw = (Number(yawArg) * Math.PI) / 180;
const pitch = (Number(pitchArg) * Math.PI) / 180;
const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];

// Rotate, then fit the cloud into the frame with a margin.
const pts = new Float32Array(n * 3);
let [minX, maxX, minY, maxY, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
for (let i = 0; i < n; i++) {
	const x = cloud[i * 3] / 32767, y = cloud[i * 3 + 1] / 32767, z = cloud[i * 3 + 2] / 32767;
	const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
	const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
	pts[i * 3] = x1;
	pts[i * 3 + 1] = y2;
	pts[i * 3 + 2] = z2;
	minX = Math.min(minX, x1); maxX = Math.max(maxX, x1);
	minY = Math.min(minY, y2); maxY = Math.max(maxY, y2);
	minZ = Math.min(minZ, z2); maxZ = Math.max(maxZ, z2);
}
const scale = Math.min((W * 0.78) / (maxX - minX), (H * 0.8) / (maxY - minY));
const ox = W / 2 - ((minX + maxX) / 2) * scale;
const oy = H * 0.52 + ((minY + maxY) / 2) * scale;

// Accumulate light: nearer points brighter, then a soft tone curve.
const acc = new Float32Array(W * H);
for (let i = 0; i < n; i++) {
	const px = Math.round(pts[i * 3] * scale + ox);
	const py = Math.round(oy - pts[i * 3 + 1] * scale);
	if (px < 0 || py < 0 || px >= W || py >= H) continue;
	const near = 0.45 + 0.55 * ((pts[i * 3 + 2] - minZ) / (maxZ - minZ || 1));
	acc[py * W + px] += near;
}
const gold = [255, 214, 140];
const rgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
	const v = 1 - Math.exp(-acc[i] * 0.9);
	// A darker band toward the bottom, as if the light falls off: the lower half stays hidden.
	const fall = 1 - 0.55 * Math.max(0, (Math.floor(i / W) / H - 0.45) / 0.55);
	for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, Math.round(gold[c] * v * fall));
}

const sharpPts = await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
const glow = await sharp(sharpPts).blur(9).linear(1.6, 0).png().toBuffer();
await sharp({ create: { width: W, height: H, channels: 3, background: { r: 8, g: 8, b: 8 } } })
	.composite([
		{ input: glow, blend: "screen" },
		{ input: sharpPts, blend: "screen" },
	])
	.webp({ quality: 80 })
	.toFile(out);
console.log(`${n} points -> ${out}`);

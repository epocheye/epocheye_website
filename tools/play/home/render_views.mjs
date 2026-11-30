// The /play page's pictures: flat views cut from a pack's own panorama faces, today and then, from
// exactly the same camera, so the two line up under the sliding line. Nothing is drawn or added.
//
//   node tools/play/home/render_views.mjs <views.json> <outDir>
//
// views.json: [{ name, pano: ".../pano/<node>", w, h, fov, yaw, pitch, quality? }]. fov is the
// horizontal angle in degrees; yaw 0 looks at the pz face, positive turns right. Each view writes
// <name>-today.webp and <name>-then.webp.

import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const [, , list, out] = process.argv;
if (!list || !out) {
	console.error("usage: render_views.mjs <views.json> <outDir>");
	process.exit(1);
}
mkdirSync(out, { recursive: true });
const FACES = ["px", "nx", "py", "ny", "pz", "nz"];
const DEG = Math.PI / 180;

async function load(dir) {
	const set = {};
	for (const f of FACES) {
		const { data, info } = await sharp(join(dir, `${f}.webp`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
		set[f] = { data, n: info.width };
	}
	return set;
}

// Which face a ray hits and where on it, -1 to 1 right and down.
function hit(x, y, z) {
	const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
	if (az >= ax && az >= ay) return z > 0 ? ["pz", x / az, -y / az] : ["nz", -x / az, -y / az];
	if (ax >= ay) return x > 0 ? ["px", -z / ax, -y / ax] : ["nx", z / ax, -y / ax];
	return y > 0 ? ["py", x / ay, z / ay] : ["ny", x / ay, -z / ay];
}

function sample({ data, n }, u, v, px, at) {
	const fx = Math.min(n - 1, Math.max(0, ((u + 1) / 2) * n - 0.5));
	const fy = Math.min(n - 1, Math.max(0, ((v + 1) / 2) * n - 0.5));
	const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(n - 1, x0 + 1), y1 = Math.min(n - 1, y0 + 1);
	const tx = fx - x0, ty = fy - y0;
	for (let c = 0; c < 3; c++) {
		const a = data[(y0 * n + x0) * 3 + c], b = data[(y0 * n + x1) * 3 + c];
		const d = data[(y1 * n + x0) * 3 + c], e = data[(y1 * n + x1) * 3 + c];
		px[at + c] = Math.round((a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty);
	}
}

for (const v of JSON.parse(readFileSync(list, "utf8"))) {
	for (const [state, label] of [["now", "today"], ["then", "then"]]) {
		const set = await load(join(v.pano, state, "2048"));
		const t = Math.tan((v.fov * DEG) / 2);
		const [cy, sy, cp, sp] = [Math.cos(v.yaw * DEG), Math.sin(v.yaw * DEG), Math.cos(v.pitch * DEG), Math.sin(v.pitch * DEG)];
		const px = Buffer.alloc(v.w * v.h * 3);
		for (let j = 0; j < v.h; j++) {
			for (let i = 0; i < v.w; i++) {
				const x = ((i + 0.5) / v.w * 2 - 1) * t;
				const y = (1 - (j + 0.5) / v.h * 2) * t * (v.h / v.w);
				const y1 = y * cp + sp, z1 = cp - y * sp; // pitch, then yaw
				const [f, a, b] = hit(x * cy + z1 * sy, y1, -x * sy + z1 * cy);
				sample(set[f], a, b, px, (j * v.w + i) * 3);
			}
		}
		await sharp(px, { raw: { width: v.w, height: v.h, channels: 3 } }).webp({ quality: v.quality || 80 }).toFile(join(out, `${v.name}-${label}.webp`));
	}
	console.log(v.name);
}

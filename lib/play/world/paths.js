// Today's garden paths, drawn sharp over the baked ground. The ground atlas holds them at about
// five pixels a metre, so their edges blur into the lawn. Each strip here is a flat piece laid
// exactly where the bake has it, with its own fine tile made in code, so nothing extra downloads.

import * as THREE from "three";
import { createBakedMaterial } from "@/lib/play/world/bakedMaterial";

// The tile's colours are measured from the bake, so the sharp layer matches the light around it.
const KINDS = {
	laterite: { base: [152, 99, 61], joint: [92, 58, 36], block: [0.42, 0.21], tile_m: 1.68, spread: 14 },
	stone: { base: [160, 151, 131], joint: [112, 104, 90], block: [0.84, 0.56], tile_m: 1.68, spread: 9 },
};
const PX = 448; // pixels per tile side: about 270 a metre

function seeded(seed) {
	let s = seed;
	return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Blocks in running bond, each a slightly different shade, with fine grain and crisp joints.
function makeTile(kind) {
	const k = KINDS[kind];
	const c = document.createElement("canvas");
	c.width = c.height = PX;
	const g = c.getContext("2d");
	const rnd = seeded(kind === "stone" ? 977 : 4211);
	const m = PX / k.tile_m;
	const [bw, bh] = [k.block[0] * m, k.block[1] * m];
	g.fillStyle = `rgb(${k.joint.join(",")})`;
	g.fillRect(0, 0, PX, PX);
	const joint = Math.max(2, Math.round(0.012 * m));
	const rows = Math.round(PX / bh);
	for (let r = 0; r < rows; r++) {
		const off = r % 2 ? bw / 2 : 0;
		for (let x = -bw; x < PX + bw; x += bw) {
			const d = (rnd() - 0.5) * 2 * k.spread;
			const [cr, cg, cb] = k.base.map((v) => Math.round(Math.min(255, Math.max(0, v + d))));
			g.fillStyle = `rgb(${cr},${cg},${cb})`;
			const x0 = Math.round(x + off), y0 = Math.round(r * bh);
			g.fillRect(x0 + joint / 2, y0 + joint / 2, Math.round(bw) - joint, Math.round(bh) - joint);
		}
	}
	// Fine grain, so a block up close is not a flat colour.
	const img = g.getImageData(0, 0, PX, PX);
	for (let i = 0; i < img.data.length; i += 4) {
		const n = (rnd() - 0.5) * 18;
		img.data[i] += n;
		img.data[i + 1] += n;
		img.data[i + 2] += n;
	}
	g.putImageData(img, 0, 0);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.anisotropy = 8;
	return { texture: t, tile: k.tile_m };
}

// paths: [{ kind, rect: [x0, y0, x1, y1] (Blender metres), along: "x" | "y" }], drawn in order.
export function buildPaths(paths, uniforms, groundY, anisotropy) {
	const group = new THREE.Group();
	const tiles = {};
	paths.forEach((p, i) => {
		const tile = (tiles[p.kind] ??= makeTile(p.kind));
		tile.texture.anisotropy = anisotropy;
		const [x0, y0, x1, y1] = p.rect;
		const w = x1 - x0, d = y1 - y0;
		const geo = new THREE.PlaneGeometry(w, d);
		geo.rotateX(-Math.PI / 2);
		geo.translate((x0 + x1) / 2, 0, -(y0 + y1) / 2);
		// Texture runs along the path, in world metres, so neighbouring strips line up.
		const pos = geo.attributes.position, uv = geo.attributes.uv;
		for (let v = 0; v < pos.count; v++) {
			const wx = pos.getX(v), wy = -pos.getZ(v);
			const [a, b] = p.along === "x" ? [wx, wy] : [wy, wx];
			uv.setXY(v, a / tile.tile, b / tile.tile);
		}
		geo.setAttribute("_class", new THREE.BufferAttribute(new Float32Array(pos.count), 1));
		const mat = createBakedMaterial(uniforms, { now: tile.texture, mode: "now" });
		mat.polygonOffset = true;
		mat.polygonOffsetFactor = -2;
		mat.polygonOffsetUnits = -2 - i;
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.y = groundY + 0.022 + i * 0.001;
		mesh.renderOrder = 1;
		group.add(mesh);
	});
	return group;
}

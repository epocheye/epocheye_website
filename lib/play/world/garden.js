// Today's garden in three dimensions: the two clipped hedges along the walk and the ten raised
// beds beside it. The palace file has them (TSP_OFF_present_state), but the ground bake looks at
// them from straight above, so in the world they lay flat. Each is a box here, with a leaf tile
// made in code, so nothing extra downloads.

import * as THREE from "three";
import { createBakedMaterial } from "@/lib/play/world/bakedMaterial";

const PX = 256; // pixels per tile side
const TILE_M = 0.6; // metres per tile

function seeded(seed) {
	let s = seed;
	return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Small overlapping leaves in a range of greens over dark gaps, wrapped so the tile repeats cleanly.
function leafTile(seed, light) {
	const c = document.createElement("canvas");
	c.width = c.height = PX;
	const g = c.getContext("2d");
	const rnd = seeded(seed);
	g.fillStyle = "rgb(30,44,22)";
	g.fillRect(0, 0, PX, PX);
	for (let i = 0; i < 2600; i++) {
		const x = rnd() * PX, y = rnd() * PX;
		const t = rnd();
		const r = Math.round((44 + t * 52) * light), gr = Math.round((70 + t * 70) * light), b = Math.round((28 + t * 30) * light);
		g.fillStyle = `rgb(${r},${gr},${b})`;
		const rx = 3 + rnd() * 4, ry = 1.6 + rnd() * 2, a = rnd() * Math.PI;
		for (const [dx, dy] of [[0, 0], [PX, 0], [-PX, 0], [0, PX], [0, -PX]]) {
			g.beginPath();
			g.ellipse(x + dx, y + dy, rx, ry, a, 0, Math.PI * 2);
			g.fill();
		}
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

// A box whose UVs are world metres on every face, so the leaves keep one size on long hedges.
function box(x0, y0, x1, y1, z0, z1) {
	const geo = new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0);
	geo.translate((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2);
	const pos = geo.attributes.position, nrm = geo.attributes.normal, uv = geo.attributes.uv;
	for (let v = 0; v < pos.count; v++) {
		const [px, py, pz] = [pos.getX(v), pos.getY(v), pos.getZ(v)];
		const [nx, ny] = [Math.abs(nrm.getX(v)), Math.abs(nrm.getY(v))];
		const [a, b] = ny > 0.5 ? [px, pz] : nx > 0.5 ? [pz, py] : [px, py];
		uv.setXY(v, a / TILE_M, b / TILE_M);
	}
	geo.setAttribute("_class", new THREE.BufferAttribute(new Float32Array(pos.count), 1));
	return geo;
}

// items: [{ kind: "hedge" | "bed", rect: [x0, y0, x1, y1], top }] in Blender metres; top is the
// height of the box's top (the ground is at groundY). Returns the group and the boxes for colliders.
export function buildGarden(items, uniforms, groundY, anisotropy) {
	const group = new THREE.Group();
	const tiles = { hedge: leafTile(3301, 1), bed: leafTile(5113, 1.12) };
	const mats = {};
	for (const [kind, tex] of Object.entries(tiles)) {
		tex.anisotropy = anisotropy;
		// BoxGeometry groups: +x, -x, +y (top), -y, +z, -z. Sides are in their own shade.
		const top = createBakedMaterial(uniforms, { now: tex, mode: "now", tint: [1, 1, 1] });
		const side = createBakedMaterial(uniforms, { now: tex, mode: "now", tint: [0.74, 0.76, 0.74] });
		mats[kind] = [side, side, top, side, side, side];
	}
	const solids = [];
	for (const it of items) {
		const [x0, y0, x1, y1] = it.rect;
		const h = Math.max(0.05, it.top - groundY);
		group.add(new THREE.Mesh(box(x0, y0, x1, y1, groundY, groundY + h), mats[it.kind] || mats.hedge));
		if (it.collide) solids.push({ x: (x0 + x1) / 2, z: -(y0 + y1) / 2, halfX: (x1 - x0) / 2, halfZ: (y1 - y0) / 2, height: h });
	}
	return { group, solids };
}

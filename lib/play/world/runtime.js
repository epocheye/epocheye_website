// The open-world runtime: loads a world.json, runs the player, people, rides, camera and era.
// Plain three.js and Rapier in a class, hosted by a React Three Fiber canvas. It has no
// site-specific code: everything it places comes from world.json and missions.json.

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLASS_IDS, createBakedMaterial, createDetailTexture, createWorldUniforms, RESOLVED_Y } from "@/lib/play/world/bakedMaterial";
import { allowsRoaming, eraProfile, pastEraOf } from "@/lib/play/world/missions";
import { buildGarden } from "@/lib/play/world/garden";
import { buildPaths } from "@/lib/play/world/paths";
import { buildDress } from "@/lib/play/world/props";
import { CellStreamer, createHoles, groundSkirt } from "@/lib/play/world/streaming";
import { insidePolygon, ReachMask, TerrainMap } from "@/lib/play/world/terrain";
import { buildWater, inWater } from "@/lib/play/world/water";

const WALK = 1.4, RUN = 5.0;
const CART_SPEED = 3.6, CART_TURN = 0.9;
// A ride brakes this hard (m/s2) for anything ahead, so it slows before it stops.
const RIDE_BRAKE = 4.2;
// A ride comes to rest this far from a person in front of it, measured from its nose.
const RIDE_STOP_GAP = 1.6;
// Animal clips are updated only this near the player.
const RIDE_ANIM_RANGE = 70;
const INTERACT_RANGE = 3.0, RIDE_RANGE = 4.6, PLACE_RANGE = 12;
// Someone on a wall cannot be talked to from the ground under it.
const INTERACT_HEIGHT = 2.2;
// How far off a look target the view may be and still count as looking at it, in radians.
const LOOK_CONE = 0.27;
const ERA_SECONDS = 2.6, RESTORE_SECONDS = 3.4;
const GRAVITY = -16;
// The band above the ground a ride's footprint is tested in. Its base sits under the player's
// step height, so a ride cannot cross anything the player could not walk back over.
const RIDE_BASE = 0.4, RIDE_TOP = 1.85;
// The steepest ground a ride will take, as rise over run along its length.
const RIDE_MAX_SLOPE = 0.2;
// Higher than this above the ground, a person is on something built and the ground rules do not apply.
const ON_STRUCTURE = 1.4;
// After an era change or a move, the player is put on the nearest spot with this much room on every
// side, searched out to this far.
const SETTLE_ROOM = 1.2, SETTLE_REACH = 120, SETTLE_FRAMES = 2;
// How often the walkers are shared out among the routes nearest the player.
const ROUTE_SECONDS = 1.5;
// A walker this close to the player is not moved to another route, so nobody vanishes in view.
const ROUTE_KEEP = 45;
// No part of a ride comes within PERSON_CLEARANCE of a person's centre. Moves are tested against
// the larger gate at SWEEP_STEP spacing, so the footprint stays out between samples as well.
const PERSON_CLEARANCE = 0.5, SWEEP_STEP = 0.04;
// How close the player's centre comes to a parked animal's footprint.
const PLAYER_ROOM = 0.42;
const CLEARANCE_GATE = PERSON_CLEARANCE + SWEEP_STEP;
// How far off the gate a walker keeps while it walks round a ride.
const ROUND_OFFSET = 0.15;
// A figure's GLB records how fast its planted foot moves at clip speed 1 (scene extras, walk_speed).
// The clip plays at ground speed over that, inside the range of a believable step rate. A walker
// never goes faster than its top rate allows, so its feet do not skate.
const WALK_RATE_MIN = 0.7, WALK_RATE_MAX = 1.3;

// Skin that can sit under clothes is drawn slightly further from the camera (the _behind attribute),
// so a leg in stride never shows through a skirt, with no gap in the mesh.
const LAYER_METRES = 0.04;
function layeredFigure(material) {
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", "#include <common>\nattribute float _behind;")
			.replace(
				"#include <project_vertex>",
				`#include <project_vertex>
				{
					vec4 layered = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - _behind * ${LAYER_METRES.toFixed(3)}, mvPosition.w);
					gl_Position.z = layered.z / layered.w * gl_Position.w;
				}`,
			);
	};
	material.customProgramCacheKey = () => "layered-figure";
	return material;
}

// Blender metres (x, y) to the web's (x, z).
export const toScene = (p, y = 0) => new THREE.Vector3(p[0], y, -p[1]);

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Signed distance from a point to a ride's footprint at a pose: negative inside it.
const footprintDistance = (px, pz, x, z, heading, halfX, halfZ) => {
	const ox = px - x, oz = pz - z;
	const c = Math.cos(heading), s = Math.sin(heading);
	const u = Math.abs(ox * c - oz * s) - halfX, v = Math.abs(ox * s + oz * c) - halfZ;
	return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0);
};

const rideDistance = (px, pz, r) => footprintDistance(px, pz, r.group.position.x, r.group.position.z, r.heading, r.halfX, r.halfZ);

// The way out of a ride's footprint from a point, as a world (x, z) unit vector.
const footprintNormal = (px, pz, r) => {
	const ox = px - r.group.position.x, oz = pz - r.group.position.z;
	const c = Math.cos(r.heading), s = Math.sin(r.heading);
	const lx = ox * c - oz * s, lz = ox * s + oz * c;
	const u = Math.abs(lx) - r.halfX, v = Math.abs(lz) - r.halfZ;
	let nx = 0, nz = 0;
	if (u > 0 || v > 0) {
		nx = Math.max(u, 0) * (Math.sign(lx) || 1);
		nz = Math.max(v, 0) * (Math.sign(lz) || 1);
	} else if (u > v) nx = Math.sign(lx) || 1;
	else nz = Math.sign(lz) || 1;
	const len = Math.hypot(nx, nz);
	return [(nx * c + nz * s) / len, (-nx * s + nz * c) / len];
};

const SKY_FRAG = /* glsl */ `
precision highp float;
uniform float uEra, uMute; uniform vec3 uSun; varying vec3 vDir;
void main() {
	vec3 d = normalize(vDir);
	float h = clamp(d.y, -0.05, 1.0);
	// Clean bands, no pink wash: gold at the horizon into a clear blue in the past, a plain blue today.
	vec3 thenSky = mix(vec3(1.0, 0.68, 0.36), mix(vec3(0.42, 0.60, 0.84), vec3(0.14, 0.30, 0.62), smoothstep(0.18, 0.7, h)), smoothstep(0.0, 0.2, h));
	vec3 nowSky = mix(vec3(0.70, 0.80, 0.88), vec3(0.22, 0.48, 0.80), smoothstep(0.0, 0.5, h));
	vec3 c = mix(nowSky, thenSky, uEra);
	float s = max(dot(d, uSun), 0.0);
	c += mix(vec3(0.0), vec3(1.0, 0.62, 0.28) * (pow(s, 7.0) * 0.5 + pow(s, 90.0) * 0.9) + vec3(1.0, 0.92, 0.75) * smoothstep(0.9993, 0.9997, s) * 2.4, uEra);
	c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.03, 1.0, 0.94), uMute * 0.72);
	gl_FragColor = vec4(c, 1.0);
	#include <colorspace_fragment>
}`;

export class WorldRuntime {
	constructor({ world, missions, base, preset, callbacks = {} }) {
		this.world = world;
		this.missions = missions;
		this.base = base;
		this.preset = preset;
		this.cb = callbacks;
		this.root = new THREE.Group();
		this.uniforms = createWorldUniforms();
		if (this.world?.sun) this.uniforms.uSunDir.value.set(...this.world.sun).normalize();
		this.groundY = world.ground_y;
		this.people = [];
		this.storyNpcs = new Map();
		this.rides = new Map();
		this.records = new Map();
		this.terrain = new TerrainMap();
		this.reach = world.reach ? new ReachMask(world.reach) : null;
		this.ringHoles = createHoles();
		this.baseHoles = createHoles();
		this.eraColliders = { then: new Set(), now: new Set() };
		this.streamer = new CellStreamer(this);
		this.routes = [];
		this.routeTimer = 0;
		this.riding = null;
		this.holds = new Set(); // named reasons the player is held still
		this.visited = new Set();
		this.pastEra = pastEraOf(missions);
		this.objective = null;
		this.yaw = 0;
		this.pitch = -0.12;
		this.camDist = 4.4;
		this.velY = 0;
		this.speed = 0;
		this.facing = 0;
		this.eraMix = 0;
		this.muteMix = 0;
		this.eraAnim = null;
		this.restoreAnim = null;
		this.missionId = null;
		this.covered = false; // a panorama is in front of the world
		this.stagings = [];
		this.time = 0;
		this.pos = new THREE.Vector3();
		this._v = new THREE.Vector3();
		this._w = new THREE.Vector3();
		this.prompt = null;
		this.ready = false;
	}

	url(path) {
		return `${this.base}/${path}`;
	}

	// Once only: React runs effects twice in development.
	loadOnce(renderer, onProgress) {
		this._loading ??= this.load(renderer, onProgress);
		return this._loading;
	}

	attachOnce(world, R) {
		if (this.phys === world) return;
		this.attachPhysics(world, R);
	}

	// A script, choice, era shift or restoration holds the player still. Each names its own hold,
	// so one ending never frees the player while another is still running.
	hold(reason, on) {
		if (on) this.holds.add(reason);
		else this.holds.delete(reason);
	}

	get blocked() {
		return this.holds.size > 0;
	}

	isPast(era) {
		return eraProfile(this.missions, era).past;
	}

	async load(renderer, onProgress = () => {}) {
		const ktx = new KTX2Loader().setTranscoderPath("/virtual/basis/").detectSupport(renderer);
		this.ktx = ktx;
		const gltf = new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
		this.gltf = gltf;
		const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
		const size = this.preset.atlas === "large" ? 1 : 0;

		this.anisotropy = anisotropy;
		this.atlasIndex = size;
		const start = this.streamer.cell(this.world.start_cell);
		const jobs = [];
		let done = 0;
		const groups = Object.entries(start.spec.groups).filter(([, g]) => !g.defer);
		const total = groups.length + 1;
		const step = () => onProgress(++done / total);
		for (const [name, g] of groups) jobs.push(this._loadGroup(start, name, g).then(step));
		jobs.push(this._loadPlayer().then(step));
		this._placeRides();
		await Promise.all(jobs);
		this._buildSky();
		this._buildLights();
		this._buildMarkers();
		this._buildToday();
		if (this.world.today?.paths?.length) this.root.add(buildPaths(this.world.today.paths, this.uniforms, this.groundY, anisotropy));
		if (this.world.today?.garden?.length) {
			const garden = buildGarden(this.world.today.garden, this.uniforms, this.groundY, anisotropy);
			this.root.add(garden.group);
			this.gardenSolids = garden.solids;
		}
		this._buildDress();
		if (this.world.water) this.root.add(buildWater(this.world.water, this.uniforms, this.world.sun, this._detailTexture()));
		this._loadCards(anisotropy); // streams in after the first view
		this.ready = true;
		// The first mission is set today, with nobody about. The 1791 people and the rides arrive
		// after the player can already move, so they cost the first playable nothing.
		this.extras = this._loadExtras().catch((e) => console.error("Epocheye Play: people did not load", e));
	}

	async _loadExtras() {
		const rides = [...this.rides.values()].filter((r) => !r.file.lazy && !r.ready && !r.loading);
		const fill = (r) => {
			r.loading = true;
			return this._fillRide(r)
				.catch(() => (r.failed = true))
				.finally(() => (r.loading = false));
		};
		await Promise.all([this._loadFigures(), ...rides.map(fill)]);
		this._applyEraLook();
		this.extrasDone = true;
	}

	// The ground grain: the world's own tile if world.json names one, else a small generated one.
	_detailTexture() {
		if (this.detail) return this.detail;
		const spec = this.world.ground_detail;
		if (!spec?.file) return (this.detail = createDetailTexture());
		const t = new THREE.TextureLoader().load(this.url(spec.file));
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.anisotropy = this.anisotropy;
		this.uniforms.uDetailScale.value = 1 / (spec.tile_m || 2);
		return (this.detail = t);
	}

	_cellTexture(spec, name) {
		const sizes = spec.textures[name];
		const px = sizes[Math.min(this.atlasIndex, sizes.length - 1)];
		return this.ktx.loadAsync(this.url(`${spec.id}/tex/${name}_${px}.ktx2`)).then((t) => {
			t.colorSpace = THREE.SRGBColorSpace;
			t.anisotropy = this.anisotropy;
			t.flipY = false;
			return t;
		});
	}

	// One group of a cell: its mesh and baked textures. Its colliders are built later by the streamer.
	async _loadGroup(cell, name, g) {
		const spec = cell.spec;
		const [model, now, then] = await Promise.all([
			this.gltf.loadAsync(this.url(`${spec.id}/${name}.glb`)),
			this._cellTexture(spec, g.now),
			g.then ? this._cellTexture(spec, g.then) : null,
		]);
		const ground = name === "ground";
		const material = createBakedMaterial(this.uniforms, {
			now,
			then,
			mode: g.mode,
			classes: !!g.classes,
			doubleSide: true,
			detail: ground ? this._detailTexture() : null,
			flatY: ground ? this.groundY + 0.02 : null,
			holes: g.ring ? this.ringHoles : null,
		});
		cell.pendingTris ??= [];
		const meshes = [];
		model.scene.traverse((o) => {
			if (o.isMesh) {
				o.material = material;
				o.frustumCulled = !ground;
				meshes.push(o);
				if (g.collide) cell.pendingTris.push({ tris: this._collectTris(o, g.collide_min_area ?? 0.03), era: g.collide_era || "both" });
			}
		});
		if (ground) for (const m of meshes) model.scene.add(groundSkirt(m));
		this.root.add(model.scene);
		cell.parts.push(model.scene);
		cell.textures.push(now);
		if (then) cell.textures.push(then);
		cell.loaded.add(name);
	}

	// The coarse ground of the whole map, so nothing past the loaded cells is ever empty.
	async _loadBase() {
		const base = this.world.base;
		if (!base) return;
		const g = base.groups.ground;
		const [model, now, then] = await Promise.all([
			this.gltf.loadAsync(this.url(`${base.id}/ground.glb`)),
			this._cellTexture(base, g.now),
			this._cellTexture(base, g.then),
		]);
		const material = createBakedMaterial(this.uniforms, { now, then, mode: "both", doubleSide: true, flatY: this.groundY - 0.1, holes: this.baseHoles });
		model.scene.traverse((o) => {
			if (o.isMesh) {
				o.material = material;
				o.frustumCulled = false;
				o.renderOrder = -1;
			}
		});
		this.root.add(model.scene);
	}

	_collectTris(mesh, minArea) {
		mesh.updateWorldMatrix(true, false);
		const pos = mesh.geometry.attributes.position;
		const idx = mesh.geometry.index;
		const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
		const tri = new THREE.Triangle();
		const out = [];
		const count = idx ? idx.count : pos.count;
		for (let i = 0; i < count; i += 3) {
			const [ia, ib, ic] = idx ? [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)] : [i, i + 1, i + 2];
			a.fromBufferAttribute(pos, ia).applyMatrix4(mesh.matrixWorld);
			b.fromBufferAttribute(pos, ib).applyMatrix4(mesh.matrixWorld);
			c.fromBufferAttribute(pos, ic).applyMatrix4(mesh.matrixWorld);
			tri.set(a, b, c);
			if (tri.getArea() < minArea) continue;
			out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
		}
		return new Float32Array(out);
	}

	async _loadPlayer() {
		const g = await this.gltf.loadAsync(this.url(`actors/${this.world.actors.player}.glb`));
		const extras = g.scene.userData;
		this.strides = extras.strides || (extras.walk_speed ? { walk: extras.walk_speed } : null);
		const model = g.scene;
		model.traverse((o) => {
			if (o.isSkinnedMesh) {
				// A dressed figure brings its own atlas and is layered like the people. The old mannequin
				// was coloured per vertex.
				const map = o.material.map;
				o.material = map ? layeredFigure(new THREE.MeshLambertMaterial({ map })) : new THREE.MeshLambertMaterial({ vertexColors: true });
				o.frustumCulled = false;
				o.castShadow = true;
			}
		});
		this.player = new THREE.Group();
		this.player.add(model);
		this.root.add(this.player);
		this.mixer = new THREE.AnimationMixer(model);
		this.actions = Object.fromEntries(g.animations.map((c) => [c.name, this.mixer.clipAction(c)]));
		this.actions.idle?.play();
		this.current = "idle";
		this.player.add(this._blob(0.55));
	}

	_play(name, fade = 0.22) {
		if (this.current === name || !this.actions[name]) return;
		const next = this.actions[name];
		next.reset().setEffectiveWeight(1).fadeIn(fade).play();
		this.actions[this.current]?.fadeOut(fade);
		this.current = name;
	}

	_blob(radius) {
		if (!this.blobTexture) {
			const c = document.createElement("canvas");
			c.width = c.height = 64;
			const x = c.getContext("2d");
			const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
			g.addColorStop(0, "rgba(10,9,8,0.6)");
			g.addColorStop(1, "rgba(10,9,8,0)");
			x.fillStyle = g;
			x.fillRect(0, 0, 64, 64);
			this.blobTexture = new THREE.CanvasTexture(c);
		}
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(radius * 2.6, radius * 2),
			new THREE.MeshBasicMaterial({ map: this.blobTexture, transparent: true, depthWrite: false, toneMapped: false }),
		);
		m.rotation.x = -Math.PI / 2;
		m.position.y = 0.035;
		m.renderOrder = 2;
		return m;
	}

	async _loadFigures() {
		const staged = (this.missions.missions || []).map((m) => m.staging?.ruler?.figure).filter(Boolean);
		const ids = [...new Set([...this.missions.npcs.map((n) => n.figure), ...(this.world.people || []).map((p) => p.figure), ...staged])];
		const loaded = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await this.gltf.loadAsync(this.url(`actors/${id}.glb`))])));
		this.figures = loaded;
		const make = (figure) => {
			const g = loaded[figure];
			const model = cloneSkinned(g.scene);
			model.traverse((o) => {
				if (o.isSkinnedMesh) {
					const map = o.material.map;
					o.material = layeredFigure(new THREE.MeshLambertMaterial({ map }));
					o.frustumCulled = false;
					o.castShadow = true;
				}
			});
			const mixer = new THREE.AnimationMixer(model);
			const actions = Object.fromEntries(g.animations.map((c) => [c.name, mixer.clipAction(c)]));
			const group = new THREE.Group();
			group.add(model, this._blob(0.5));
			this.root.add(group);
			return { group, mixer, actions, clip: null, stride: g.scene.userData.walk_speed || 0 };
		};
		for (const n of this.missions.npcs) {
			const a = make(n.figure);
			a.group.position.copy(toScene(n.at, n.at[2] ?? this.groundY));
			a.group.rotation.y = THREE.MathUtils.degToRad(n.face_deg ?? 0);
			a.baseYaw = a.group.rotation.y;
			this._clip(a, "idle");
			a.era = n.era || this.pastEra;
			this.storyNpcs.set(n.id, { ...a, spec: n });
		}
		// A distant figure a mission stages. It has no dialogue, no prompt and no label.
		for (const m of this.missions.missions || []) {
			const spec = m.staging?.ruler;
			if (!spec?.figure) continue;
			const a = make(spec.figure);
			a.group.position.copy(toScene(spec.at, spec.at[2] ?? this.groundY));
			a.group.rotation.y = THREE.MathUtils.degToRad(spec.face_deg ?? 0);
			a.group.visible = false;
			this._clip(a, "idle");
			this.stagings.push({ ...a, spec, mission: m.id });
		}
		this.routes = (this.world.people || []).map((p) => ({
			spec: p,
			points: p.route.map((q) => toScene(q, q.length > 2 ? q[2] : this.groundY)),
			level: p.route[0].length > 2 ? p.route[0][2] : null,
			actor: null,
		}));
		this.routes.slice(0, this.preset.people).forEach((route, i) => {
			const a = make(route.spec.figure);
			a.figure = route.spec.figure;
			a.index = i;
			this._giveRoute(a, route, 0);
			this._clip(a, "idle");
			a.mixer.setTime(i * 0.37);
			this.people.push(a);
		});
	}

	_giveRoute(a, route, from) {
		if (a.routeRef) a.routeRef.actor = null;
		route.actor = a;
		a.routeRef = route;
		a.route = route.points;
		a.level = route.level;
		const at = Math.min(from, a.route.length - 1);
		a.group.position.copy(a.route[at]);
		const pace = route.spec.speed || 1.15 + (a.index % 3) * 0.08;
		Object.assign(a, { leg: at + 1 < a.route.length ? at + 1 : at - 1, dir: at + 1 < a.route.length ? 1 : -1, wait: 1 + (a.index % 4), side: 0, around: 0, stuck: 0, flips: 0, offRoute: false, speed: a.stride ? Math.min(pace, a.stride * WALK_RATE_MAX) : pace });
	}

	// The routes nearest the player get the walkers. A walker in view keeps its route.
	_shareRoutes() {
		const px = this.pos.x, pz = this.pos.z;
		const reach = (route) => Math.min(...route.points.map((q) => Math.hypot(q.x - px, q.z - pz)));
		const ranked = this.routes.map((route) => ({ route, d: reach(route) })).sort((p, q) => p.d - q.d);
		const wanted = new Set(ranked.slice(0, this.people.length).map((r) => r.route));
		const free = this.people.filter((a) => !wanted.has(a.routeRef) && Math.hypot(a.group.position.x - px, a.group.position.z - pz) > ROUTE_KEEP);
		for (const { route } of ranked.slice(0, this.people.length)) {
			if (route.actor) continue;
			const i = free.findIndex((a) => a.figure === route.spec.figure);
			if (i < 0) continue;
			// Start at the end of the route furthest from the player, and never beside a ride. With no
			// clear point the route waits for the next share.
			let far = -1, best = -1;
			route.points.forEach((q, k) => {
				const d = Math.hypot(q.x - px, q.z - pz);
				if (d > best && !(this._closestRide(q.x, q.z)?.dist < CLEARANCE_GATE + 0.3)) {
					best = d;
					far = k;
				}
			});
			if (far < 0) continue;
			const [a] = free.splice(i, 1);
			this._giveRoute(a, route, far);
		}
	}

	_clip(a, name, fade = 0.25) {
		if (a.clip === name || !a.actions[name]) return;
		a.actions[name].reset().fadeIn(a.clip ? fade : 0).play();
		if (a.clip) a.actions[a.clip]?.fadeOut(fade);
		a.clip = name;
	}

	// A ride's place, footprint and map icon exist from the start. A "lazy" ride's model is only
	// fetched when the player comes near, so it costs the first playable nothing.
	_placeRides() {
		for (const s of this.missions.rides || []) {
			const file = this.world.actors.rides?.[s.type];
			if (!file) continue;
			const rocker = new THREE.Group();
			const group = new THREE.Group();
			group.add(rocker);
			group.position.copy(toScene(s.at, this.groundY));
			group.rotation.y = THREE.MathUtils.degToRad(s.face_deg ?? 0);
			this.root.add(group);
			const [halfX, halfZ] = file.half || [1, 2.6];
			const r = { spec: s, file, group, rocker, seat: file.seat || [0, 1.3, -0.6], heading: group.rotation.y, v: 0, phase: 0, halfX, halfZ, top: file.top ?? RIDE_TOP, ready: false, zone: this.world.actors.ride_zones?.[file.zone] || null };
			this.rides.set(s.id, r);
		}
	}

	async _fillRide(r) {
		const { file } = r;
		this.rideModels ??= new Map();
		if (!this.rideModels.has(file.id)) this.rideModels.set(file.id, this.gltf.loadAsync(this.url(`actors/${file.id}.glb`)));
		const g = await this.rideModels.get(file.id);
		const rigged = g.animations.length > 0;
		const inner = rigged ? cloneSkinned(g.scene) : g.scene.clone(true);
		inner.traverse((o) => {
			if (o.isMesh) {
				o.material = new THREE.MeshLambertMaterial({ map: o.material.map });
				o.castShadow = !!this.preset.shadows;
				if (o.isSkinnedMesh) o.frustumCulled = false;
			}
		});
		if (file.length) {
			const raw = new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3());
			inner.scale.setScalar(file.length / Math.max(raw.x, raw.z));
		} else {
			inner.scale.setScalar(file.scale || 1);
		}
		inner.rotation.y = THREE.MathUtils.degToRad(file.yaw || 0);
		if (rigged) {
			r.mixer = new THREE.AnimationMixer(inner);
			r.actions = Object.fromEntries(g.animations.map((c) => [c.name, r.mixer.clipAction(c)]));
			r.strides = g.scene.userData.strides || {};
			r.seatBone = inner.getObjectByName("seat") || null;
			r.clip = null;
			this._clip(r, "idle");
			r.mixer.setTime(r.spec.id.length * 0.37);
		} else {
			const box = new THREE.Box3().setFromObject(inner);
			inner.position.y -= box.min.y;
			r.halfX = Math.max(-box.min.x, box.max.x);
			r.halfZ = Math.max(-box.min.z, box.max.z);
		}
		r.rocker.add(inner);
		r.group.add(this._blob(rigged ? Math.max(r.halfX * 1.5, r.halfZ * 0.55) : 2.2));
		r.ready = true;
	}

	// Fetches a lazy ride's model once the player is near it, in the era it belongs to.
	_streamRides() {
		if (!this.streamer.open || this.era === undefined || !this.isPast(this.era)) return;
		const range = Math.min(this.world.actors.ride_load_m ?? 75, this.preset.stream);
		for (const r of this.rides.values()) {
			if (r.ready || r.loading || r.failed || !r.group.visible) continue;
			if (Math.hypot(r.group.position.x - this.pos.x, r.group.position.z - this.pos.z) > range) continue;
			r.loading = true;
			this._fillRide(r)
				.catch(() => {
					r.failed = true; // the world plays on without this ride
				})
				.finally(() => {
					r.loading = false;
				});
		}
	}

	_buildSky() {
		const mat = new THREE.ShaderMaterial({
			side: THREE.BackSide,
			depthWrite: false,
			toneMapped: false,
			uniforms: { uEra: { value: 0 }, uMute: { value: 0 }, uSun: { value: new THREE.Vector3(...this.world.sun).normalize() } },
			vertexShader: "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
			fragmentShader: SKY_FRAG,
		});
		this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), mat);
		this.sky.frustumCulled = false;
		this.sky.renderOrder = -10;
		this.root.add(this.sky);
	}

	_buildLights() {
		this.hemi = new THREE.HemisphereLight("#ffd9b0", "#6b4a3c", 1.5);
		this.sun = new THREE.DirectionalLight("#ffb873", 2.6);
		const dir = new THREE.Vector3(...this.world.sun).normalize();
		this.sunDir = dir;
		this.sun.position.copy(dir).multiplyScalar(60);
		this.root.add(this.hemi, this.sun, this.sun.target);
		if (this.preset.shadows) {
			this.sun.castShadow = true;
			this.sun.shadow.mapSize.set(1024, 1024);
			const c = this.sun.shadow.camera;
			c.left = c.bottom = -16;
			c.right = c.top = 16;
			c.near = 1;
			c.far = 130;
			this.sun.shadow.bias = -0.0006;
			this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.ShadowMaterial({ opacity: 0.42, color: "#100d0a" }));
			this.shadowPlane.rotation.x = -Math.PI / 2;
			this.shadowPlane.receiveShadow = true;
			this.shadowPlane.renderOrder = 1;
			this.root.add(this.shadowPlane);
		}
	}

	_buildMarkers() {
		const beamMat = new THREE.ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide,
			blending: THREE.AdditiveBlending,
			toneMapped: false,
			uniforms: { uTime: this.uniforms.uTime, uFade: { value: 1 } },
			vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
			fragmentShader: "uniform float uTime, uFade; varying vec2 vUv; void main(){ float a = pow(vUv.y, 1.8) * (0.42 + 0.08 * sin(uTime * 2.4)) * uFade; gl_FragColor = vec4(vec3(1.0, 0.56, 0.26) * a, a); }",
		});
		this.beacon = new THREE.Group();
		const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 22, 16, 1, true), beamMat);
		this.beamMat = beamMat;
		beam.position.y = 11;
		const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.05, 40), new THREE.MeshBasicMaterial({ color: "#ffb35c", transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false }));
		ring.rotation.x = -Math.PI / 2;
		ring.position.y = 0.06;
		this.beacon.add(beam, ring);
		this.beacon.visible = false;
		this.root.add(this.beacon);

		for (const r of this.missions.records || []) {
			// A plain marker, so it never reads as the object the record describes.
			const mat = new THREE.MeshBasicMaterial({ color: "#ffd9a0", toneMapped: false });
			const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), mat);
			const g = new THREE.Group();
			g.add(m);
			m.position.y = 1.25;
			g.position.copy(toScene(r.at, this.groundY));
			g.visible = false;
			this.root.add(g);
			this.records.set(r.id, { spec: r, group: g, mesh: m });
		}
	}

	_buildToday() {
		const items = this.world.today?.blocks?.items;
		if (!items?.length) return;
		const mat = createBakedMaterial(this.uniforms, { now: this._flatTexture(), mode: "now", facade: true });
		const geo = new THREE.BoxGeometry(1, 1, 1);
		geo.setAttribute("_class", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
		geo.translate(0, 0.5, 0);
		const mesh = new THREE.InstancedMesh(geo, mat, items.length);
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
		const up = new THREE.Vector3(0, 1, 0);
		items.forEach(([x, y, w, d, h, yaw], i) => {
			p.set(x, this.groundY, -y);
			q.setFromAxisAngle(up, yaw);
			s.set(w, h, d);
			mesh.setMatrixAt(i, m.compose(p, q, s));
		});
		mesh.frustumCulled = false;
		this.root.add(mesh);
	}

	// Every era's dressing, one group each, shown only in its era.
	_buildDress() {
		this.dress = new Map();
		for (const [era, stage] of Object.entries(this.missions.eras?.stages || {})) {
			if (!stage.dress?.length) continue;
			const built = buildDress(stage.dress, this.groundY);
			this.root.add(built.group);
			this.dress.set(era, { ...built, colliders: [] });
		}
	}

	_flatTexture() {
		const t = new THREE.DataTexture(new Uint8Array([168, 170, 172, 255]), 1, 1);
		t.colorSpace = THREE.SRGBColorSpace;
		t.needsUpdate = true;
		return t;
	}

	async _loadCards(anisotropy) {
		const cards = this.world.cards || {};
		const up = new THREE.Vector3(0, 1, 0);
		for (const [key, c] of Object.entries(cards)) {
			try {
				// The large-atlas preset takes the sharper cards. Phones keep the small ones.
				const size = this.atlasIndex > 0 ? "_1024" : "";
				const load = (view) => this.ktx.loadAsync(this.url(`cards/${key}_${view}${size}.ktx2`));
				const [front, side] = await Promise.all([load("front"), load("side")]);
				// Each view is framed on the tree's bounds, not its origin: center is that offset.
				for (const [t, yaw, offset] of [[front, 0, c.center?.[0] ?? 0], [side, Math.PI / 2, c.center?.[1] ?? 0]]) {
					t.colorSpace = THREE.SRGBColorSpace;
					t.anisotropy = anisotropy;
					const mat = createBakedMaterial(this.uniforms, { now: t, mode: "then", cutout: true });
					const geo = new THREE.PlaneGeometry(c.width, c.height);
					// KTX2 images start at the top left, plane UVs at the bottom left.
					const uv = geo.attributes.uv;
					for (let u = 0; u < uv.count; u++) uv.setY(u, 1 - uv.getY(u));
					geo.translate(offset, c.height / 2, 0);
					geo.rotateY(yaw);
					geo.setAttribute("_class", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
					const list = c.at.filter((_, i) => i % Math.round(1 / this.preset.cards) === 0);
					const mesh = new THREE.InstancedMesh(geo, mat, list.length);
					const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
					list.forEach((a, i) => {
						p.set(a.x, a.z + c.base_z, -a.y);
						q.setFromAxisAngle(up, a.yaw);
						s.setScalar(a.scale || 1);
						mesh.setMatrixAt(i, m.compose(p, q, s));
					});
					mesh.frustumCulled = false;
					this.root.add(mesh);
				}
			} catch {
				// A missing tree card leaves the world playable.
			}
		}
	}

	// ---------------------------------------------------------------- physics

	attachPhysics(world, R) {
		this.phys = world;
		this.R = R;
		const b = this.world.play_bounds;
		const cx = (b[0] + b[2]) / 2, cz = -(b[1] + b[3]) / 2;
		// Level ground: all of today, and the past until the start cell's real ground is in.
		this.basePlane = world.createCollider(R.ColliderDesc.cuboid((b[2] - b[0]) / 2 + 40, 0.5, (b[3] - b[1]) / 2 + 40).setTranslation(cx, this.groundY - 0.5, cz));
		for (const [x, y, w, d, h, yaw] of this.world.today?.blocks?.items || []) {
			const col = world.createCollider(
				R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
					.setTranslation(x, this.groundY + h / 2, -y)
					.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }),
			);
			this.eraColliders.now.add(col);
		}
		// Today's hedges stand only today.
		for (const b of this.gardenSolids || []) {
			const col = world.createCollider(R.ColliderDesc.cuboid(b.halfX, b.height / 2, b.halfZ).setTranslation(b.x, this.groundY + b.height / 2, b.z));
			this.eraColliders.now.add(col);
		}
		for (const d of this.dress?.values() || []) {
			for (const b of d.blocks) {
				const col = world.createCollider(
					R.ColliderDesc.cuboid(b.halfX, b.height / 2, b.halfZ)
						.setTranslation(b.x, this.groundY + b.height / 2, b.z)
						.setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) }),
				);
				col.setEnabled(d.group.visible);
				d.colliders.push(col);
			}
		}
		// What loaded with the first view gets its colliders at once.
		const start = this.streamer.cell(this.world.start_cell);
		for (const { tris, era } of start.pendingTris || []) start.colliders.push(this._addTrimesh(tris, era));
		start.pendingTris = [];
		this._applyColliderEra();
		const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(this.pos.x, this.pos.y + 0.95, this.pos.z));
		this.body = body;
		this.collider = world.createCollider(R.ColliderDesc.capsule(0.6, 0.3), body);
		const kcc = world.createCharacterController(0.04);
		kcc.setUp({ x: 0, y: 1, z: 0 });
		kcc.setMaxSlopeClimbAngle(THREE.MathUtils.degToRad(50));
		kcc.enableAutostep(0.42, 0.18, true);
		kcc.enableSnapToGround(0.42);
		kcc.setApplyImpulsesToDynamicBodies(false);
		this.kcc = kcc;
	}

	_addTrimesh(tris, era) {
		const indices = new Uint32Array(tris.length / 3);
		for (let i = 0; i < indices.length; i++) indices[i] = i;
		const col = this.phys.createCollider(this.R.ColliderDesc.trimesh(tris, indices));
		if (era === "then" || era === "now") {
			this.eraColliders[era].add(col);
			col.setEnabled(this._colliderEra() === era);
		}
		return col;
	}

	// A cell's ground. Rapier takes columns along x and rows along z, centred on the collider.
	_addHeightfield(t, heights) {
		const { nx, ny } = t;
		const data = new Float32Array(nx * ny);
		for (let c = 0; c < nx; c++) {
			// Rows run along scene z, which is minus Blender y.
			for (let r = 0; r < ny; r++) data[c * ny + r] = heights[(ny - 1 - r) * nx + c];
		}
		const sx = (nx - 1) * t.dx, sz = (ny - 1) * t.dy;
		const desc = this.R.ColliderDesc.heightfield(ny - 1, nx - 1, data, { x: sx, y: 1, z: sz }).setTranslation(t.x0 + sx / 2, 0, -(t.y0 + sz / 2));
		const col = this.phys.createCollider(desc);
		this.eraColliders.then.add(col);
		col.setEnabled(this._colliderEra() === "then");
		return col;
	}

	_removeCollider(col) {
		this.eraColliders.then.delete(col);
		this.eraColliders.now.delete(col);
		this.phys.removeCollider(col, false);
	}

	_colliderEra() {
		return this.era === undefined || this.isPast(this.era) ? "then" : "now";
	}

	_applyColliderEra() {
		const era = this._colliderEra();
		for (const col of this.eraColliders.then) col.setEnabled(era === "then");
		for (const col of this.eraColliders.now) col.setEnabled(era === "now");
		this.basePlane?.setEnabled(era === "now" || this.streamer.cell(this.world.start_cell).status !== "ready");
	}

	_onCellReady(c) {
		if (c.spec.id === this.world.start_cell) this._applyColliderEra();
	}

	// Ground height under a scene (x, z). Today the ground is level everywhere.
	groundAt(x, z) {
		if (this._colliderEra() === "now") return this.groundY;
		return this.terrain.sample(x, -z) ?? this.groundY;
	}

	// May a person stand here? Inside the map's edge, on a loaded cell, and not in the ditch or a tank.
	_canStand(x, z, onGround = true) {
		const y = -z;
		const b = this.streamer.open ? this.world.play_bounds : this.world.start_bounds || this.world.play_bounds;
		if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false;
		if (this.streamer.open && this.world.walk_limit && !insidePolygon(x, y, this.world.walk_limit)) return false;
		if (this._colliderEra() === "now") return true;
		if (inWater(this.world.water, x, y)) return false;
		if (this.streamer.open && !this.streamer.isReady(x, y)) return false;
		if (onGround) {
			const h = this.terrain.sample(x, y);
			if (h !== null && h < (this.world.min_walk_y ?? -Infinity)) return false;
		}
		return true;
	}

	_moveTo(x, z) {
		const y = this.groundAt(x, z);
		this.pos.set(x, y, z);
		this.body?.setNextKinematicTranslation({ x, y: y + 0.95, z });
		this.body?.setTranslation({ x, y: y + 0.95, z }, true);
		this.player.position.copy(this.pos);
	}

	// Every way of placing the player comes through here, so none can leave them on ground they
	// cannot walk from. Somewhere not streamed in yet is checked as soon as it is.
	teleport(p, faceDeg = null) {
		this._moveTo(p[0], -p[1]);
		if (faceDeg != null) {
			this.yaw = THREE.MathUtils.degToRad(faceDeg);
			this.facing = this.yaw;
			this.player.rotation.y = this.yaw + Math.PI;
		}
		this.velY = 0;
		this._askSettle();
	}

	// ---------------------------------------------------------------- era and restoration

	setEra(era) {
		const look = eraProfile(this.missions, era);
		const v = look.past ? 1 : 0;
		this.uniforms.uFrom.value = v;
		this.uniforms.uTo.value = v;
		this.uniforms.uMuteFrom.value = look.muted;
		this.uniforms.uMuteTo.value = look.muted;
		this.uniforms.uRadius.value = 0;
		this.eraMix = v;
		this.muteMix = look.muted;
		this.era = era;
		this.shownEra = era;
		this._applyEraLook();
		this._applyColliderEra();
		this._askSettle();
	}

	// Colliders switched on or off only reach physics queries after the next step, so the check
	// waits for it.
	_askSettle() {
		this._unsettled = true;
		this._settleWait = SETTLE_FRAMES;
	}

	// The ground and walls change with the era. A player left somewhere they cannot walk from, or
	// inside something, is moved to the nearest spot with room to walk.
	_settle() {
		if (!this.phys || !this.body) return;
		this._unsettled = false;
		if (this.riding) return;
		const x = this.pos.x, z = this.pos.z;
		// Ground that has not streamed in cannot be judged yet. The frame loop asks again.
		const past = this._colliderEra() === "then";
		if (past && !(this.streamer.open && this.streamer.isReady(x, -z))) {
			this._askSettle();
			return;
		}
		this._walkShape ??= new this.R.Capsule(0.39, 0.3);
		const clearAt = (px, py, pz) => !this.phys.intersectionWithShape({ x: px, y: py + 1.14, z: pz }, { x: 0, y: 0, z: 0, w: 1 }, this._walkShape, undefined, undefined, this.collider, this.body);
		const ground = this.groundAt(x, z), feet = this.pos.y;
		const raised = feet - ground >= ON_STRUCTURE;
		// On a wall or an upper floor the rule is a floor under the feet. On the ground, the ground rules.
		const footing = raised
			? this._canStand(x, z, false) && !!this.phys.castRay(new this.R.Ray({ x, y: feet + 0.4, z }, { x: 0, y: -1, z: 0 }), 0.9, true, undefined, undefined, this.collider, this.body)
			: this._canStand(x, z) && (past ? !this.reach || this.reach.near(x, -z) : true);
		if (footing && feet >= ground - 0.05 && clearAt(x, feet, z)) return;
		const fits = (px, pz) => this._canStand(px, pz) && clearAt(px, this.groundAt(px, pz), pz);
		const roomy = (px, pz) => fits(px, pz) && fits(px + SETTLE_ROOM, pz) && fits(px - SETTLE_ROOM, pz) && fits(px, pz + SETTLE_ROOM) && fits(px, pz - SETTLE_ROOM);
		for (let r = 0; r <= SETTLE_REACH; r += 1) {
			const n = r ? Math.ceil((r * Math.PI * 2) / SETTLE_ROOM) : 1;
			for (let k = 0; k < n; k++) {
				const a = (k / n) * Math.PI * 2;
				let px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
				if (past && this.reach) {
					const node = this.reach.snap(px, -pz);
					if (!node) continue;
					[px, pz] = [node[0], -node[1]];
				}
				if (roomy(px, pz)) {
					this._moveTo(px, pz);
					this.velY = 0;
					return;
				}
			}
		}
	}

	shiftEra(to, onDone) {
		const u = this.uniforms;
		const a = eraProfile(this.missions, this.era), b = eraProfile(this.missions, to);
		u.uFrom.value = a.past ? 1 : 0;
		u.uTo.value = b.past ? 1 : 0;
		u.uMuteFrom.value = a.muted;
		u.uMuteTo.value = b.muted;
		u.uRadius.value = 0;
		u.uCenter.value.copy(this.pos);
		this.eraAnim = { t: 0, to, from: u.uFrom.value, fromMute: a.muted, toMute: b.muted, onDone, reach: this.world.era_reach || 620 };
	}

	_applyEraLook() {
		const k = this.eraMix;
		if (this.sky) {
			this.sky.material.uniforms.uEra.value = k;
			this.sky.material.uniforms.uMute.value = this.muteMix;
		}
		if (this.hemi) {
			this.hemi.color.set("#dfe7ec").lerp(new THREE.Color("#ffd2a4"), k);
			this.hemi.groundColor.set("#7e8378").lerp(new THREE.Color("#6e4638"), k);
			this.hemi.intensity = THREE.MathUtils.lerp(1.9, 1.5, k);
		}
		if (this.sun) {
			this.sun.color.set("#fff4e6").lerp(new THREE.Color("#ffa964"), k);
			this.sun.intensity = THREE.MathUtils.lerp(1.3, 2.8, k);
		}
		// Who is there changes halfway through a shift, under the wipe.
		const shown = eraProfile(this.missions, this.shownEra);
		this.crowdHere = shown.crowd;
		for (const n of this.storyNpcs.values()) n.group.visible = this._npcHere(n);
		for (const p of this.people) p.group.visible = shown.crowd;
		for (const r of this.rides.values()) r.group.visible = shown.rides;
		for (const [era, d] of this.dress || []) {
			const on = era === this.shownEra;
			d.group.visible = on;
			for (const col of d.colliders) col.setEnabled(on);
		}
	}

	_npcHere(n) {
		return n.era === this.shownEra && (!n.spec.missions || n.spec.missions.includes(this.missionId));
	}

	// Each figure belongs to its missions. The save can load into any of them.
	setMission(id) {
		if (this.missionId === id) return;
		this.missionId = id;
		for (const n of this.storyNpcs.values()) n.group.visible = this._npcHere(n);
	}

	// A panorama is up: nothing in the world needs drawing or stepping behind it.
	setCovered(on) {
		this.covered = !!on;
		this.root.visible = !this.covered;
	}

	setResolved(classes, instant = true) {
		const v = this.uniforms.uResolved.value;
		for (const c of classes) if (CLASS_IDS[c]) v[CLASS_IDS[c]] = 1;
		if (classes.length) v[0] = 1; // trim with no class of its own resolves with the building
		if (instant) this.uniforms.uResolveY.value = RESOLVED_Y;
	}

	restore(classes, onDone) {
		this.setResolved(classes, false);
		this.uniforms.uResolveY.value = this.groundY - 1.4;
		this.restoreAnim = { t: 0, onDone };
	}

	showRecord(id, on) {
		const r = this.records.get(id);
		if (r) r.group.visible = on;
	}

	// Where a ride is now, as Blender [x, y]. A ride stays where the player left it.
	ridePosition(id) {
		const r = this.rides.get(id);
		return r ? [r.group.position.x, -r.group.position.z] : null;
	}

	// An overlay that shows a picture over the view hides the player and the marker in front of it.
	setPlayerHidden(hidden) {
		if (this.player) this.player.visible = !hidden;
		if (this.beacon) this.beacon.visible = !hidden && !!this.waypoint;
	}

	markVisited(ids) {
		for (const id of ids || []) this.visited.add(id);
	}

	setObjective(obj, waypoint) {
		if (obj?.id !== this.objective?.id) this._arrived = false;
		this.objective = obj;
		if (obj?.id !== this._lookId) {
			this._lookId = obj?.id ?? null;
			this._lookHeld = 0;
		}
		this.waypoint = waypoint;
		this.beacon.visible = !!waypoint;
		if (waypoint) this.beacon.position.copy(toScene(waypoint, this.groundAt(waypoint[0], -waypoint[1])));
		for (const r of this.records.values()) r.group.visible = obj?.kind === "record" && obj.record === r.spec.id;
	}

	// ---------------------------------------------------------------- interaction

	_findPrompt() {
		// No live objective means a card or splash is up: nothing in the world can be used.
		const o = this.objective;
		if (this.blocked || !o) return null;
		if (this.riding) {
			return this.time < (this._noRoomUntil ?? 0)
				? { kind: "leave", id: "no-room", label: "No room to get down here" }
				: { kind: "leave", id: "leave", label: "Get down" };
		}
		if (o.kind === "era" || o.kind === "restore" || o.kind === "story") return { kind: "action", id: o.id, label: o.text };
		// In a panorama the only thing to do is the live objective's own action.
		if (this.covered) return o.kind === "record" ? { kind: "action", id: o.id, label: o.text } : null;
		if (o.kind === "sketch_compare" || o.kind === "climb") {
			const at = toScene(o.at);
			if (Math.hypot(at.x - this.pos.x, at.z - this.pos.z) <= (o.radius || INTERACT_RANGE)) return { kind: "action", id: o.id, label: o.text };
		}
		if (!allowsRoaming(o)) return null;
		let best = null, bestD = Infinity;
		const consider = (kind, id, label, at, range) => {
			const d = Math.hypot(at.x - this.pos.x, at.z - this.pos.z);
			if (d < range && d < bestD && Math.abs(at.y - this.pos.y) < INTERACT_HEIGHT) {
				best = { kind, id, label };
				bestD = d;
			}
		};
		// What the live objective asks for wins over anything else in reach.
		if (o?.kind === "record") {
			const r = this.records.get(o.record);
			if (r?.group.visible) consider("record", o.record, `Read ${r.spec.title.replace(/^The /, "the ")}`, r.group.position, INTERACT_RANGE);
		}
		if (o?.kind === "talk") {
			const n = this.storyNpcs.get(o.npc);
			if (n?.group.visible) consider("npc", o.npc, `Talk to ${n.spec.role.toLowerCase()}`, n.group.position, INTERACT_RANGE);
		}
		if (best) return best;
		for (const [id, n] of this.storyNpcs) if (n.group.visible) consider("npc", id, `Talk to ${n.spec.role.toLowerCase()}`, n.group.position, INTERACT_RANGE);
		for (const [id, r] of this.records) if (r.group.visible) consider("record", id, `Read ${r.spec.title.replace(/^The /, "the ")}`, r.group.position, INTERACT_RANGE);
		for (const [id, r] of this.rides) if (r.group.visible && r.ready) consider("ride", id, `Ride the ${r.spec.label.toLowerCase()}`, r.group.position, RIDE_RANGE);
		return best;
	}

	mountRide(id) {
		const r = this.rides.get(id);
		if (!r?.ready) return;
		this.riding = id;
		r.v = 0;
		this.yaw = r.heading;
		this._play("sit");
		this.cb.onRide?.(id);
	}

	// Returns false, and stays on the ride, when there is nowhere clear to step down.
	dismount() {
		const r = this.rides.get(this.riding);
		if (!r) return false;
		const p = this._dismountSpot(r);
		if (!p) {
			this._noRoomUntil = this.time + 2.5;
			return false;
		}
		this._noRoomUntil = 0;
		this.riding = null;
		this.player.position.copy(p);
		this.teleport([p.x, -p.z]);
		this._play("idle");
		this.cb.onRide?.(null);
		return true;
	}

	// A spot beside, behind or ahead of the ride that a person can stand on and reach from its
	// centre with nothing in between, so stepping down can never cross a wall, land in a pocket of
	// ground with no way out, or land on someone.
	_dismountSpot(r) {
		const sx = Math.cos(r.heading), sz = -Math.sin(r.heading);
		const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading);
		const side = r.halfX + 1.2, end = r.halfZ + 0.9;
		const from = r.group.position;
		const past = this._colliderEra() === "then";
		this._walkShape ??= new this.R.Capsule(0.39, 0.3);
		const spots = [[sx * side, sz * side], [-sx * side, -sz * side], [-fx * end, -fz * end], [fx * end, fz * end]];
		for (const k of [0.6, -0.6]) spots.push([sx * side + fx * r.halfZ * k, sz * side + fz * r.halfZ * k], [-sx * side + fx * r.halfZ * k, -sz * side + fz * r.halfZ * k]);
		for (const [dx, dz] of spots) {
			const x = from.x + dx, z = from.z + dz;
			if (!this._canStand(x, z)) continue;
			if (past && this.reach && !this.reach.near(x, -z)) continue;
			if ([...this.people, ...this.storyNpcs.values()].some((a) => a.group.visible && Math.hypot(a.group.position.x - x, a.group.position.z - z) < 0.9)) continue;
			const ground = this.groundAt(x, z);
			if (this.phys.intersectionWithShape({ x, y: ground + 1.14, z }, { x: 0, y: 0, z: 0, w: 1 }, this._walkShape, undefined, undefined, this.collider, this.body)) continue;
			const len = Math.hypot(dx, dz);
			const y = Math.max(from.y, ground) + 1.14;
			const hit = this.phys.castShape({ x: from.x, y, z: from.z }, { x: 0, y: 0, z: 0, w: 1 }, { x: dx / len, y: 0, z: dz / len }, this._walkShape, 0.04, len, true, undefined, undefined, this.collider, this.body);
			if (!hit) return new THREE.Vector3(x, ground, z);
		}
		return null;
	}

	faceNpc(id, on) {
		const n = this.storyNpcs.get(id);
		if (!n) return;
		n.facingPlayer = on;
		this.talkingTo = on ? n : null;
		this._clip(n, on ? "talk" : "idle");
	}

	// In a conversation the camera turns to frame the person speaking over the player's shoulder.
	_stepTalkCamera(dt) {
		const n = this.talkingTo;
		if (!n) return;
		const dx = n.group.position.x - this.pos.x, dz = n.group.position.z - this.pos.z;
		const toNpc = Math.atan2(-dx, -dz);
		this.facing = toNpc;
		this.player.rotation.y += angleTo(this.player.rotation.y, toNpc + Math.PI) * Math.min(1, dt * 8);
		this.yaw += angleTo(this.yaw, toNpc + 0.3) * Math.min(1, dt * 3.5);
		this.pitch = damp(this.pitch, -0.08, 3, dt);
	}

	// Can any part of this ride be at this one point? The map's rules for everyone, the rectangles no
	// ride may enter, and the ride's own zone from the world config.
	_rideBlocked(r, x, z) {
		const by = -z;
		if (!this._canStand(x, z)) return true;
		for (const q of this.world.no_ride || []) if (x > q[0] && x < q[2] && by > q[1] && by < q[3]) return true;
		const zone = r.zone;
		if (zone?.deny?.some((p) => insidePolygon(x, by, p))) return true;
		if (zone?.allow && !zone.allow.some((p) => insidePolygon(x, by, p))) return true;
		return false;
	}

	// Points round the edge of a footprint no more than a metre apart, and its centre, so a corner
	// of a tank or a zone cannot slip in between two of them.
	_footprintPoints(r) {
		if (r.points?.halfX === r.halfX && r.points.halfZ === r.halfZ) return r.points;
		const nx = Math.max(1, Math.ceil(r.halfX * 2)), nz = Math.max(1, Math.ceil(r.halfZ * 2));
		const pts = [[0, 0]];
		for (let i = 0; i <= nx; i++) {
			const u = (i / nx) * 2 - 1;
			pts.push([u * r.halfX, r.halfZ], [u * r.halfX, -r.halfZ]);
		}
		for (let i = 1; i < nz; i++) {
			const w = (i / nz) * 2 - 1;
			pts.push([r.halfX, w * r.halfZ], [-r.halfX, w * r.halfZ]);
		}
		pts.halfX = r.halfX;
		pts.halfZ = r.halfZ;
		r.points = pts;
		return pts;
	}

	// How many points of the footprint are somewhere it may not be.
	_poseViolations(r, x, z, heading) {
		const c = Math.cos(heading), s = Math.sin(heading);
		let bad = 0;
		for (const [lx, lz] of this._footprintPoints(r)) {
			if (this._rideBlocked(r, x + lx * c + lz * s, z - lx * s + lz * c)) bad++;
		}
		return bad;
	}

	// A move is fine if the whole footprint is allowed there. A ride somehow already over a line
	// may still move, as long as that takes it no further over.
	_poseAllowed(r, x, z, heading) {
		const bad = this._poseViolations(r, x, z, heading);
		return bad === 0 || bad < this._poseViolations(r, r.group.position.x, r.group.position.z, r.heading);
	}

	// Too steep for a loaded cart, along its length, at this pose?
	_rideTooSteep(r, x, z, heading) {
		const fx = -Math.sin(heading) * r.halfZ, fz = -Math.cos(heading) * r.halfZ;
		const front = this.groundAt(x + fx, z + fz), back = this.groundAt(x - fx, z - fz);
		return Math.abs(front - back) / (2 * r.halfZ) > RIDE_MAX_SLOPE;
	}

	_rideQuery(r, heading) {
		r.shape ??= new this.R.Cuboid(r.halfX, (r.top - RIDE_BASE) / 2, r.halfZ);
		return {
			shape: r.shape,
			pos: { x: r.group.position.x, y: r.group.position.y + (RIDE_BASE + r.top) / 2, z: r.group.position.z },
			rot: { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) },
		};
	}

	// Would the ride's footprint strike the world moving by (dx, dz)? A ride already touching
	// something may still back away from it.
	_rideHitsWorld(r, heading, dx, dz) {
		const len = Math.hypot(dx, dz);
		if (!this.phys || len < 1e-5) return false;
		const { shape, pos, rot } = this._rideQuery(r, heading);
		return !!this.phys.castShape(pos, rot, { x: dx / len, y: 0, z: dz / len }, shape, 0.04, len, false, undefined, undefined, this.collider, this.body);
	}

	_rideOverlaps(r, heading) {
		if (!this.phys) return false;
		const { shape, pos, rot } = this._rideQuery(r, heading);
		return !!this.phys.intersectionWithShape(pos, rot, shape, undefined, undefined, this.collider, this.body);
	}

	// Can the ride go from where it is to this pose with its whole footprint, corners included,
	// staying out of everyone's clearance? Someone already inside it may only be moved away from.
	_rideClearOfPeople(r, x, z, heading) {
		const fromX = r.group.position.x, fromZ = r.group.position.z;
		const turn = angleTo(r.heading, heading);
		const reach = Math.hypot(r.halfX, r.halfZ);
		const travel = Math.hypot(x - fromX, z - fromZ) + Math.abs(turn) * reach;
		const samples = Math.max(1, Math.ceil(travel / SWEEP_STEP));
		for (const a of [...this.people, ...this.storyNpcs.values()]) {
			if (!a.group.visible) continue;
			const px = a.group.position.x, pz = a.group.position.z;
			if (Math.hypot(px - fromX, pz - fromZ) > reach + CLEARANCE_GATE + travel) continue;
			const limit = Math.min(CLEARANCE_GATE, footprintDistance(px, pz, fromX, fromZ, r.heading, r.halfX, r.halfZ));
			for (let i = 1; i <= samples; i++) {
				const t = i / samples;
				if (footprintDistance(px, pz, fromX + (x - fromX) * t, fromZ + (z - fromZ) * t, r.heading + turn * t, r.halfX, r.halfZ) < limit) return false;
			}
		}
		return true;
	}

	// The same promise from the walker's side: this step keeps out of every ride's clearance.
	_walkerClear(x, z, dx, dz) {
		const samples = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SWEEP_STEP));
		for (const r of this.rides.values()) {
			if (!r.group.visible) continue;
			const limit = Math.min(CLEARANCE_GATE, rideDistance(x, z, r));
			for (let i = 1; i <= samples; i++) {
				if (rideDistance(x + (dx * i) / samples, z + (dz * i) / samples, r) < limit) return false;
			}
		}
		return true;
	}

	// Authored routes are clear of walls. A walker pushed off its route has to check for itself.
	_walkerHitsWorld(x, z, dx, dz) {
		if (!this._canStand(x + dx, z + dz)) return true;
		const len = Math.hypot(dx, dz);
		if (!this.phys || len < 1e-5) return false;
		this._walkShape ??= new this.R.Capsule(0.39, 0.3);
		return !!this.phys.castShape({ x, y: this.groundAt(x, z) + 1.14, z }, { x: 0, y: 0, z: 0, w: 1 }, { x: dx / len, y: 0, z: dz / len }, this._walkShape, 0.04, len, false, undefined, undefined, this.collider, this.body);
	}

	_closestRide(x, z) {
		let best = null, bestD = Infinity;
		for (const r of this.rides.values()) {
			if (!r.group.visible) continue;
			const d = rideDistance(x, z, r);
			if (d < bestD) {
				best = r;
				bestD = d;
			}
		}
		return best ? { ride: best, dist: bestD } : null;
	}

	// ---------------------------------------------------------------- the frame

	tick(rawDt, camera, input) {
		if (!this.ready || !this.kcc) return;
		const dt = Math.min(rawDt, 0.05);
		this.time += dt;
		this.uniforms.uTime.value = this.time;
		if (this.covered) {
			// Keys and the gamepad still drive the live objective while a panorama is up.
			input.poll(dt);
			input.takeLook();
			const up = this._findPrompt();
			if (up?.kind !== this.prompt?.kind || up?.id !== this.prompt?.id) {
				this.prompt = up;
				this.cb.onPrompt?.(up);
			}
			if (input.consume("interact")) this.cb.onInteract?.(up);
			if (input.consume("skip")) this.cb.onSkipStory?.();
			this._stepAnims(dt);
			return;
		}
		this.streamer.tick(dt);
		this._streamRides();
		if (this._unsettled && --this._settleWait <= 0) this._settle();
		this.routeTimer -= dt;
		if (this.routeTimer <= 0) {
			this.routeTimer = ROUTE_SECONDS;
			this._shareRoutes();
		}
		input.poll(dt);
		const [lx, ly] = input.takeLook();
		this.yaw += lx;
		this.pitch = THREE.MathUtils.clamp(this.pitch + ly, -0.75, 0.62);

		if (input.consume("map")) this.cb.onMap?.();
		if (input.consume("skip")) this.cb.onSkipStory?.();
		const prompt = this._findPrompt();
		if (prompt?.kind !== this.prompt?.kind || prompt?.id !== this.prompt?.id) {
			this.prompt = prompt;
			this.cb.onPrompt?.(prompt);
		}
		if (input.consume("interact")) {
			if (prompt?.kind === "ride") this.mountRide(prompt.id);
			else if (prompt?.kind === "leave") this.dismount();
			else this.cb.onInteract?.(prompt); // null: the press may still dismiss a splash
		}

		if (this.riding) this._stepRide(dt, input);
		else this._stepPlayer(dt, input);
		this._stepPeople(dt);
		this._stepParkedRides(dt);
		for (const n of this.storyNpcs.values()) {
			if (!n.group.visible) continue;
			n.mixer.update(dt);
			const want = n.facingPlayer ? Math.atan2(this.pos.x - n.group.position.x, this.pos.z - n.group.position.z) : n.baseYaw;
			n.group.rotation.y += angleTo(n.group.rotation.y, want) * Math.min(1, dt * 5);
		}
		this._stepTalkCamera(dt);
		this.mixer.update(dt);
		this._poseRider();
		this._stepAnims(dt);
		this._stepCamera(dt, camera);
		this._checkArrival();
		this._checkLook(dt, camera);
		this._checkPlaces();
		this._stepStaging(dt);
		if (this.shadowPlane) {
			this.shadowPlane.position.set(this.pos.x, this.groundAt(this.pos.x, this.pos.z) + 0.03, this.pos.z);
			this.sun.target.position.copy(this.pos);
			this.sun.position.copy(this.pos).addScaledVector(this.sunDir, 60);
		}
		if (this.beacon.visible) {
			this.beacon.rotation.y += dt * 0.4;
			const d = Math.hypot(this.beacon.position.x - this.pos.x, this.beacon.position.z - this.pos.z);
			this.beamMat.uniforms.uFade.value = THREE.MathUtils.smoothstep(d, 3, 14);
		}
		for (const r of this.records.values()) if (r.group.visible) r.mesh.rotation.y += dt * 0.9;
	}

	_stepPlayer(dt, input) {
		const { moveX, moveY, run } = input.state;
		const moving = !this.blocked && Math.hypot(moveX, moveY) > 0.05;
		const target = moving ? (run ? RUN : WALK) * Math.min(1, Math.hypot(moveX, moveY) * 1.2) : 0;
		this.speed = damp(this.speed, target, 11, dt);
		if (moving) {
			// Camera yaw 0 looks along -Z. Stick up walks away from the camera.
			this.facing = this.yaw + Math.atan2(-moveX, moveY);
		}
		const dx = -Math.sin(this.facing) * this.speed * dt;
		const dz = -Math.cos(this.facing) * this.speed * dt;
		this.velY = this.kcc.computedGrounded?.() ? -1 : this.velY + GRAVITY * dt;

		// Soft push away from people, so nobody is ever walked through.
		let px = 0, pz = 0;
		for (const a of [...this.people, ...this.storyNpcs.values()]) {
			if (!a.group.visible) continue;
			const ox = this.pos.x - a.group.position.x, oz = this.pos.z - a.group.position.z;
			const d = Math.hypot(ox, oz);
			if (d > 0.001 && d < 0.72) {
				px += (ox / d) * (0.72 - d) * 0.35;
				pz += (oz / d) * (0.72 - d) * 0.35;
			}
		}
		this.kcc.computeColliderMovement(this.collider, { x: dx + px, y: this.velY * dt, z: dz + pz });
		const m = this.kcc.computedMovement();
		const t = this.body.translation();
		let nx = t.x + m.x, nz = t.z + m.z;
		// The map's edge, an unloaded cell and the ditch all stop a step, and the player slides along them.
		const onGround = t.y - 0.93 - this.groundAt(t.x, t.z) < ON_STRUCTURE;
		[nx, nz] = this._roundRide(t.x, t.z, nx, nz);
		const open = (x, z) => this._canStand(x, z, onGround) && !this._intoRide(t.x, t.z, x, z);
		if (!open(nx, nz)) {
			if (open(nx, t.z)) nz = t.z;
			else if (open(t.x, nz)) nx = t.x;
			else {
				nx = t.x;
				nz = t.z;
			}
		}
		const ny = Math.max(t.y + m.y, this.groundAt(nx, nz) + 0.93);
		this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
		this.pos.set(nx, ny - 0.93, nz);
		this.player.position.copy(this.pos);
		this.player.rotation.y += angleTo(this.player.rotation.y, this.facing + Math.PI) * Math.min(1, dt * 12);
		this._play(this.speed < 0.25 ? "idle" : this.speed < 3.2 ? "walk" : "run");
		// Clip rate follows ground speed over the measured stride, so the planted foot does not skate.
		const strides = this.strides || {};
		if (this.actions.run && this.current === "run") this.actions.run.timeScale = THREE.MathUtils.clamp(this.speed / (strides.run || RUN), 0.6, 1.3);
		if (this.actions.walk && this.current === "walk") this.actions.walk.timeScale = THREE.MathUtils.clamp(this.speed / (strides.walk || WALK), 0.6, 1.3);
	}

	// Walking into a parked animal turns the step along its side, at the same pace, so the player
	// goes round it and is never held against it.
	_roundRide(fromX, fromZ, x, z) {
		for (const r of this.rides.values()) {
			if (!r.ready || !r.mixer || !r.group.visible) continue;
			const d = rideDistance(x, z, r);
			if (d >= PLAYER_ROOM || d >= rideDistance(fromX, fromZ, r)) continue;
			const [nx, nz] = footprintNormal(fromX, fromZ, r);
			const dx = x - fromX, dz = z - fromZ, pace = Math.hypot(dx, dz);
			const along = (dx * -nz + dz * nx) / (pace || 1);
			// Aiming at a point straight behind it, the shorter way flips with every step. Keep the
			// way already chosen unless the player clearly steers along the other one.
			const held = this._rounding?.ride === r && this.time - this._rounding.at < 0.3 ? this._rounding.side : 0;
			const side = held && Math.abs(along) < 0.6 ? held : along >= 0 ? 1 : -1;
			this._rounding = { ride: r, side, at: this.time };
			return [fromX - nz * side * pace, fromZ + nx * side * pace];
		}
		return [x, z];
	}

	// A parked animal is solid to the player. Someone already inside its footprint can always walk out.
	_intoRide(fromX, fromZ, x, z) {
		for (const r of this.rides.values()) {
			if (!r.ready || !r.mixer || !r.group.visible) continue;
			const d = rideDistance(x, z, r);
			// The tolerance lets a step exactly along a flat side through despite rounding error.
			if (d < PLAYER_ROOM && d < rideDistance(fromX, fromZ, r) - 1e-4) return true;
		}
		return false;
	}

	_stepRide(dt, input) {
		const r = this.rides.get(this.riding);
		const f = r.file;
		const { moveX, moveY, run } = input.state;
		const top = run ? f.speed ?? CART_SPEED : f.walk ?? f.speed ?? CART_SPEED;
		const want = this.blocked ? 0 : moveY < 0 ? Math.max(-0.3, moveY) * (f.walk ?? f.speed ?? CART_SPEED) : moveY * top;
		r.v = damp(r.v, want, f.accel ?? 1.8, dt);
		// An animal can turn on the spot, slowly. A cart needs to be rolling.
		const steer = Math.max(Math.min(1, Math.abs(r.v) / 1.2), f.pivot ?? 0);
		const turn = this.blocked ? 0 : -moveX * (f.turn ?? CART_TURN) * steer * (r.v < -0.05 ? -1 : 1);
		// It cannot swing its body into a wall, a person or over a line.
		const turned = r.heading + turn * dt;
		if (turn && !this._rideOverlaps(r, turned) && this._poseAllowed(r, r.group.position.x, r.group.position.z, turned) && this._rideClearOfPeople(r, r.group.position.x, r.group.position.z, turned)) r.heading = turned;
		const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading);
		const dir = r.v < 0 ? -1 : 1;
		// Slow down early for anything ahead, then stop short of it.
		const room = this._rideRoom(r, fx * dir, fz * dir, Math.abs(r.v));
		r.v = dir * Math.min(Math.abs(r.v), Math.sqrt(2 * RIDE_BRAKE * Math.max(0, room)));
		const stepX = fx * r.v * dt, stepZ = fz * r.v * dt;
		const nx = r.group.position.x + stepX, nz = r.group.position.z + stepZ;
		// A ride never brings any part of itself into a person's clearance, and never enters a wall,
		// the palace or its platform, water, or ground outside its zone.
		const clear = this._poseAllowed(r, nx, nz, r.heading) && !this._rideTooSteep(r, nx, nz, r.heading) && !this._rideHitsWorld(r, r.heading, stepX, stepZ) && this._rideClearOfPeople(r, nx, nz, r.heading);
		if (clear) {
			r.group.position.x = nx;
			r.group.position.z = nz;
		} else {
			r.v = 0;
		}
		r.group.position.y = damp(r.group.position.y, this.groundAt(r.group.position.x, r.group.position.z), 9, dt);
		r.group.rotation.y = r.heading;
		if (r.mixer) {
			this._animateRide(r, dt);
		} else {
			r.phase += Math.abs(r.v) * dt * 3.4;
			r.rocker.rotation.z = Math.sin(r.phase) * 0.018 * Math.min(1, Math.abs(r.v));
			r.rocker.rotation.x = Math.sin(r.phase * 0.5) * 0.012 * Math.min(1, Math.abs(r.v));
			r.rocker.position.y = Math.abs(Math.sin(r.phase)) * 0.025;
		}
		// The rider follows the seat bone, so they move with the animal's back.
		if (r.seatBone) {
			r.seatBone.updateWorldMatrix(true, false);
			r.seatBone.getWorldPosition(this._v);
			this._w.set(...r.seat).applyAxisAngle(THREE.Object3D.DEFAULT_UP, r.heading);
			this._v.add(this._w);
		} else {
			this._v.set(...r.seat).applyAxisAngle(THREE.Object3D.DEFAULT_UP, r.heading).add(r.group.position);
		}
		this.pos.copy(r.group.position);
		this.player.position.copy(this._v);
		this.player.rotation.y = r.heading + Math.PI;
		this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 3, z: this.pos.z });
		this.yaw += angleTo(this.yaw, r.heading) * Math.min(1, dt * (Math.abs(r.v) > 0.3 ? 1.6 : 0));
	}

	// The sitting clip is for a chair. On an animal the hips are set down on the seat and the legs
	// are aimed down either side of its back, from directions in the world config.
	_poseRider() {
		const r = this.riding ? this.rides.get(this.riding) : null;
		const pose = r?.file.pose;
		if (!pose) return;
		const model = this.player.children[0];
		// Bone names of the library mannequin, else of an MPFB figure (GLTFLoader drops the dots).
		const bone = (...names) => names.map((n) => model.getObjectByName(n)).find(Boolean);
		this._riderBones ??= {
			hips: bone("DEF-hips", "root"),
			legs: [["L", 1], ["R", -1]].map(([k, side]) => ({
				side,
				thigh: bone(`DEF-thigh${k}`, `upperleg01${k}`),
				shin: bone(`DEF-shin${k}`, `lowerleg01${k}`),
				foot: bone(`DEF-foot${k}`, `foot${k}`),
				toe: bone(`DEF-toe${k}`, `toe3-1${k}`),
			})),
		};
		const { hips, legs } = this._riderBones;
		if (!hips || legs.some((l) => !l.thigh || !l.shin || !l.foot || !l.toe)) return;
		this.player.updateMatrixWorld(true);
		const at = hips.getWorldPosition(this._v);
		this.player.position.y += this.player.position.y - at.y;
		this.player.updateMatrixWorld(true);
		const facing = this.player.getWorldQuaternion(new THREE.Quaternion());
		const a = new THREE.Vector3(), b = new THREE.Vector3(), want = new THREE.Vector3();
		const turn = new THREE.Quaternion(), own = new THREE.Quaternion(), up = new THREE.Quaternion();
		const aim = (bone, child, dir, side) => {
			bone.getWorldPosition(a);
			child.getWorldPosition(b);
			want.set(dir[0] * side, dir[1], dir[2]).normalize().applyQuaternion(facing);
			turn.setFromUnitVectors(b.sub(a).normalize(), want);
			bone.getWorldQuaternion(own);
			bone.parent.getWorldQuaternion(up);
			bone.quaternion.copy(up.invert().multiply(turn).multiply(own));
			bone.updateMatrixWorld(true);
		};
		for (const l of legs) {
			aim(l.thigh, l.shin, pose.thigh, l.side);
			aim(l.shin, l.foot, pose.shin, l.side);
			aim(l.foot, l.toe, pose.foot, l.side);
		}
	}

	// Metres the ride can still travel along (dx, dz) before it must have stopped.
	_rideRoom(r, dx, dz, speed) {
		let room = Infinity;
		const px = r.group.position.x, pz = r.group.position.z;
		for (const a of [...this.people, ...this.storyNpcs.values()]) {
			if (!a.group.visible) continue;
			const ox = a.group.position.x - px, oz = a.group.position.z - pz;
			const ahead = ox * dx + oz * dz;
			if (ahead > 0 && Math.abs(ox * dz - oz * dx) < r.halfX + 0.6) room = Math.min(room, ahead - r.halfZ - RIDE_STOP_GAP);
		}
		// Only worth looking as far as it could take to stop.
		const reach = (speed * speed) / (2 * RIDE_BRAKE) + 0.6;
		if (speed > 0.6) {
			const steps = Math.ceil(reach);
			for (let i = 1; i <= steps; i++) {
				const d = (i / steps) * reach;
				if (this._poseViolations(r, px + dx * d, pz + dz * d, r.heading) > 0 || this._rideTooSteep(r, px + dx * d, pz + dz * d, r.heading)) {
					room = Math.min(room, Math.max(0, d - reach / steps));
					break;
				}
			}
			const { shape, pos, rot } = this._rideQuery(r, r.heading);
			const hit = this.phys.castShape(pos, rot, { x: dx, y: 0, z: dz }, shape, 0.04, reach, false, undefined, undefined, this.collider, this.body);
			if (hit) room = Math.min(room, Math.max(0, hit.time_of_impact ?? hit.timeOfImpact ?? 0));
		}
		return room;
	}

	// The gait follows the ground speed, at the rate the clip was authored for, so feet do not skate.
	_animateRide(r, dt) {
		const speed = Math.abs(r.v);
		const f = r.file;
		const fast = r.actions.run && speed > ((f.walk ?? 2) + (f.speed ?? 2)) * 0.45;
		const clip = speed < 0.12 ? "idle" : fast ? "run" : "walk";
		this._clip(r, clip, 0.3);
		if (clip !== "idle") {
			const rate = speed / (r.strides[clip] || speed || 1);
			r.actions[clip].timeScale = THREE.MathUtils.clamp(rate, 0.35, 1.6) * (r.v < 0 ? -1 : 1);
		}
		const mounted = r === this.rides.get(this.riding);
		// Low quality updates a parked animal's bones at half rate.
		if (this.preset.id === "low" && !mounted) {
			r.skip = !r.skip;
			r.pending = (r.pending || 0) + dt;
			if (r.skip) return;
			r.mixer.update(r.pending);
			r.pending = 0;
		} else {
			r.mixer.update(dt);
		}
		// One footfall per beat of the cycle, for the sound.
		if (!mounted || !f.sound || clip === "idle") return;
		const action = r.actions[clip];
		const beats = clip === "run" ? 3 : 4;
		const beat = Math.floor((action.time / action.getClip().duration) * beats);
		if (beat !== r.beat) {
			r.beat = beat;
			this.cb.onRideStep?.(f.sound, Math.min(1, speed / (f.speed ?? 2)), clip);
		}
	}

	_stepParkedRides(dt) {
		const mounted = this.rides.get(this.riding);
		for (const r of this.rides.values()) {
			if (!r.mixer || r === mounted || !r.group.visible) continue;
			if (Math.hypot(r.group.position.x - this.pos.x, r.group.position.z - this.pos.z) > RIDE_ANIM_RANGE) continue;
			r.v = 0;
			this._animateRide(r, dt);
		}
	}

	_stepPeople(dt) {
		const past = this.eraMix >= 0.5;
		for (const a of this.people) {
			// Nobody walks on ground that is not there yet.
			a.group.visible = past && !!this.crowdHere && !!a.routeRef && (!this.streamer.open || this.streamer.isReady(a.group.position.x, -a.group.position.z));
			if (!a.group.visible) continue;
			a.group.position.y = a.level ?? this.groundAt(a.group.position.x, a.group.position.z);
			const dPlayer = Math.hypot(a.group.position.x - this.pos.x, a.group.position.z - this.pos.z);
			if (dPlayer < 60) a.mixer.update(dt);
			if (a.wait > 0) {
				a.wait -= dt;
				this._clip(a, "idle");
				continue;
			}
			const target = a.route[a.leg];
			this._v.copy(target).sub(a.group.position).setY(0);
			const d = this._v.length();
			// A parked ride can sit on a waypoint: from close by, that waypoint counts as reached.
			const covered = d < 2.5 && this._closestRide(target.x, target.z)?.dist < CLEARANCE_GATE + 0.3;
			if (d < 0.3 || covered) {
				this._nextLeg(a);
				continue;
			}
			this._v.divideScalar(d);
			// Step aside for the player and for any ride.
			let sidestep = 0;
			const threats = [{ x: this.pos.x, z: this.pos.z, r: 1.6 }];
			for (const r of this.rides.values()) threats.push({ x: r.group.position.x, z: r.group.position.z, r: Math.max(4.2, Math.hypot(r.halfX, r.halfZ) + 2) });
			for (const t of threats) {
				const ox = t.x - a.group.position.x, oz = t.z - a.group.position.z;
				const dist = Math.hypot(ox, oz);
				if (dist < t.r) sidestep += (this._v.x * oz - this._v.z * ox >= 0 ? -1 : 1) * (1 - dist / t.r);
			}
			a.side = damp(a.side, THREE.MathUtils.clamp(sidestep * 1.8, -1.4, 1.4), 6, dt);
			const vx = this._v.x * a.speed - this._v.z * a.side;
			const vz = this._v.z * a.speed + this._v.x * a.side;
			const fromX = a.group.position.x, fromZ = a.group.position.z;
			if (this._walkerMove(a, vx, vz, dt)) {
				const faceX = a.group.position.x - fromX, faceZ = a.group.position.z - fromZ;
				a.group.rotation.y += angleTo(a.group.rotation.y, Math.atan2(faceX, faceZ)) * Math.min(1, dt * 6);
				this._clip(a, "walk");
				if (a.stride && a.actions.walk) a.actions.walk.timeScale = THREE.MathUtils.clamp(Math.hypot(vx, vz) / a.stride, WALK_RATE_MIN, WALK_RATE_MAX);
			} else {
				this._clip(a, "idle");
			}
		}
	}

	_nextLeg(a) {
		if (a.leg + a.dir >= a.route.length || a.leg + a.dir < 0) a.dir *= -1;
		a.leg += a.dir;
		a.wait = 1.5 + Math.random() * 3;
		a.around = 0;
		a.stuck = 0;
		a.flips = 0;
		a.offRoute = false;
	}

	_turnBack(a) {
		a.dir *= -1;
		this._nextLeg(a);
		a.offRoute = true; // it may be standing beside the route, not on it
	}

	// Walks straight on until a ride's clearance is in the way, then follows its edge round the
	// ride. With no way round either side it turns back. Returns whether the walker moved.
	_walkerMove(a, vx, vz, dt) {
		const p = a.group.position;
		const near = this._closestRide(p.x, p.z);
		const normal = near && near.dist < CLEARANCE_GATE + ROUND_OFFSET * 2 ? footprintNormal(p.x, p.z, near.ride) : null;
		// Once rounding a ride, carry on until the way ahead leads away from it.
		const rounding = a.around && normal && vx * normal[0] + vz * normal[1] < 0;
		if (!rounding) {
			const dx = vx * dt, dz = vz * dt;
			if (this._walkerClear(p.x, p.z, dx, dz) && !(a.offRoute && this._walkerHitsWorld(p.x, p.z, dx, dz))) {
				p.x += dx;
				p.z += dz;
				a.around = 0;
				a.stuck = 0;
				return true;
			}
		}
		if (normal) {
			const [nx, nz] = normal;
			const tx = -nz, tz = nx;
			const first = a.around || (tx * vx + tz * vz >= 0 ? 1 : -1);
			const stride = Math.hypot(vx, vz) * dt;
			const out = near.dist < CLEARANCE_GATE + ROUND_OFFSET ? 0.25 : 0;
			for (const side of [first, -first]) {
				const dx = (tx * side + nx * out) * stride, dz = (tz * side + nz * out) * stride;
				if (this._walkerClear(p.x, p.z, dx, dz) && !this._walkerHitsWorld(p.x, p.z, dx, dz)) {
					// Walled in on one side and now on the other: there is no way past.
					if (side !== first && (a.flips = (a.flips || 0) + 1) >= 2) {
						this._turnBack(a);
						return false;
					}
					p.x += dx;
					p.z += dz;
					a.around = side;
					a.offRoute = true;
					a.stuck = 0;
					return true;
				}
			}
		}
		a.stuck = (a.stuck || 0) + dt;
		if (a.stuck > 1.5) this._turnBack(a);
		return false;
	}

	_stepAnims(dt) {
		const e = this.eraAnim;
		if (e) {
			e.t += dt / ERA_SECONDS;
			const k = Math.min(1, e.t);
			const eased = k < 0.12 ? 0 : Math.pow((k - 0.12) / 0.88, 2.1);
			this.uniforms.uRadius.value = eased * e.reach;
			const blend = THREE.MathUtils.smoothstep(k, 0.2, 0.8);
			this.eraMix = THREE.MathUtils.lerp(e.from, this.isPast(e.to) ? 1 : 0, blend);
			this.muteMix = THREE.MathUtils.lerp(e.fromMute, e.toMute, blend);
			this.shownEra = k > 0.5 ? e.to : this.era;
			this._applyEraLook();
			if (k >= 1) {
				this.eraAnim = null;
				this.setEra(e.to);
				e.onDone?.();
			}
		}
		const r = this.restoreAnim;
		if (r) {
			r.t += dt / RESTORE_SECONDS;
			const k = Math.min(1, r.t);
			this.uniforms.uResolveY.value = THREE.MathUtils.lerp(this.groundY - 1.4, this.world.resolve_top ?? this.groundY + 11, k * k * (3 - 2 * k));
			if (k >= 1) {
				this.restoreAnim = null;
				this.uniforms.uResolveY.value = RESOLVED_Y;
				r.onDone?.();
			}
		}
	}

	_stepCamera(dt, camera) {
		const riding = !!this.riding;
		const portrait = camera.aspect < 1;
		// Up on a wall the camera comes closer and a little higher, so it stays on the walk and sees over the parapet.
		const up = !riding && this.pos.y - this.groundAt(this.pos.x, this.pos.z) > ON_STRUCTURE ? 1 : 0;
		this.camUp = damp(this.camUp ?? 0, up, 3.5, dt);
		const rideCam = riding ? this.rides.get(this.riding).file.cam : null;
		const dist = (riding ? (portrait ? rideCam?.dist_portrait ?? 9.2 : rideCam?.dist ?? 7.6) : portrait ? this.camDist + 1.1 : this.camDist) - this.camUp * 1.3;
		// The camera rises with the height of what is being ridden.
		const head = this._v.set(this.pos.x, this.pos.y + (riding ? rideCam?.height ?? 2.7 : 1.55) + this.camUp * 0.85, this.pos.z);
		const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
		const back = this._w.set(Math.sin(this.yaw) * cp, -sp, Math.cos(this.yaw) * cp);
		// The shoulder offset comes in against a wall, so the camera never starts on its far side.
		let right = riding ? 0 : portrait ? 0.08 : 0.42;
		if (this.phys && right > 0) {
			const out = new this.R.Ray({ x: head.x, y: head.y, z: head.z }, { x: Math.cos(this.yaw), y: 0, z: -Math.sin(this.yaw) });
			const wall = this.phys.castRay(out, right + 0.18, true, undefined, undefined, this.collider, this.body);
			if (wall) right = Math.max(0, wall.timeOfImpact - 0.18);
		}
		this.camSide = this.camSide == null || right < this.camSide ? right : damp(this.camSide, right, 6, dt);
		const shoulder = new THREE.Vector3(head.x + Math.cos(this.yaw) * this.camSide, head.y, head.z - Math.sin(this.yaw) * this.camSide);
		let reach = dist;
		if (this.phys && (!riding || rideCam)) {
			const ray = new this.R.Ray({ x: shoulder.x, y: shoulder.y, z: shoulder.z }, { x: back.x, y: back.y, z: back.z });
			const hit = this.phys.castRay(ray, dist, true, undefined, undefined, this.collider, this.body);
			if (hit) reach = Math.max(0.75, hit.timeOfImpact - 0.22);
		}
		this.camReach = this.camReach == null ? reach : reach < this.camReach ? reach : damp(this.camReach, reach, 5, dt);
		camera.position.copy(shoulder).addScaledVector(back, this.camReach);
		camera.position.y = Math.max(camera.position.y, this.groundAt(camera.position.x, camera.position.z) + 0.25);
		camera.lookAt(shoulder.x - back.x * 6, shoulder.y - back.y * 6, shoulder.z - back.z * 6);
		const fov = (riding ? 62 : THREE.MathUtils.lerp(58, 66, Math.min(1, this.speed / RUN))) + (portrait ? 10 : 0);
		if (Math.abs(camera.fov - fov) > 0.05) {
			camera.fov = damp(camera.fov, fov, 4, dt);
			camera.updateProjectionMatrix();
		}
	}

	_checkArrival() {
		const o = this.objective;
		if (!o || this._arrived) return;
		if (o.kind !== "goto" && o.kind !== "ride") return;
		if (o.kind === "ride" && this.riding !== o.ride) return;
		const p = toScene(o.at, this.groundY);
		if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) <= (o.radius || 4)) {
			this._arrived = true;
			this.cb.onArrive?.(o, this.riding);
		}
	}

	// A look objective: stand in range and hold the view on the target.
	_checkLook(dt, camera) {
		const o = this.objective;
		if (o?.kind !== "look_at" || o.pano_node || this._arrived) return;
		const from = toScene(o.from);
		const inRange = !this.blocked && Math.hypot(from.x - this.pos.x, from.z - this.pos.z) <= (o.radius || 6);
		const target = toScene(o.target, o.target[2] ?? this.groundY);
		const dir = this._w.copy(target).sub(camera.position).normalize();
		const on = inRange && camera.getWorldDirection(this._v).dot(dir) >= Math.cos(LOOK_CONE);
		const held = THREE.MathUtils.clamp((this._lookHeld || 0) + (on ? dt : -dt * 2) * 1000, 0, o.hold_ms);
		if (held !== this._lookHeld) {
			this._lookHeld = held;
			this.cb.onLook?.(held / o.hold_ms);
		}
		if (held >= o.hold_ms) {
			this._arrived = true;
			this.cb.onLooked?.(o);
		}
	}

	// A staged figure is there only while its mission asks for it, and never seen from close by.
	_stepStaging(dt) {
		for (const a of this.stagings) {
			const during = a.mission === this.missionId && a.spec.visible_during?.includes(this.objective?.id);
			const far = Math.hypot(a.group.position.x - this.pos.x, a.group.position.z - this.pos.z) >= (a.spec.min_view_distance_m ?? 0);
			a.group.visible = !!during && far;
			if (a.group.visible) a.mixer.update(dt);
		}
	}

	// First time the player comes near a named place.
	_checkPlaces() {
		if (!this.objective) return;
		for (const place of this.missions.places || []) {
			if (this.visited.has(place.id) || (place.era && place.era !== this.era)) continue;
			if (place.missions && !place.missions.includes(this.missionId)) continue;
			if (place.at[2] != null && Math.abs(place.at[2] - this.pos.y) > INTERACT_HEIGHT) continue;
			const range = place.radius || PLACE_RANGE;
			if (Math.hypot(place.at[0] - this.pos.x, -place.at[1] - this.pos.z) > range) continue;
			this.visited.add(place.id);
			this.cb.onPlace?.(place);
		}
	}

	hud() {
		return {
			x: this.pos.x,
			y: -this.pos.z,
			yaw: this.riding ? this.rides.get(this.riding).heading : this.facing,
			camYaw: this.yaw,
			riding: this.riding,
			waypoint: this.waypoint || null,
			rides: [...this.rides.values()].filter((r) => r.group.visible).map((r) => [r.group.position.x, -r.group.position.z]),
			records: [...this.records.values()].filter((r) => r.group.visible).map((r) => r.spec.at),
			people: [...this.storyNpcs.values()].filter((n) => n.group.visible).map((n) => n.spec.at),
		};
	}

	dispose() {
		this.ktx?.dispose();
		this.root.traverse((o) => {
			o.geometry?.dispose?.();
			const m = o.material;
			if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose?.());
		});
	}
}

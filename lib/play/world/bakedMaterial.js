// The one world shader. Light is already baked into the textures, so it costs almost nothing:
// sample, pick the era, apply the grade and the haze. The era wipe spreads out from the player.

import { Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ShaderMaterial, Vector3 } from "three";

export const CLASS_IDS = { stone: 1, mud: 2, teak: 3 };

// uResolveY once a restoration has finished: above anything a site can hold.
export const RESOLVED_Y = 10000;

// Shared by every material, so one write moves the whole world.
export function createWorldUniforms() {
	return {
		uFrom: { value: 0 }, // era outside the wipe: 0 today, 1 for the historical era
		uTo: { value: 0 }, // era inside the wipe
		uMuteFrom: { value: 0 }, // how far a later past era has drained the colour, outside the wipe
		uMuteTo: { value: 0 }, // and inside it
		uRadius: { value: 0 },
		uCenter: { value: new Vector3() },
		uResolved: { value: [0, 0, 0, 0, 0] }, // per material class: 0 unresolved, 1 restored
		uResolveY: { value: RESOLVED_Y }, // height the restoration has climbed to
		uTime: { value: 0 },
		uFogNow: { value: new Color("#b8cad8") },
		uFogThen: { value: new Color("#e6c093") }, // a light late-afternoon haze, kept thin so far things stay sharp
		uFogDensity: { value: 0.0018 },
		uDetailScale: { value: 0.43 }, // repeats of the ground grain per metre
		uSunDir: { value: new Vector3(0.4, 0.6, 0.5).normalize() }, // for the few surfaces drawn in code, not baked
	};
}

const VERT = /* glsl */ `
attribute float _class;
varying vec2 vUv;
varying vec3 vWorld;
varying float vClass;
#ifdef FACADE
varying vec3 vBox, vSize, vFace, vNrm;
varying float vSeed;
#endif
#ifdef FLATTEN
uniform float uFrom, uTo, uRadius, uFlatY;
uniform vec3 uCenter;
#endif
void main() {
	vUv = uv;
	#ifdef USE_INSTANCING
		vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
	#else
		vec4 w = modelMatrix * vec4(position, 1.0);
	#endif
	#ifdef FLATTEN
		// Today the ditch and the banks are gone: the ground is level, and the era wipe carries it.
		float wipe = 1.0 - smoothstep(uRadius - 7.0, uRadius, distance(w.xyz, uCenter));
		w.y = mix(uFlatY, w.y, mix(uFrom, uTo, wipe));
	#endif
	vWorld = w.xyz;
	vClass = _class;
	#if defined(FACADE) && defined(USE_INSTANCING)
		// A unit box (y 0 to 1) stretched per instance: keep the box position, its size in metres,
		// the face it belongs to and a number per building for its colour and window rhythm.
		vBox = position;
		vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
		vFace = normal;
		vNrm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
		vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
	#endif
	gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tNow;
uniform sampler2D tThen;
uniform sampler2D tDetail;
uniform float uFrom, uTo, uMuteFrom, uMuteTo, uRadius, uResolveY, uTime, uFogDensity, uDetailScale;
uniform float uResolved[5];
uniform vec3 uCenter, uFogNow, uFogThen, uSunDir;
#ifdef HAS_TINT
uniform vec3 uTint;
#endif
varying vec2 vUv;
varying vec3 vWorld;
varying float vClass;
#ifdef FACADE
varying vec3 vBox, vSize, vFace, vNrm;
varying float vSeed;
#endif
#ifdef HOLES
uniform vec4 uHoles[HOLES];
uniform int uHoleCount;
#endif

float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }

#ifdef FACADE
// 1 inside [a, b], with edges softened by one pixel so far windows do not shimmer.
float band(float x, float a, float b) {
	float w = max(fwidth(x), 1e-4);
	return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0);
}
// Today's city: plain concrete blocks in the painted colours of Bengaluru streets, with a window
// grid, sunshades and rolling shutters on the ground floor. Drawn here, so nothing is downloaded.
vec3 facade() {
	vec3 n = normalize(vNrm);
	float light = 0.66 + 0.34 * max(dot(n, normalize(vec3(uSunDir.x, 0.65, uSunDir.z))), 0.0);
	float s = vSeed;
	vec3 wall = s < 0.18 ? vec3(0.87, 0.83, 0.72) : s < 0.32 ? vec3(0.91, 0.80, 0.50) : s < 0.45 ? vec3(0.86, 0.66, 0.60)
		: s < 0.57 ? vec3(0.64, 0.76, 0.83) : s < 0.72 ? vec3(0.90, 0.90, 0.88) : s < 0.84 ? vec3(0.67, 0.80, 0.69) : vec3(0.82, 0.63, 0.40);
	if (abs(vFace.y) > 0.5) return vec3(0.50, 0.49, 0.47) * (0.92 + 0.08 * hash(floor(vWorld * 0.5))) * mix(1.0, 0.92, vFace.y < 0.0 ? 1.0 : 0.0);
	float h = vBox.y * vSize.y;
	float u = abs(vFace.x) > 0.5 ? (vBox.z + 0.5) * vSize.z : (vBox.x + 0.5) * vSize.x;
	float span = abs(vFace.x) > 0.5 ? vSize.z : vSize.x;
	float storey = 3.2, bay = 2.8 + floor(s * 4.0) * 0.4;
	float level = floor(h / storey), fy = h - level * storey;
	float fx = mod(u - mod(span, bay) * 0.5, bay);
	float inside = band(u, 0.7, span - 0.7) * band(h, 0.0, vSize.y - 0.9);
	vec3 col = wall;
	// Ground floor: shops behind grey rolling shutters, every bay.
	float shop = inside * (1.0 - step(1.0, level)) * band(fx, 0.25, bay - 0.25) * band(fy, 0.15, 2.65);
	vec3 shutter = vec3(0.46, 0.47, 0.48) * (0.9 + 0.1 * sin(h * 42.0));
	// Upper floors: a window per bay under a concrete sunshade.
	float upper = inside * step(1.0, level);
	float win = upper * band(fx, 0.75, bay - 0.75) * band(fy, 0.95, 2.35);
	float shade = upper * band(fx, 0.55, bay - 0.55) * band(fy, 2.35, 2.55);
	vec3 glass = mix(vec3(0.10, 0.13, 0.16), vec3(0.30, 0.36, 0.42), smoothstep(0.95, 2.35, fy) * 0.6 + hash(vec3(level, floor(u / bay), s)) * 0.25);
	col = mix(col, shutter, shop);
	col = mix(col, glass, win);
	col *= 1.0 - 0.28 * shade;
	// Under the sunshade, a strip of shadow on the wall and glass.
	col *= 1.0 - 0.22 * upper * band(fx, 0.55, bay - 0.55) * band(fy, 2.05, 2.35);
	// Parapet line, grime at the foot, and streaks of monsoon staining.
	col *= 1.0 - 0.12 * band(h, vSize.y - 0.95, vSize.y - 0.8);
	col *= mix(0.78, 1.0, smoothstep(0.0, 1.8, h));
	col *= 1.0 - 0.07 * hash(vec3(floor(u * 1.5), s, 0.0)) * smoothstep(vSize.y, vSize.y - 6.0, h);
	// Far away the pattern is finer than a pixel: settle on its average instead of flickering.
	float far = smoothstep(0.25, 0.9, fwidth(u) + fwidth(h));
	col = mix(col, mix(wall, glass, 0.22) * 0.94, far);
	return col * light;
}
#endif

// The atlases are already tone mapped through the scene's own view, so both grades stay gentle.
// The past is late afternoon: sunlit faces warm, shade a little cooler and lifted so a front in
// shade still reads. The old grade tinted shade purple and doubled it, which turned the ground into
// red and purple blotches and the palace front to mud.
vec3 gradeThen(vec3 c) {
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	vec3 warm = c * vec3(1.10, 0.99, 0.84);
	vec3 shade = c * vec3(0.97, 0.98, 1.03) + vec3(0.010, 0.009, 0.010);
	c = mix(shade, warm, smoothstep(0.04, 0.45, l));
	return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.05);
}
// Today: the bake as it is, a touch cooler.
vec3 gradeNow(vec3 c) {
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	return mix(vec3(l), c, 0.97) * vec3(0.99, 1.0, 1.015);
}

void main() {
	#ifdef HOLES
		// A coarse layer gives way wherever a cell's full detail is standing. (x0, y0, x1, y1), Blender axes.
		for (int i = 0; i < uHoleCount; i++) {
			vec4 h = uHoles[i];
			if (vWorld.x > h.x && vWorld.x < h.z && -vWorld.z > h.y && -vWorld.z < h.w) discard;
		}
	#endif
	float d = distance(vWorld, uCenter);
	float inside = 1.0 - smoothstep(uRadius - 7.0, uRadius, d);
	float era = mix(uFrom, uTo, inside);
	#ifdef ERA_THEN_ONLY
		if (era < 0.5) discard;
	#endif
	#ifdef ERA_NOW_ONLY
		if (era >= 0.5) discard;
	#endif
	vec4 sNow = texture2D(tNow, vUv);
	#ifdef USE_CUTOUT
		if (sNow.a < 0.5) discard;
	#endif
	vec3 col = sNow.rgb;
	#ifdef FACADE
		col = facade();
	#endif
	#ifdef HAS_TINT
		col *= uTint;
	#endif
	#ifdef HAS_THEN
		col = mix(col, texture2D(tThen, vUv).rgb, era);
	#endif
	#ifdef HAS_DETAIL
		// The packed earth of the past was baked with broad patches of red and purple that read as
		// smears from the ground. Pull each pixel part way to the colour of its surroundings (a blurred
		// read of the same atlas, about six metres across), so the grain below carries the surface.
		{
			vec3 around = textureLod(tNow, vUv, 5.5).rgb;
			#ifdef HAS_THEN
				around = mix(around, textureLod(tThen, vUv, 5.5).rgb, era);
			#endif
			float dev = length(col - around);
			col = mix(col, around, era * 0.45 * (1.0 - smoothstep(0.08, 0.22, dev)));
		}
		// The ground atlas is broad. Fine grain near the player keeps it from looking soft. One octave
		// only, and gentle: a second, ten-metre octave read as blotches.
		float camDist = distance(vWorld, cameraPosition);
		float near = 1.0 - smoothstep(14.0, 70.0, camDist);
		float grain = texture2D(tDetail, vWorld.xz * uDetailScale).r;
		// Today's lawn is grass, not soil: on green ground the grain is finer and greener, and the
		// mowing leaves broad light and dark stripes across the garden, as a kept lawn has.
		float green = smoothstep(0.02, 0.09, col.g - max(col.r, col.b * 1.1)) * (1.0 - era);
		float blades = texture2D(tDetail, vWorld.xz * uDetailScale * 3.7 + 0.37).r;
		float soil = mix(1.0, mix(0.78 + grain * 0.44, 0.7 + grain * 0.6, era), near);
		float lawnNear = 1.0 - smoothstep(10.0, 45.0, camDist);
		float grass = mix(1.0, 0.86 + (grain * 0.4 + blades * 0.6) * 0.28, lawnNear);
		float mow = 1.0 + 0.055 * (step(0.5, fract(vWorld.x / 3.6)) * 2.0 - 1.0) * (1.0 - smoothstep(60.0, 160.0, camDist));
		col *= mix(soil, grass * mow, green);
		col = mix(col, col * vec3(0.94, 1.04, 0.9), green * blades * 0.5 * lawnNear);
	#endif
	#ifdef HAS_CLASSES
		// The bake leaves deep shade under the eaves and inside the arcade almost black, so the
		// arches and the upper floor vanish into one dark band. Lift only the darkest tones, warm,
		// the way an eye adjusts to shade under a roof in daylight.
		{
			float sl = dot(col, vec3(0.2126, 0.7152, 0.0722));
			float lift = 1.0 - smoothstep(0.0, 0.2, sl);
			col = mix(col, sqrt(max(col, vec3(0.0)) * vec3(0.2, 0.18, 0.15)), lift * 0.6);
		}
		int k = int(vClass + 0.5);
		float done = k >= 0 && k < 5 ? uResolved[k] : 1.0;
		// In the past the Epocheye has not resolved the building yet: a pale scan, until it is restored.
		float climbing = 1.0 - smoothstep(uResolveY - 1.4, uResolveY, vWorld.y);
		float solid = mix(1.0 - era, 1.0, done * climbing);
		float l = dot(col, vec3(0.3, 0.6, 0.1));
		float lines = 0.5 + 0.5 * sin(vWorld.y * 7.0 - uTime * 1.4);
		float scanFade = 1.0 - smoothstep(10.0, 34.0, distance(vWorld, cameraPosition));
		vec3 scan = mix(vec3(0.035, 0.085, 0.12), vec3(0.30, 0.56, 0.62), pow(l, 0.8)) + vec3(0.012, 0.05, 0.06) * lines * scanFade;
		col = mix(scan, col, solid);
		float rim = done > 0.5 ? 1.0 - smoothstep(0.0, 1.4, abs(vWorld.y - uResolveY)) : 0.0;
		col += vec3(1.0, 0.72, 0.34) * rim * 0.9;
	#endif
	col = mix(gradeNow(col), gradeThen(col), era);
	// A crisp finish: a little more colour and contrast, so surfaces separate instead of blending.
	float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
	col = mix(vec3(lum), col, 1.14);
	col = (col - 0.18) * 1.07 + 0.18;
	// A later era in the same world: the sunset drains to a flat, papery daylight.
	float mute = mix(uMuteFrom, uMuteTo, inside);
	if (mute > 0.0) {
		float grey = dot(col, vec3(0.3, 0.6, 0.1));
		col = mix(col, vec3(grey) * vec3(1.03, 0.99, 0.91), mute * 0.74) * (1.0 - 0.05 * mute);
	}
	float edge = max(abs(uTo - uFrom), abs(uMuteTo - uMuteFrom)) * (1.0 - smoothstep(0.0, 9.0, abs(d - uRadius)));
	col += vec3(1.0, 0.62, 0.32) * edge * (0.45 + 0.55 * hash(floor(vWorld * 3.0)));
	float dist = distance(vWorld, cameraPosition);
	float fog = 1.0 - exp(-dist * uFogDensity);
	col = mix(col, mix(mix(uFogNow, uFogThen, era), vec3(0.76, 0.74, 0.68), mute * 0.8), fog);
	// The grade can push a channel below zero, and the sRGB step that follows calls pow on it.
	gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
	#include <colorspace_fragment>
}`;

// A small tiling grain for the ground, made here so there is no extra file to fetch.
export function createDetailTexture() {
	const size = 128;
	const base = new Float32Array(size * size);
	let seed = 1337;
	const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	for (let i = 0; i < base.length; i++) base[i] = rnd();
	const data = new Uint8Array(size * size * 4);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			let sum = 0;
			for (const [dx, dy, w] of [[0, 0, 0.4], [1, 0, 0.15], [-1, 0, 0.15], [0, 1, 0.15], [0, -1, 0.15]]) {
				sum += base[((y + dy + size) % size) * size + ((x + dx + size) % size)] * w;
			}
			const v = Math.round(Math.min(1, Math.max(0, (sum - 0.5) * 2.1 + 0.5)) * 255);
			data.set([v, v, v, 255], (y * size + x) * 4);
		}
	}
	const t = new DataTexture(data, size, size);
	t.wrapS = t.wrapT = RepeatWrapping;
	t.magFilter = LinearFilter;
	t.minFilter = LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.needsUpdate = true;
	return t;
}

// mode: "both" (today and the past), "then" (the past only), "now" (today only)
// flatY: this ground has relief in the past and lies level at that height today.
// holes: { uHoles, uHoleCount } rectangles this layer is cut away from.
// facade: instanced unit boxes drawn as today's city buildings (see facade() above).
export function createBakedMaterial(uniforms, { now, then = null, mode = "both", classes = false, cutout = false, doubleSide = false, detail = null, flatY = null, holes = null, facade = false, tint = null }) {
	const defines = {};
	if (facade) defines.FACADE = 1;
	if (tint) defines.HAS_TINT = 1;
	if (flatY !== null) defines.FLATTEN = 1;
	if (holes) defines.HOLES = holes.uHoles.value.length;
	if (detail) defines.HAS_DETAIL = 1;
	if (then) defines.HAS_THEN = 1;
	if (classes) defines.HAS_CLASSES = 1;
	if (cutout) defines.USE_CUTOUT = 1;
	if (mode === "then") defines.ERA_THEN_ONLY = 1;
	if (mode === "now") defines.ERA_NOW_ONLY = 1;
	return new ShaderMaterial({
		defines,
		vertexShader: VERT,
		fragmentShader: FRAG,
		toneMapped: false,
		side: doubleSide || cutout ? DoubleSide : undefined,
		uniforms: { ...uniforms, ...(holes || {}), uFlatY: { value: flatY ?? 0 }, tNow: { value: now }, tThen: { value: then }, tDetail: { value: detail }, uTint: { value: new Color(...(tint || [1, 1, 1])) } },
	});
}

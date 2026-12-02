"use client";

// The next site on /play as a living cloud of points: its laser scan (the same file the Epocheye
// home page uses) gathers out of drifting dust when it comes into view, then turns slowly and
// glints. Plain three.js, fetched only when the section is near (late.jsx). It paints over the
// still picture of the same scan, which stays as the fallback: no WebGL, no file, or reduced motion
// before the first frame. Under reduced motion the cloud is drawn once, gathered, and still.
// It stops drawing while off screen or in a hidden tab.

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

const VERT = /* glsl */ `
	uniform float uT;
	uniform float uTime;
	uniform float uSize;
	uniform float uScan;
	attribute vec3 aFrom;
	attribute float aRand;
	varying float vGlow;
	varying float vFade;
	void main() {
		// Each point leaves the dust at its own moment, so the temple gathers rather than appears.
		float t = clamp((uT - aRand * 0.45) / 0.55, 0.0, 1.0);
		t = t * t * (3.0 - 2.0 * t);
		vec3 p = mix(aFrom, position, t);
		float flight = sin(t * 3.14159);
		p += flight * (0.25 + aRand * 0.35) * vec3(sin(p.y * 2.1 + aRand * 6.0 + uTime * 0.7), cos(p.x * 1.7 + aRand * 4.0), sin(p.z * 1.9 + uTime * 0.5));
		// Once gathered, a faint breath.
		p += (1.0 - flight) * t * 0.006 * vec3(sin(uTime * 1.3 + aRand * 40.0), cos(uTime * 1.1 + aRand * 30.0), 0.0);
		// A band of light climbs the stones, like the scanner passing.
		vGlow = (1.0 - smoothstep(0.0, 0.09, abs(position.y - uScan))) * t;
		vFade = 0.35 + 0.65 * t;
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = uSize * (0.6 + aRand * 0.8) * (1.0 + vGlow * 0.8) / -mv.z;
	}
`;

const FRAG = /* glsl */ `
	varying float vGlow;
	varying float vFade;
	void main() {
		vec2 c = gl_PointCoord - 0.5;
		float d = length(c);
		if (d > 0.5) discard;
		float a = smoothstep(0.5, 0.0, d);
		vec3 gold = vec3(0.86, 0.72, 0.46);
		vec3 hot = vec3(1.0, 0.8, 0.18);
		gl_FragColor = vec4(mix(gold, hot, vGlow), a * vFade * (0.55 + vGlow * 0.45));
	}
`;

function hasWebGL() {
	try {
		const c = document.createElement("canvas");
		return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
	} catch {
		return false;
	}
}

export default function NextCloud({ src }) {
	const box = useRef(null);
	const [shown, setShown] = useState(false);

	useEffect(() => {
		const el = box.current;
		if (!el || !hasWebGL()) return undefined;
		const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const phone = window.matchMedia("(max-width: 767px)").matches;
		let alive = true;
		let renderer = null;
		let frame = 0;
		let cleanup = () => {};

		fetch(src)
			.then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
			.then((buf) => {
				if (!alive) return;
				const cloud = new Int16Array(buf);
				const total = cloud.length / 3;
				// Fewer points on phones: every other one.
				const step = phone ? 2 : 1;
				const n = Math.floor(total / step);
				const pos = new Float32Array(n * 3);
				const from = new Float32Array(n * 3);
				const rand = new Float32Array(n);
				const S = 1 / 32767;
				for (let i = 0; i < n; i += 1) {
					const k = i * step * 3;
					pos[i * 3] = cloud[k] * S;
					pos[i * 3 + 1] = cloud[k + 1] * S;
					pos[i * 3 + 2] = cloud[k + 2] * S;
					// The dust it gathers from: a wide, flat drift around it.
					const th = Math.random() * Math.PI * 2;
					const r = 1.4 + Math.random() * 2.2;
					from[i * 3] = Math.cos(th) * r;
					from[i * 3 + 1] = (Math.random() - 0.5) * 1.6;
					from[i * 3 + 2] = Math.sin(th) * r;
					rand[i] = Math.random();
				}
				const geo = new THREE.BufferGeometry();
				geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
				geo.setAttribute("aFrom", new THREE.BufferAttribute(from, 3));
				geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				const mat = new THREE.ShaderMaterial({
					vertexShader: VERT,
					fragmentShader: FRAG,
					transparent: true,
					depthWrite: false,
					blending: THREE.AdditiveBlending,
					uniforms: { uT: { value: still ? 1 : 0 }, uTime: { value: 0 }, uSize: { value: (phone ? 15 : 8) * dpr }, uScan: { value: -2 } },
				});
				const points = new THREE.Points(geo, mat);
				const turn = new THREE.Group();
				turn.add(points);
				turn.rotation.x = 0.22;
				const scene = new THREE.Scene();
				scene.add(turn);
				const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);

				renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "low-power" });
				renderer.setPixelRatio(dpr);
				renderer.setClearColor(0x060403, 1);
				el.appendChild(renderer.domElement);

				// Frame the temple in the upper part of the section, clear of the words at the foot.
				const fit = () => {
					const w = el.clientWidth;
					const h = el.clientHeight;
					if (!w || !h) return;
					renderer.setSize(w, h, false);
					camera.aspect = w / h;
					const wide = w / h > 1;
					// On narrow screens, fit the temple (about 2 units across) with a little room each side.
					const d = wide ? 4.2 : Math.max(4.2, 1.4 / (Math.tan((34 * Math.PI) / 360) * camera.aspect));
					camera.position.set(0, 0, d);
					camera.updateProjectionMatrix();
					turn.position.y = wide ? 0.42 : 0.55 * (d / 4.2);
				};
				fit();
				const ro = new ResizeObserver(fit);
				ro.observe(el);

				let visible = true;
				let started = 0;
				let last = 0;
				const draw = (now) => {
					if (!started) started = now;
					const s = (now - started) / 1000;
					const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
					last = now;
					mat.uniforms.uTime.value = s;
					mat.uniforms.uT.value = Math.min(1, s / 3.2);
					// The scanner band passes every eight seconds, from the plinth to the top.
					mat.uniforms.uScan.value = -0.9 + ((s % 8) / 8) * 1.9;
					turn.rotation.y += dt * 0.12;
					renderer.render(scene, camera);
				};
				const loop = (now) => {
					frame = 0;
					if (!alive) return;
					draw(now);
					if (visible && document.visibilityState === "visible") frame = requestAnimationFrame(loop);
				};
				const resume = () => {
					if (!still && !frame && visible && document.visibilityState === "visible") {
						last = 0;
						frame = requestAnimationFrame(loop);
					}
				};
				const io = new IntersectionObserver(([e]) => {
					visible = e.isIntersecting;
					resume();
				});
				io.observe(el);
				document.addEventListener("visibilitychange", resume);

				if (still) {
					turn.rotation.y = 0.6;
					renderer.render(scene, camera);
				} else frame = requestAnimationFrame(loop);
				setShown(true);

				cleanup = () => {
					io.disconnect();
					ro.disconnect();
					document.removeEventListener("visibilitychange", resume);
					geo.dispose();
					mat.dispose();
				};
			})
			.catch(() => {
				// The still picture stays.
			});

		return () => {
			alive = false;
			if (frame) cancelAnimationFrame(frame);
			cleanup();
			if (renderer) {
				renderer.dispose();
				renderer.domElement.remove();
			}
		};
	}, [src]);

	return <div ref={box} className={`ps-cloud${shown ? " is-on" : ""}`} aria-hidden="true" />;
}

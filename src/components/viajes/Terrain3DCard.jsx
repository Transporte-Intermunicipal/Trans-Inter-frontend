import { useEffect, useRef, useState } from 'react';
import {
  ATLAS_PRIMARY_CITIES,
  buildRoutePoints,
  interpolateGeoPoints,
  loadColombiaGeoJson,
  normalizeCityKey,
  resolveCityCoords,
} from '../../utils/colombiaGeo';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;

function inRing(x, y, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i];
    const b = r[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
      c = !c;
    }
  }
  return c;
}

function landAt(x, y, features) {
  return features.some((f) =>
    f.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((ring) => inRing(x, y, ring)))
  );
}

function heightAt(x, y) {
  let ridge = 0;
  for (const [offset, width, amp] of [
    [-1.05, 0.39, 0.49],
    [0, 0.45, 0.72],
    [0.86, 0.47, 0.6],
  ]) {
    const center = -75.85 + (y - 2) * 0.3 + offset + 0.22 * Math.sin(y * 1.2);
    ridge += amp * Math.exp(-(((x - center) / width) ** 2)) * Math.exp(-(((y - 4.6) / 5.1) ** 2));
  }
  const grain =
    0.11 * Math.sin(x * 13 + y * 5) * Math.cos(y * 11 - x * 3) +
    0.055 * Math.sin(x * 25 - y * 17);
  return Math.max(0.035, 0.07 + ridge * (0.88 + grain * 0.55) + grain * 0.12);
}

export function Terrain3DCard({
  origen,
  destino,
  routePoints = null,
  fraction: externalFraction = null,
  showPlay = true,
}) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const ctlRef = useRef(null);

  const [orbit, setOrbit] = useState(false);
  const [follow, setFollow] = useState(false);
  const [flat, setFlat] = useState(false);
  const [quality, setQuality] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [statusPct, setStatusPct] = useState(0);

  const pointsRef = useRef([]);
  const fractionRef = useRef(0);
  const routeLabel =
    origen && destino ? `${origen} → ${destino}` : 'Colombia · Red nacional';

  useEffect(() => {
    const resolved = routePoints?.length > 1 ? routePoints : buildRoutePoints(origen, destino) || [];
    pointsRef.current = resolved;
    ctlRef.current?.syncPoints(resolved);
  }, [origen, destino, routePoints]);

  useEffect(() => {
    if (Number.isFinite(externalFraction)) {
      fractionRef.current = clamp(externalFraction, 0, 1);
      ctlRef.current?.syncFraction(fractionRef.current);
    }
  }, [externalFraction]);

  useEffect(() => {
    const host = hostRef.current;
    const cv = canvasRef.current;
    if (!host || !cv) return undefined;
    const ctx = cv.getContext('2d');
    if (!ctx) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let features = [];
    let borders = [];
    let cells = [];
    let samples = [];
    let currentQuality = true;
    let yaw = -0.22;
    let tilt = 0.72;
    let zoom = 1.6;
    let routeCenter = [-74.7, 5.6];
    let routeZoom = 1.6;
    let isOrbit = false;
    let isFollow = false;
    let isFlat = false;
    let isPlay = false;
    let drag = null;
    let raf = 0;
    let last = 0;
    let lastDraw = 0;
    let dirty = true;
    let disposed = false;
    let visible = true;

    const rebuildCells = () => {
      cells = [];
      const n = currentQuality ? 84 : 31;
      const m = currentQuality ? 92 : 35;
      const x0 = -81;
      const x1 = -67;
      const y0 = -1;
      const y1 = 13.2;
      const dx = (x1 - x0) / n;
      const dy = (y1 - y0) / m;

      const rows = Array.from({ length: m + 1 }, (_, j) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const x = x0 + i * dx;
          const y = y0 + j * dy;
          const on = landAt(x, y, features);
          return [x, y, on ? heightAt(x, y) : 0, on];
        })
      );

      for (let j = 0; j < m; j++) {
        for (let i = 0; i < n; i++) {
          const a = rows[j][i];
          const b = rows[j][i + 1];
          const c = rows[j + 1][i + 1];
          const d = rows[j + 1][i];
          for (const tri of [
            [a, b, c],
            [a, c, d],
          ]) {
            if (tri.filter((v) => v[3]).length < 2) continue;
            const h = tri.reduce((v, q) => v + q[2], 0) / 3;
            const shade = (tri[0][2] - tri[1][2]) * 95 + (tri[0][2] - tri[2][2]) * 65;
            cells.push({ p: tri, h, shade });
          }
        }
      }
      dirty = true;
      schedule();
    };

    const routePoint = (f) => {
      if (!samples.length) return routeCenter;
      const k = clamp(f, 0, 1) * (samples.length - 1);
      const i = Math.floor(k);
      const a = samples[i];
      const b = samples[Math.min(i + 1, samples.length - 1)];
      return a && b ? [mix(a[0], b[0], k - i), mix(a[1], b[1], k - i)] : routeCenter;
    };

    const draw = () => {
      const rect = cv.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (!w || !h) return;

      const d = Math.min(window.devicePixelRatio || 1, currentQuality ? 2 : 1);
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
        cv.width = Math.round(w * d);
        cv.height = Math.round(h * d);
      }
      ctx.setTransform(d, 0, 0, d, 0, 0);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#091b28');
      bg.addColorStop(0.55, '#122f3a');
      bg.addColorStop(1, '#071a24');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const target =
        isFollow && pointsRef.current.length ? routePoint(fractionRef.current) : routeCenter;
      const ca = Math.cos(yaw);
      const sa = Math.sin(yaw);
      const pitch = isFlat ? 1.53 : tilt;
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const scale = Math.min(w / 16, h / 13.6) * zoom * (isFollow ? 1.35 : 1);

      const project = (p) => {
        const x = p[0] - target[0];
        const y = p[1] - target[1];
        const z = (p[2] || 0) * (isFlat ? 0 : 1.5);
        const u = x * ca - y * sa;
        const v = x * sa + y * ca;
        const depth = v * cp - z * sp;
        const k = 1 / (1 + depth * 0.023);
        return [w * 0.5 + u * scale * k, h * 0.48 - (v * sp + z * cp) * scale * k, depth];
      };

      const polyPath = (pts) => {
        ctx.beginPath();
        pts.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
        ctx.closePath();
      };

      ctx.lineWidth = 0.65;
      for (let x = -80; x <= -68; x += 1) {
        const a = project([x, -1, 0]);
        const b = project([x, 13, 0]);
        ctx.strokeStyle = '#82c6cc15';
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      for (let y = 0; y <= 13; y++) {
        const a = project([-81, y, 0]);
        const b = project([-67, y, 0]);
        ctx.strokeStyle = '#82c6cc15';
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }

      const tris = cells
        .map((c) => ({ ...c, q: c.p.map(project) }))
        .sort((a, b) => b.q.reduce((n, v) => n + v[2], 0) - a.q.reduce((n, v) => n + v[2], 0));

      for (const cell of tris) {
        const a = clamp(cell.h * 1.4, 0, 1);
        const k = cell.shade;
        ctx.fillStyle = `rgb(${clamp(Math.round(mix(25, 153, a) + k), 0, 255)},${clamp(
          Math.round(mix(68, 156, a) + k),
          0,
          255
        )},${clamp(Math.round(mix(64, 128, a) + k), 0, 255)})`;
        polyPath(cell.q);
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle;
        ctx.stroke();
      }

      const surface = (p) => project([p[0], p[1], heightAt(p[0], p[1]) + 0.065]);
      const strokeLine = (q, color, width, dash = []) => {
        if (q.length < 2) return;
        ctx.beginPath();
        q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.setLineDash([]);
      };

      for (const ring of borders) {
        const segments = [];
        let seg = [];
        for (const p of ring) {
          if (p[0] < -81 || p[0] > -67 || p[1] < -1 || p[1] > 13.2) {
            if (seg.length > 1) segments.push(seg);
            seg = [];
          } else {
            seg.push(surface(p));
          }
        }
        if (seg.length > 1) segments.push(seg);
        for (const q of segments) strokeLine(q, '#a4cdb45c', 0.9);
      }

      const pts = pointsRef.current;
      if (pts.length > 1 && samples.length > 1) {
        const sampled = samples.map(surface);
        strokeLine(sampled, '#050e19a0', 8);
        strokeLine(sampled, '#6acfc940', 6);
        strokeLine(sampled, '#c0efca', 2.2, pts.length === 2 ? [5, 4] : []);
        const done = sampled.slice(0, Math.floor(fractionRef.current * 150) + 1);
        strokeLine(done, '#ecffc3', 3.8);

        const pos = surface(routePoint(fractionRef.current));
        const nextPt = surface(routePoint(Math.min(1, fractionRef.current + 0.008)));
        const prevPt = surface(routePoint(Math.max(0, fractionRef.current - 0.008)));
        ctx.save();
        ctx.translate(pos[0], pos[1]);
        ctx.shadowColor = '#d8ffad';
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#e4ffc0';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.rotate(Math.atan2(nextPt[1] - prevPt[1], nextPt[0] - prevPt[0]) + Math.PI / 2);
        ctx.fillStyle = '#12342f';
        ctx.fillRect(-4, -6, 8, 12);
        ctx.fillStyle = '#b7d9c7';
        ctx.fillRect(-3, -5, 6, 3);
        ctx.restore();
      }

      const cityPins = [...ATLAS_PRIMARY_CITIES];
      const seenKeys = new Set(cityPins.map(([name]) => normalizeCityKey(name)));
      for (const label of [origen, destino]) {
        const key = normalizeCityKey(label);
        const coords = resolveCityCoords(label);
        if (key && coords && !seenKeys.has(key)) {
          seenKeys.add(key);
          cityPins.push([label, coords]);
        }
      }

      const originNorm = normalizeCityKey(origen);
      const destNorm = normalizeCityKey(destino);

      for (const [name, p] of cityPins) {
        const v = surface(p);
        const key = normalizeCityKey(name);
        const on = key === originNorm || key === destNorm;
        const offset = name === 'Cúcuta' ? -24 : 0;
        ctx.strokeStyle = on ? '#eaffca' : '#79b8af';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(v[0], v[1]);
        ctx.lineTo(v[0], v[1] - 13 + offset);
        ctx.stroke();
        ctx.fillStyle = on ? '#eaffca' : '#a4cfc4';
        ctx.beginPath();
        ctx.arc(v[0], v[1], on ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `${on ? 700 : 500} ${on ? 12 : 10}px system-ui`;
        const tw = ctx.measureText(name).width;
        ctx.fillStyle = '#081d27d9';
        ctx.fillRect(v[0] + 5, v[1] - 26 + offset, tw + 12, 19);
        ctx.fillStyle = on ? '#f2ffdc' : '#c0ddd7';
        ctx.fillText(name, v[0] + 11, v[1] - 13 + offset);
      }

      const vign = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        Math.min(w, h) * 0.26,
        w * 0.5,
        h * 0.45,
        Math.max(w, h) * 0.66
      );
      vign.addColorStop(0, '#0000');
      vign.addColorStop(1, '#020c17aa');
      ctx.fillStyle = vign;
      ctx.fillRect(0, 0, w, h);
    };

    const frame = (ts) => {
      raf = 0;
      if (disposed || !host.isConnected) return;
      const dt = last ? Math.min(45, ts - last) : 0;
      last = ts;
      if (isOrbit && !reduced.matches) {
        yaw += dt * 0.00018;
        dirty = true;
      }
      if (isPlay && !reduced.matches && pointsRef.current.length > 1) {
        fractionRef.current = Math.min(1, fractionRef.current + dt / 22000);
        setStatusPct(Math.round(fractionRef.current * 100));
        if (fractionRef.current === 1) {
          isPlay = false;
          setPlaying(false);
        }
        dirty = true;
      }
      if (dirty && ts - lastDraw >= (currentQuality ? 32 : 45)) {
        draw();
        lastDraw = ts;
        dirty = false;
      }
      if (dirty || isOrbit || isPlay) schedule();
    };

    function schedule() {
      if (!raf && !disposed && visible) {
        raf = requestAnimationFrame(frame);
      }
    }

    const ro = new ResizeObserver(() => {
      dirty = true;
      schedule();
    });
    ro.observe(cv);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        last = 0;
        dirty = true;
        schedule();
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(host);

    const onPointerDown = (e) => {
      drag = [e.clientX, e.clientY];
      isOrbit = false;
      setOrbit(false);
      cv.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (!drag) return;
      yaw += (e.clientX - drag[0]) * 0.007;
      tilt = clamp(tilt + (e.clientY - drag[1]) * 0.004, 0.35, 1.48);
      drag = [e.clientX, e.clientY];
      dirty = true;
      schedule();
    };
    const onPointerEnd = () => {
      drag = null;
    };
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoom = clamp(zoom - e.deltaY * 0.001, 0.75, 4.2);
      dirty = true;
      schedule();
    };
    const onKeyDown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'].includes(e.key)) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft') yaw -= 0.12;
      if (e.key === 'ArrowRight') yaw += 0.12;
      if (e.key === 'ArrowUp') tilt = clamp(tilt + 0.1, 0.35, 1.48);
      if (e.key === 'ArrowDown') tilt = clamp(tilt - 0.1, 0.35, 1.48);
      if (e.key === '+') zoom = clamp(zoom + 0.15, 0.75, 4.2);
      if (e.key === '-') zoom = clamp(zoom - 0.15, 0.75, 4.2);
      dirty = true;
      schedule();
    };

    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointermove', onPointerMove);
    cv.addEventListener('pointerup', onPointerEnd);
    cv.addEventListener('pointercancel', onPointerEnd);
    cv.addEventListener('lostpointercapture', onPointerEnd);
    cv.addEventListener('wheel', onWheel, { passive: false });
    cv.addEventListener('keydown', onKeyDown);

    loadColombiaGeoJson().then((geo) => {
      if (disposed || !geo) return;
      features = (geo.features || []).map((f) =>
        f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]
      );
      borders = features.flatMap((f) => f.map((p) => p[0]));
      rebuildCells();
    });

    ctlRef.current = {
      syncPoints(pts) {
        samples = pts.length > 1 ? Array.from({ length: 151 }, (_, i) => interpolateGeoPoints(pts, i / 150)) : [];
        if (pts.length > 1) {
          let minLon = Infinity;
          let maxLon = -Infinity;
          let minLat = Infinity;
          let maxLat = -Infinity;
          for (const [lon, lat] of pts) {
            if (lon < minLon) minLon = lon;
            if (lon > maxLon) maxLon = lon;
            if (lat < minLat) minLat = lat;
            if (lat > maxLat) maxLat = lat;
          }
          routeCenter = [(minLon + maxLon) / 2, (minLat + maxLat) / 2];
          const span = Math.max(maxLon - minLon, (maxLat - minLat) * 1.25, 0.9);
          routeZoom = clamp(10.5 / (span + 1.4), 1.35, 3.6);
          zoom = routeZoom;
        } else {
          routeCenter = [-74.7, 5.6];
          routeZoom = 1.25;
          zoom = routeZoom;
        }
        dirty = true;
        schedule();
      },
      zoomBy(delta) {
        zoom = clamp(zoom + delta, 0.75, 4.2);
        dirty = true;
        schedule();
      },
      syncFraction(frac) {
        fractionRef.current = frac;
        setStatusPct(Math.round(frac * 100));
        dirty = true;
        schedule();
      },
      toggleOrbit() {
        isOrbit = !isOrbit && !reduced.matches;
        setOrbit(isOrbit);
        dirty = true;
        schedule();
      },
      toggleFollow() {
        isFollow = !isFollow;
        setFollow(isFollow);
        dirty = true;
        schedule();
      },
      toggleFlat() {
        isFlat = !isFlat;
        setFlat(isFlat);
        dirty = true;
        schedule();
      },
      toggleQuality() {
        currentQuality = !currentQuality;
        setQuality(currentQuality);
        rebuildCells();
      },
      reset() {
        yaw = -0.22;
        tilt = 0.72;
        zoom = routeZoom;
        isFollow = false;
        isFlat = false;
        isOrbit = false;
        setFollow(false);
        setFlat(false);
        setOrbit(false);
        dirty = true;
        schedule();
      },
      togglePlay() {
        if (pointsRef.current.length < 2) return;
        if (fractionRef.current >= 1) {
          fractionRef.current = 0;
          setStatusPct(0);
        }
        if (reduced.matches) {
          fractionRef.current = 1;
          setStatusPct(100);
          isPlay = false;
          setPlaying(false);
        } else {
          isPlay = !isPlay;
          setPlaying(isPlay);
        }
        dirty = true;
        schedule();
      },
    };

    const initPts = pointsRef.current;
    if (initPts.length > 1) ctlRef.current.syncPoints(initPts);
    schedule();

    return () => {
      disposed = true;
      ctlRef.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      cv.removeEventListener('pointerup', onPointerEnd);
      cv.removeEventListener('pointercancel', onPointerEnd);
      cv.removeEventListener('lostpointercapture', onPointerEnd);
      cv.removeEventListener('wheel', onWheel);
      cv.removeEventListener('keydown', onKeyDown);
    };
  }, [origen, destino]);

  const btnCls = (pressed) =>
    `rounded-[7px] border px-2.5 py-1.5 text-[11px] font-semibold transition ${
      pressed
        ? 'border-[#d9efb7] bg-[#d9efb7] text-[#142b2b]'
        : 'border-[#54716f] bg-[#18343c] text-[#d6e9dc] hover:bg-[#d9efb7] hover:text-[#142b2b]'
    }`;

  return (
    <div
      ref={hostRef}
      className="overflow-hidden rounded-[18px] border border-[#42635d] bg-[#0b2029] text-[#e5f2e6] shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-br from-[#132f38] to-[#0b2229] px-5 py-4">
        <div>
          <span className="block text-[10px] font-bold tracking-[0.16em] text-[#99c5bc] uppercase">
            ATLAS / EXPERIENCIA 3D
          </span>
          <strong className="mt-1 block text-lg tracking-[-0.04em] text-white">{routeLabel}</strong>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={btnCls(orbit)} aria-pressed={orbit} onClick={() => ctlRef.current?.toggleOrbit()}>
            Órbita
          </button>
          <button type="button" className={btnCls(follow)} aria-pressed={follow} onClick={() => ctlRef.current?.toggleFollow()}>
            Seguir
          </button>
          <button type="button" className={btnCls(flat)} aria-pressed={flat} onClick={() => ctlRef.current?.toggleFlat()}>
            Vista aérea
          </button>
          <button type="button" className={btnCls(quality)} aria-pressed={quality} onClick={() => ctlRef.current?.toggleQuality()}>
            {quality ? 'Ultra' : 'Ligero'}
          </button>
          <button type="button" className={btnCls(false)} aria-label="Acercar relieve" onClick={() => ctlRef.current?.zoomBy(0.35)}>
            +
          </button>
          <button type="button" className={btnCls(false)} aria-label="Alejar relieve" onClick={() => ctlRef.current?.zoomBy(-0.35)}>
            −
          </button>
          <button type="button" className={btnCls(false)} aria-label="Restablecer cámara" onClick={() => ctlRef.current?.reset()}>
            ↺
          </button>
          {showPlay ? (
            <button
              type="button"
              className={btnCls(playing)}
              aria-pressed={playing}
              onClick={() => ctlRef.current?.togglePlay()}
            >
              Simular
            </button>
          ) : null}
        </div>
      </div>

      <div className="relative h-[clamp(280px,40vw,440px)] bg-[#081b26]">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label="Mapa tridimensional ilustrativo de Colombia. Arrastra para rotar; flechas para cambiar cámara."
          className="block h-full w-full cursor-grab touch-pan-y active:cursor-grabbing"
        />
        <div className="pointer-events-none absolute top-4 right-4 flex h-11 w-11 flex-col items-center justify-center rounded-full border border-[#8db4ac]/50 bg-[#0b202b]/70 text-[10px] text-[#c7f4d6]">
          N <span className="text-base leading-none">↑</span>
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 flex items-center gap-2 rounded-md border border-[#6a9c91]/50 bg-[#081b26]/85 px-3 py-2 text-[10px] tracking-[0.09em] text-[#d9efb7]">
          <span className="block h-2 w-2 rounded-full bg-[#c9f5a6] shadow-[0_0_10px_#b8f19b]" />
          <span>
            {flat ? 'VISTA AÉREA' : 'VISTA 3D'} · {statusPct}% · SIMULACIÓN
          </span>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-[10px] text-[#9bb6b0]">
        <span>Natural Earth · relieve generado, no altimetría real · no GPS</span>
        <span>Arrastra para girar · Ctrl + rueda para zoom</span>
      </div>
    </div>
  );
}

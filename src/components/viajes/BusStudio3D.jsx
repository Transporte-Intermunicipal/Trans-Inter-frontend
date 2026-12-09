import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { formatDurationMinutes } from '../../utils/fechasBogota';
import {
  buildCoachMesh,
  createGpuRenderer,
  drawEnvironment,
  isSeatFreeState,
} from './viaMeshEngine';

const LazyStudioXR = lazy(() =>
  import('./StudioXRPanel').then((mod) => ({ default: mod.StudioXRPanel }))
);

function containsPoint(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

export function BusStudio3D({
  trip,
  seats = [],
  selectedIds = new Set(),
  onSelectSeat = null,
  compact = false,
  hideSideCopy = false,
  scrollProgress = null,
}) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const ctlRef = useRef(null);

  const [interior, setInterior] = useState(compact && seats.length > 0);
  const [autoSpin, setAutoSpin] = useState(!compact);
  const [film, setFilm] = useState(false);
  const [night, setNight] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [ultra, setUltra] = useState(true);
  const [pov, setPov] = useState(false);
  const [povSeatNum, setPovSeatNum] = useState(null);
  const [seatTip, setSeatTip] = useState('');
  const [xrOpen, setXrOpen] = useState(false);

  const origen = trip?.origen || 'Colombia';
  const destino = trip?.destino || 'Tu próximo destino';
  const modelo = trip?.modelo || 'VÍA Concept';
  const busLabel = trip?.bus || 'Flota VÍA';
  const capacidad = Number(trip?.capacidad) || 32;
  const distancia = Number(trip?.distancia) || 0;
  const duracion = Number(trip?.duracion) || 0;
  const libres = Number(trip?.libres ?? 0);
  const busVariant = Number(trip?.busVariant || trip?.id || 1);

  const stateRef = useRef({
    seats,
    selectedIds,
    onSelectSeat,
    capacidad,
    busVariant,
    interior,
    autoSpin,
    film,
    night,
    doorGoal: 0,
    sceneIdx,
    ultra,
    pov,
  });

  useEffect(() => {
    stateRef.current.seats = seats;
    stateRef.current.selectedIds = selectedIds;
    stateRef.current.onSelectSeat = onSelectSeat;
    stateRef.current.capacidad = capacidad;
    stateRef.current.busVariant = busVariant;
    ctlRef.current?.rebuildAndDraw();
  }, [seats, selectedIds, onSelectSeat, capacidad, busVariant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const gpu = createGpuRenderer();

    let yaw = 0.83;
    let pitch = stateRef.current.interior ? 0.75 : 0.36;
    let zoom = 1;
    let door = 0;
    let filmTime = 0;
    let roadTime = 0;
    let velocity = 0;
    let drag = null;
    let target = null;
    let raf = 0;
    let last = 0;
    let dirty = true;
    let disposed = false;
    let pick = [];
    let povSeat = null;

    let faces = buildCoachMesh({
      capacidad: stateRef.current.capacidad,
      busVariant: stateRef.current.busVariant,
      inside: stateRef.current.interior,
      seats: stateRef.current.seats,
      selectedIds: stateRef.current.selectedIds,
      door,
      night: stateRef.current.night,
      pov: stateRef.current.pov,
    });

    const rebuild = () => {
      faces = buildCoachMesh({
        capacidad: stateRef.current.capacidad,
        busVariant: stateRef.current.busVariant,
        inside: stateRef.current.interior,
        seats: stateRef.current.seats,
        selectedIds: stateRef.current.selectedIds,
        door,
        night: stateRef.current.night,
        pov: stateRef.current.pov,
      });
    };

    const draw = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const d = Math.min(window.devicePixelRatio || 1, stateRef.current.ultra ? 2.5 : 1);
      const cw = Math.round(r.width * d);
      const ch = Math.round(r.height * d);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const w = r.width;
      const h = r.height;
      ctx.clearRect(0, 0, w, h);

      if (!stateRef.current.interior) {
        drawEnvironment(ctx, w, h, stateRef.current.sceneIdx, stateRef.current.night, roadTime);
        if (stateRef.current.ultra) {
          const halo = ctx.createRadialGradient(w * 0.38, h * 0.26, 0, w * 0.38, h * 0.26, w * 0.68);
          halo.addColorStop(0, stateRef.current.night ? '#8ab9ec20' : '#d5f4f32e');
          halo.addColorStop(1, '#06131b00');
          ctx.fillStyle = halo;
          ctx.fillRect(0, 0, w, h);
        }
      }

      if (stateRef.current.pov) {
        const cap = stateRef.current.capacidad;
        const ordered = stateRef.current.seats.length
          ? stateRef.current.seats
          : Array.from({ length: cap }, (_, i) => ({ id: i + 1, numero: String(i + 1) }));
        const idx = Math.max(
          0,
          ordered.findIndex((s) => s.id === povSeat?.id)
        );
        const L = Math.max(10, Math.ceil(cap / 4) * 1.1 + 2.6);
        const cx = L / 2 - 1.75 - Math.floor(idx / 4) * 1.1;
        const cz = [-0.92, -0.39, 0.39, 0.92][idx % 4];
        const cy = 2.18;
        const focal = Math.min(w, h) * 0.8 * zoom;

        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, stateRef.current.night ? '#192b39' : '#91b9bf');
        grad.addColorStop(1, stateRef.current.night ? '#101b24' : '#d4e5d8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const camera = (p) => [p[2] - cz, p[1] - cy, p[0] - cx];
        const clip = (poly) => {
          const out = [];
          for (let j = 0; j < poly.length; j++) {
            const a = poly[j];
            const b = poly[(j + 1) % poly.length];
            const ia = a[2] >= 0.24;
            const ib = b[2] >= 0.24;
            if (ia) out.push(a);
            if (ia !== ib) {
              const q = (0.24 - a[2]) / (b[2] - a[2]);
              out.push(a.map((v, k) => v + (b[k] - v) * q));
            }
          }
          return out;
        };

        const polys = faces
          .map((f) => ({ f, p: clip(f.p.map(camera)) }))
          .filter((a) => a.p.length >= 3)
          .sort(
            (a, b) =>
              b.p.reduce((n, p) => n + p[2], 0) / b.p.length -
              a.p.reduce((n, p) => n + p[2], 0) / a.p.length
          );

        for (const { f, p } of polys) {
          ctx.beginPath();
          p.forEach(([px, py, pz], j) => {
            const xx = w * 0.5 + (px / pz) * focal;
            const yy = h * 0.49 - (py / pz) * focal;
            if (j) ctx.lineTo(xx, yy);
            else ctx.moveTo(xx, yy);
          });
          ctx.closePath();
          ctx.fillStyle = f.c;
          ctx.fill();
          ctx.strokeStyle = '#15292520';
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
        pick = [];
        return;
      }

      const a = Math.cos(yaw);
      const b = Math.sin(yaw);
      const s = Math.sin(pitch);
      const c = Math.cos(pitch);
      const R = ([x, y, z]) => {
        const depth = x * b + z * a;
        return [x * a - z * b, -(y * c - depth * s), depth * c + y * s];
      };

      const raw = faces.flatMap((f) => f.p.map(R));
      const xmin = Math.min(...raw.map((p) => p[0]));
      const xmax = Math.max(...raw.map((p) => p[0]));
      const ymin = Math.min(...raw.map((p) => p[1]));
      const ymax = Math.max(...raw.map((p) => p[1]));
      const scale =
        Math.min(w * 0.89 / Math.max(0.01, xmax - xmin), h * 0.86 / Math.max(0.01, ymax - ymin)) *
        zoom;
      const P = (v) => {
        const [rx, ry, rz] = R(v);
        return [w * 0.5 + (rx - (xmin + xmax) / 2) * scale, h * 0.49 + (ry - (ymin + ymax) / 2) * scale, rz];
      };

      ctx.save();
      ctx.translate(w * 0.5, h * 0.73);
      ctx.scale(1, 0.25);
      const shadowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.43);
      shadowGrad.addColorStop(0, '#03100fc0');
      shadowGrad.addColorStop(1, '#03100f00');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.43, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const sorted = faces
        .filter((f) => {
          if (!f.edge) return true;
          const [p, q, rr] = f.p;
          const u = q.map((v, i) => v - p[i]);
          const v = rr.map((val, i) => val - p[i]);
          const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          return n[0] * b * c + n[1] * s + n[2] * a * c > 0;
        })
        .map((f) => {
          const proj = f.p.map(P);
          return { ...f, p: proj, z: proj.reduce((acc, q) => acc + q[2], 0) / proj.length };
        })
        .sort((x, y) => x.z - y.z);

      pick = sorted;
      const frame = gpu?.render(faces, P, w, h, d);
      if (frame) {
        if (!stateRef.current.interior && stateRef.current.sceneIdx === 0) {
          ctx.save();
          ctx.globalAlpha = 0.13;
          ctx.translate(0, h * 1.47);
          ctx.scale(1, -0.45);
          ctx.drawImage(frame, 0, 0, w, h);
          ctx.restore();
        }
        ctx.drawImage(frame, 0, 0, w, h);
      } else {
        for (const f of sorted) {
          ctx.beginPath();
          f.p.forEach((pt, idx) => (idx ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])));
          ctx.closePath();
          ctx.fillStyle = f.c;
          ctx.fill();
          if (f.edge) {
            ctx.lineWidth = 0.45;
            ctx.strokeStyle = '#162c340c';
            ctx.stroke();
          }
        }
      }

      if (stateRef.current.interior && stateRef.current.seats.length > 0) {
        const L = Math.max(10, Math.ceil(stateRef.current.capacidad / 4) * 1.1 + 2.6);
        stateRef.current.seats.forEach((seat, idx) => {
          if (!isSeatFreeState(seat.estado)) return;
          const pt = P([L / 2 - 1.75 - Math.floor(idx / 4) * 1.1, 2.23, [-0.92, -0.39, 0.39, 0.92][idx % 4]]);
          ctx.font = '600 9px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#102d29d9';
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#eff9dc';
          ctx.fillText(String(seat.numero), pt[0], pt[1]);
        });
      }
    };

    const loop = (ts) => {
      raf = 0;
      if (disposed || !root.isConnected) return;
      const dt = last ? Math.min(45, ts - last) : 16;
      last = ts;

      if (!reduced.matches) {
        if (stateRef.current.sceneIdx === 2 && !stateRef.current.interior) {
          roadTime += dt * 0.001;
          dirty = true;
        }
        if (stateRef.current.film) {
          filmTime += dt;
          yaw += dt * 0.00034;
          pitch = 0.35 + 0.14 * Math.sin(filmTime / 2400);
          zoom = 1.04 + 0.1 * Math.sin(filmTime / 3200);
          dirty = true;
        } else if (stateRef.current.autoSpin && !stateRef.current.pov) {
          yaw += dt * 0.00027;
          dirty = true;
        }
        if (target) {
          const k = 1 - Math.exp(-dt / 135);
          yaw += (target.y - yaw) * k;
          pitch += (target.p - pitch) * k;
          zoom += (target.z - zoom) * k;
          dirty = true;
          if (Math.abs(target.y - yaw) + Math.abs(target.p - pitch) + Math.abs(target.z - zoom) < 0.008) {
            yaw = target.y;
            pitch = target.p;
            zoom = target.z;
            target = null;
          }
        }
        if (Math.abs(velocity) > 0.001 && !drag && !stateRef.current.pov) {
          yaw += velocity;
          velocity *= Math.pow(0.87, dt / 16);
          dirty = true;
        }
        if (Math.abs(stateRef.current.doorGoal - door) > 0.004) {
          door += (stateRef.current.doorGoal - door) * (1 - Math.exp(-dt / 125));
          rebuild();
          dirty = true;
        }
      } else {
        if (target) {
          yaw = target.y;
          pitch = target.p;
          zoom = target.z;
          target = null;
          dirty = true;
        }
        if (door !== stateRef.current.doorGoal) {
          door = stateRef.current.doorGoal;
          rebuild();
          dirty = true;
        }
        velocity = 0;
      }

      if (dirty) {
        dirty = false;
        draw();
      }
      if (
        (stateRef.current.sceneIdx === 2 && !stateRef.current.interior && !reduced.matches) ||
        stateRef.current.autoSpin ||
        stateRef.current.film ||
        target ||
        Math.abs(velocity) > 0.001 ||
        Math.abs(stateRef.current.doorGoal - door) > 0.004
      ) {
        raf = requestAnimationFrame(loop);
      }
    };

    const scheduleDraw = () => {
      dirty = true;
      if (!raf && !disposed) raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(scheduleDraw);
    ro.observe(canvas);

    const stopMotion = () => {
      stateRef.current.film = false;
      stateRef.current.autoSpin = false;
      target = null;
      velocity = 0;
      setFilm(false);
      setAutoSpin(false);
    };

    const onPointerDown = (e) => {
      if (stateRef.current.pov) return;
      stopMotion();
      drag = [e.clientX, e.clientY, e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (!drag) return;
      velocity = (e.clientX - drag[0]) * 0.009;
      yaw += velocity;
      pitch = Math.max(0.12, Math.min(1.15, pitch + (e.clientY - drag[1]) * 0.006));
      drag = [e.clientX, e.clientY, drag[2], drag[3]];
      scheduleDraw();
    };

    const onPointerUp = (e) => {
      if (
        drag &&
        !stateRef.current.pov &&
        stateRef.current.interior &&
        stateRef.current.onSelectSeat &&
        Math.hypot(e.clientX - drag[2], e.clientY - drag[3]) < 6
      ) {
        const rect = canvas.getBoundingClientRect();
        const pt = [e.clientX - rect.left, e.clientY - rect.top];
        const hit = [...pick].reverse().find((q) => containsPoint(pt, q.p));
        if (hit?.seatId != null) {
          const seat = stateRef.current.seats.find((s) => s.id === hit.seatId);
          if (seat && isSeatFreeState(seat.estado)) {
            if (document.fullscreenElement === root) document.exitFullscreen?.();
            Promise.resolve(stateRef.current.onSelectSeat(seat)).catch(() => {});
          } else if (seat) {
            setSeatTip(`Silla ${seat.numero} no disponible (${seat.estado}).`);
          }
        }
      }
      if (drag && Math.hypot(e.clientX - drag[2], e.clientY - drag[3]) < 6) {
        velocity = 0;
      }
      drag = null;
      scheduleDraw();
    };

    const onPointerCancel = () => {
      drag = null;
    };

    const onWheel = (e) => {
      if (!e.ctrlKey && document.fullscreenElement !== root) return;
      e.preventDefault();
      zoom = Math.max(0.65, Math.min(2, zoom - e.deltaY * 0.001));
      scheduleDraw();
    };

    const onKeyDown = (e) => {
      if (!stateRef.current.pov && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        stopMotion();
        if (e.key === 'ArrowLeft') yaw -= 0.2;
        if (e.key === 'ArrowRight') yaw += 0.2;
        if (e.key === 'ArrowUp') pitch = Math.min(1.15, pitch + 0.1);
        if (e.key === 'ArrowDown') pitch = Math.max(0.12, pitch - 0.1);
        scheduleDraw();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('lostpointercapture', onPointerCancel);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('keydown', onKeyDown);

    ctlRef.current = {
      rebuildAndDraw() {
        rebuild();
        scheduleDraw();
      },
      rotate(delta) {
        stopMotion();
        yaw += delta;
        scheduleDraw();
      },
      toggleAuto() {
        if (reduced.matches) return;
        const next = !stateRef.current.autoSpin;
        stateRef.current.film = false;
        stateRef.current.autoSpin = next;
        target = null;
        velocity = 0;
        setFilm(false);
        setAutoSpin(next);
        last = 0;
        scheduleDraw();
      },
      toggleView() {
        const next = !stateRef.current.interior;
        stateRef.current.interior = next;
        stateRef.current.pov = false;
        stateRef.current.film = false;
        target = null;
        pitch = next ? 0.75 : 0.36;
        zoom = 1;
        setInterior(next);
        setPov(false);
        setFilm(false);
        rebuild();
        scheduleDraw();
      },
      preset(y, p, z = 1) {
        stopMotion();
        stateRef.current.pov = false;
        setPov(false);
        rebuild();
        const delta = Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw));
        target = { y: yaw + delta, p, z };
        scheduleDraw();
      },
      toggleFilm() {
        const next = !stateRef.current.film && !reduced.matches;
        stopMotion();
        stateRef.current.pov = false;
        stateRef.current.film = next;
        filmTime = 0;
        setPov(false);
        setFilm(next);
        rebuild();
        scheduleDraw();
      },
      cycleScene() {
        stopMotion();
        const next = (stateRef.current.sceneIdx + 1) % 3;
        stateRef.current.sceneIdx = next;
        setSceneIdx(next);
        if (next === 2) {
          const delta = Math.atan2(Math.sin(0.42 - yaw), Math.cos(0.42 - yaw));
          target = { y: yaw + delta, p: 0.23, z: 0.92 };
        }
        scheduleDraw();
      },
      toggleNight() {
        const next = !stateRef.current.night;
        stateRef.current.night = next;
        setNight(next);
        rebuild();
        scheduleDraw();
      },
      toggleDoor() {
        if (stateRef.current.interior) return;
        stopMotion();
        const nextGoal = stateRef.current.doorGoal ? 0 : 1;
        stateRef.current.doorGoal = nextGoal;
        setDoorOpen(Boolean(nextGoal));
        const delta = Math.atan2(Math.sin(0.62 - yaw), Math.cos(0.62 - yaw));
        target = { y: yaw + delta, p: 0.3, z: 1.08 };
        scheduleDraw();
      },
      toggleQuality() {
        const next = !stateRef.current.ultra;
        stateRef.current.ultra = next;
        setUltra(next);
        scheduleDraw();
      },
      togglePov() {
        if (!stateRef.current.interior) return;
        stopMotion();
        const next = !stateRef.current.pov;
        stateRef.current.pov = next;
        if (next) {
          const ordered = stateRef.current.seats;
          povSeat =
            ordered.find((s) => stateRef.current.selectedIds.has(s.id)) ||
            ordered.find((s) => isSeatFreeState(s.estado)) ||
            ordered[0] || { id: 1, numero: '1' };
          setPovSeatNum(povSeat.numero);
        } else {
          setPovSeatNum(null);
        }
        zoom = 1;
        setPov(next);
        rebuild();
        scheduleDraw();
      },
      zoomDelta(delta) {
        zoom = Math.max(0.65, Math.min(2, zoom + delta));
        scheduleDraw();
      },
      setScrollTarget(p) {
        if (reduced.matches || stateRef.current.interior || drag) return;
        const clamped = Math.max(0, Math.min(1, Number(p) || 0));
        target = { y: 0.83 + clamped * 1.4, p: 0.34 + clamped * 0.12, z: 1 - clamped * 0.1 };
        scheduleDraw();
      },
    };

    scheduleDraw();

    return () => {
      disposed = true;
      ctlRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('lostpointercapture', onPointerCancel);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('keydown', onKeyDown);
      gpu?.dispose();
    };
  }, []);

  useEffect(() => {
    if (scrollProgress !== null) {
      ctlRef.current?.setScrollTarget(scrollProgress);
    }
  }, [scrollProgress]);

  const studioLabel = pov
    ? `CABINA / SILLA ${povSeatNum ?? '—'}`
    : interior
      ? 'CABINA / INTERACTIVA'
      : film
        ? 'CINEMÁTICA / 360°'
        : ['SHOWROOM / 360°', 'TERMINAL / ESCENA 3D', 'CARRETERA / SIMULACIÓN'][sceneIdx];

  const toolBtn = (pressed) =>
    `rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
      pressed
        ? 'border-[#c6e5a7] bg-[#c6e5a7] text-[#193a32]'
        : 'border-[#a8cbb6]/30 bg-white/10 text-[#e4f1e5] hover:bg-[#c6e5a7] hover:text-[#193a32]'
    }`;

  const presetBtn = (pressed) =>
    `rounded-md border px-2.5 py-1.5 text-[10px] font-semibold transition ${
      pressed
        ? 'border-[#cbe6ac] bg-[#cbe6ac] text-[#183a32]'
        : 'border-[#cce5ca]/20 bg-white/5 text-[#cfdfd3] hover:bg-[#cbe6ac] hover:text-[#183a32]'
    }`;

  return (
    <section
      ref={rootRef}
      className={`relative grid gap-5 overflow-hidden rounded-[22px] border border-[#32544a] bg-[radial-gradient(ellipse_at_75%_18%,#537c72_0,transparent_47%),linear-gradient(143deg,#1e463e,#102b28_70%)] text-[#e9f5ec] shadow-xl ${
        hideSideCopy ? 'p-4' : compact ? 'p-4 md:grid-cols-[0.8fr_1.5fr]' : 'p-5 md:grid-cols-[0.85fr_1.5fr] md:p-6'
      }`}
    >
      {!hideSideCopy ? (
        <div className="relative z-10 min-w-0">
          <span className="flex items-center gap-2 text-[10px] font-extrabold tracking-[2px] text-[#badca5] uppercase">
            <span className="inline-block h-2 w-2 rounded-full bg-[#bce68d] shadow-[0_0_12px_#bce68d]" />
            VÍA Studio 3D · {interior ? 'Cabina' : 'Flota'}
          </span>
          <h3 className="mt-3 text-2xl font-bold tracking-[-0.8px] text-white sm:text-3xl">
            {origen} <span className="font-normal text-[#b9df86]">→</span> {destino}
          </h3>
          <p className="mt-2 text-xs text-[#c1d6cb]">
            {modelo} · {busLabel} · {capacidad} sillas
          </p>

          <div className="my-5 flex items-center">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-[#b7d6a5]" />
            <div className="relative h-0.5 flex-1 bg-[repeating-linear-gradient(90deg,#83a98a_0_5px,transparent_5px_10px)]" />
            <span className="h-2.5 w-2.5 rounded-full border-2 border-[#b7d6a5]" />
          </div>

          <div className="flex justify-between gap-2 text-[11px] font-semibold text-[#d6e8d8]">
            <span>
              {distancia > 0 ? `${distancia} km · ` : ''}
              {duracion > 0 ? formatDurationMinutes(duracion) : 'Catálogo VÍA'}
            </span>
            <span>{seats.length > 0 || trip?.libres !== undefined ? `${libres} libres` : 'Vista ilustrativa'}</span>
          </div>

          <small className="mt-3 block text-[10px] text-[#adc5b7]">
            Modelo 3D interactivo · representación ilustrativa
            {seats.length === 0 ? ' · sin disponibilidad verificada' : ''}
          </small>
        </div>
      ) : null}

      <div className="relative grid min-w-0 justify-items-center gap-2.5">
        <div className="flex items-center gap-1.5 justify-self-start text-[9px] font-bold tracking-[1.8px] text-[#d0e4d0]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#c9f49d] shadow-[0_0_9px_#c9f49d]" />
          <span>{studioLabel}</span>
        </div>

        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label="Vista tridimensional del autobús. Usa las flechas del teclado para girar."
          className={`block w-full rounded-[13px] border border-[#b9d0ca]/25 bg-[#192c34] shadow-lg focus-visible:outline-2 focus-visible:outline-[#bce59c] ${
            pov ? 'cursor-default' : interior && onSelectSeat ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
          } ${compact ? 'h-[220px] sm:h-[260px]' : 'h-[250px] sm:h-[320px] lg:h-[360px]'}`}
        />

        <div className="flex flex-wrap justify-center gap-1.5">
          <button type="button" className={toolBtn(false)} aria-label="Girar a la izquierda" onClick={() => ctlRef.current?.rotate(-0.35)}>
            ↶
          </button>
          <button type="button" className={toolBtn(false)} aria-label="Girar a la derecha" onClick={() => ctlRef.current?.rotate(0.35)}>
            ↷
          </button>
          <button type="button" className={toolBtn(autoSpin)} aria-pressed={autoSpin} onClick={() => ctlRef.current?.toggleAuto()}>
            Giro auto
          </button>
          <button type="button" className={toolBtn(interior)} aria-pressed={interior} onClick={() => ctlRef.current?.toggleView()}>
            {interior ? 'Exterior' : 'Interior'}
          </button>
          <button
            type="button"
            className={toolBtn(false)}
            aria-label="Pantalla completa"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen?.();
              else rootRef.current?.requestFullscreen?.().catch(() => {});
            }}
          >
            ⛶
          </button>
          <button type="button" className={toolBtn(false)} aria-label="Acercar" onClick={() => ctlRef.current?.zoomDelta(0.18)}>
            +
          </button>
          <button type="button" className={toolBtn(false)} aria-label="Alejar" onClick={() => ctlRef.current?.zoomDelta(-0.18)}>
            −
          </button>
        </div>

        <div className="flex flex-wrap justify-center gap-1.5" aria-label="Cámaras y efectos">
          <button type="button" className={presetBtn(false)} onClick={() => ctlRef.current?.preset(Math.PI / 2, 0.2)}>
            Frontal
          </button>
          <button type="button" className={presetBtn(false)} onClick={() => ctlRef.current?.preset(0, 0.18)}>
            Lateral
          </button>
          <button type="button" className={presetBtn(false)} onClick={() => ctlRef.current?.preset(-Math.PI / 2, 0.24)}>
            Trasera
          </button>
          <button type="button" className={presetBtn(film)} aria-pressed={film} onClick={() => ctlRef.current?.toggleFilm()}>
            Cinemática
          </button>
          <button type="button" className={presetBtn(night)} aria-pressed={night} onClick={() => ctlRef.current?.toggleNight()}>
            Noche
          </button>
          {!interior ? (
            <>
              <button type="button" className={presetBtn(doorOpen)} aria-pressed={doorOpen} onClick={() => ctlRef.current?.toggleDoor()}>
                Puerta
              </button>
              <button type="button" className={presetBtn(false)} onClick={() => ctlRef.current?.cycleScene()}>
                Escena: {['estudio', 'terminal', 'carretera'][sceneIdx]}
              </button>
            </>
          ) : (
            <button type="button" className={presetBtn(pov)} aria-pressed={pov} onClick={() => ctlRef.current?.togglePov()}>
              Vista pasajero
            </button>
          )}
          <button type="button" className={presetBtn(ultra)} aria-pressed={ultra} onClick={() => ctlRef.current?.toggleQuality()}>
            {ultra ? 'Ultra' : 'Ligero'}
          </button>
        </div>

        <span className="text-[10px] text-[#abc6b7]">
          Arrastra para girar · Ctrl + rueda para zoom · flechas del teclado
        </span>

        {seatTip ? (
          <p role="status" className="text-center text-xs text-[#d5edc1]">
            {seatTip}
          </p>
        ) : null}

        {!interior && !compact ? (
          <a
            href={`/models/via-coach-${((Math.abs(busVariant) - 1) % 3) + 1}.glb`}
            download
            className="text-[10px] text-[#bfd5bc] underline underline-offset-4 hover:text-[#e1f5cd]"
          >
            Descargar modelo GLB
          </a>
        ) : null}
      </div>

      {!interior ? (
        <div className="col-span-full rounded-2xl border border-[#365250] bg-[#101e20] p-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <small className="text-[10px] font-bold tracking-[0.18em] text-[#91c8b6] uppercase">
                VÍA / GRAPHICS EDITION
              </small>
              <h4 className="mt-1 text-lg font-bold text-[#f1fbf7]">Studio XR</h4>
              <p className="text-xs text-[#afc9c3]">
                Renderizado PBR con Three.js · entorno de terminal · modelo GLB real
              </p>
            </div>
            <button
              type="button"
              aria-expanded={xrOpen}
              onClick={() => setXrOpen((prev) => !prev)}
              className="rounded-[9px] border border-[#cfebc6] bg-[#cfebc6] px-3.5 py-2 text-xs font-bold text-[#1b3226] transition hover:bg-[#e4f5dc]"
            >
              {xrOpen ? 'Cerrar Studio XR' : 'Activar 3D avanzado ↗'}
            </button>
          </div>

          {xrOpen ? (
            <Suspense
              fallback={
                <p className="mt-3 text-xs text-[#b8d9cc]">Cargando motor Studio XR (Three.js)…</p>
              }
            >
              <LazyStudioXR busVariant={busVariant} />
            </Suspense>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

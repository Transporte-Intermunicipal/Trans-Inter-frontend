import { useEffect, useRef, useState } from 'react';

export function StudioXRPanel({ busVariant = 1 }) {
  const stageRef = useRef(null);
  const controllerRef = useRef(null);
  const initialVariantRef = useRef(busVariant);

  const [mode, setMode] = useState('studio');
  const [film, setFilm] = useState(false);
  const [walk, setWalk] = useState(false);
  const [night, setNight] = useState(false);
  const [ultra, setUltra] = useState(true);
  const [status, setStatus] = useState('Cargando motor Three.js PBR…');

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return undefined;

    let disposed = false;
    let cleanupFn = null;

    async function boot() {
      try {
        const [THREE, { OrbitControls }, { GLTFLoader }, { RoomEnvironment }] =
          await Promise.all([
            import('three'),
            import('three/addons/controls/OrbitControls.js'),
            import('three/addons/loaders/GLTFLoader.js'),
            import('three/addons/environments/RoomEnvironment.js'),
          ]);

        if (disposed || !container.isConnected) return;

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;

        const cv = renderer.domElement;
        cv.tabIndex = 0;
        cv.className = 'block h-full w-full touch-none outline-none';
        cv.setAttribute('aria-label', 'Escena 3D interactiva del autobús Studio XR');
        container.replaceChildren();
        container.appendChild(cv);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#192b2b');
        scene.fog = new THREE.FogExp2('#192b2b', 0.009);

        const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
        cam.position.set(15, 7, 14);

        const controls = new OrbitControls(cam, cv);
        controls.target.set(0, 1.65, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minDistance = 4;
        controls.maxDistance = 70;
        controls.maxPolarAngle = Math.PI * 0.49;
        controls.update();

        const pmrem = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        const env = pmrem.fromScene(room, 0.04);
        scene.environment = env.texture;
        room.dispose();
        pmrem.dispose();

        const hemi = new THREE.HemisphereLight(0xe4f4ff, 0x33423c, 1.1);
        const key = new THREE.DirectionalLight(0xffefda, 3.2);
        const rim = new THREE.DirectionalLight(0xc1e7ff, 2.1);
        key.position.set(7, 13, 9);
        rim.position.set(-9, 8, -8);
        key.castShadow = true;
        Object.assign(key.shadow.camera, {
          left: -18,
          right: 18,
          top: 18,
          bottom: -18,
          near: 0.5,
          far: 55,
        });
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.normalBias = 0.025;
        key.shadow.bias = -0.00015;
        scene.add(hemi, key, rim);

        const mat = (c, r = 0.7, m = 0) =>
          new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
        const pavement = mat('#222c2d', 0.78);
        const concrete = mat('#a5b2ae', 0.62);
        const steel = mat('#344e52', 0.35, 0.55);
        const glass = new THREE.MeshPhysicalMaterial({
          color: '#678d99',
          metalness: 0.35,
          roughness: 0.15,
          transparent: true,
          opacity: 0.68,
        });
        const line = mat('#e3c77b');
        const white = mat('#e4e8e2');
        const dark = mat('#17282b');
        const led = new THREE.MeshStandardMaterial({
          color: 0xe4fff0,
          emissive: 0x9df5df,
          emissiveIntensity: 2,
        });

        const geom = new THREE.BoxGeometry(1, 1, 1);
        const groups = {
          studio: new THREE.Group(),
          terminal: new THREE.Group(),
          road: new THREE.Group(),
        };

        function box(group, x, y, z, w, h, d, material) {
          const mesh = new THREE.Mesh(geom, material);
          mesh.position.set(x, y, z);
          mesh.scale.set(w, h, d);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          group.add(mesh);
          return mesh;
        }

        function label(group, text, x, y, z, w = 3, h = 0.8) {
          const c = document.createElement('canvas');
          c.width = 768;
          c.height = 192;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#142b2b';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.fillStyle = '#eaf6ef';
          ctx.font = 'bold 68px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, 384, 96);
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
          );
          mesh.position.set(x, y, z);
          group.add(mesh);
        }

        let g = groups.studio;
        box(g, 0, -0.19, 0, 44, 0.3, 40, mat('#354a49', 0.27, 0.25));
        box(g, 0, -0.06, 0, 17, 0.12, 8, mat('#152927', 0.36, 0.4));
        for (let x = -8; x <= 8; x += 4) box(g, x, 7, -5, 2.5, 0.06, 2, led);
        box(g, 0, 3, -10, 42, 6, 0.12, dark);
        label(g, 'VÍA / STUDIO XR', 0, 4, -9.9, 7, 1.2);

        g = groups.terminal;
        box(g, 0, -0.23, 0, 80, 0.4, 58, pavement);
        box(g, 0, 0.05, -8, 44, 0.4, 8, concrete);
        box(g, 0, 5.4, -6, 46, 0.28, 13, steel);
        for (let x = -20; x <= 20; x += 8) {
          box(g, x, 2.7, -10, 0.55, 5.4, 0.55, steel);
          box(g, x, 2.7, -2, 0.35, 5.4, 0.35, steel);
          box(g, x, 5.18, -5, 4, 0.08, 0.25, led);
          box(g, x, 1.8, -12, 7.5, 3.3, 0.15, glass);
        }
        box(g, 0, 4.2, -12, 44, 0.5, 0.6, dark);
        label(g, 'TERMINAL VÍA / SALIDAS', 0, 4.25, -11.6, 12, 1.2);
        for (let i = 0; i < 4; i++) {
          const x = -15 + i * 10;
          box(g, x, 0.02, 3, 0.1, 0.03, 12, line);
          label(g, `ANDÉN 0${i + 1}`, x + 2, 3.7, -1.8, 3, 0.8);
          for (let j = 0; j < 4; j++) box(g, x + j * 0.7, 0.04, 9, 0.35, 0.04, 2, white);
          box(g, x + 3, 0.7, -7, 2.5, 0.12, 0.65, steel);
          box(g, x + 3, 1, -7.3, 2.5, 0.55, 0.12, steel);
        }
        for (let x = -22; x <= 22; x += 11) {
          box(g, x, 3, 12, 0.12, 6, 0.12, steel);
          box(g, x, 6, 11.4, 0.7, 0.12, 1.2, led);
        }

        g = groups.road;
        box(g, 0, -0.25, 0, 140, 0.4, 100, mat('#527064'));
        box(g, 0, -0.04, 0, 140, 0.15, 8, pavement);
        for (const z of [-3.7, 3.7]) box(g, 0, 0.05, z, 140, 0.025, 0.1, white);
        const stripes = [];
        for (let i = -16; i <= 16; i++) stripes.push(box(g, i * 4, 0.06, 0, 2, 0.025, 0.1, line));
        const mountainM = mat('#48635f', 0.95);
        for (let i = 0; i < 16; i++) {
          const h = 5 + ((i * 7) % 11);
          const hill = new THREE.Mesh(new THREE.ConeGeometry(8 + (i % 3) * 2, h, 7), mountainM);
          hill.position.set(-57 + i * 8, h / 2 - 1, -20 - (i % 3) * 7);
          g.add(hill);
        }

        Object.values(groups).forEach((o) => scene.add(o));

        const state = {
          mode: 'studio',
          night: false,
          film: false,
          walk: false,
          quality: true,
          model: null,
          extra: [],
          loadSerial: 0,
          keys: new Set(),
          last: performance.now(),
          time: 0,
          frame: 0,
        };

        const loader = new GLTFLoader();

        const removeModel = () => {
          if (!state.model) return;
          scene.remove(state.model);
          state.extra.forEach((o) => scene.remove(o));
          state.extra = [];
          const materials = new Set();
          const geos = new Set();
          const textures = new Set();
          state.model.traverse((o) => {
            if (o.isMesh) {
              geos.add(o.geometry);
              for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
                materials.add(m);
                for (const v of Object.values(m)) {
                  if (v?.isTexture) textures.add(v);
                }
              }
            }
          });
          geos.forEach((x) => x.dispose());
          materials.forEach((x) => x.dispose());
          textures.forEach((x) => x.dispose());
          state.model = null;
        };

        const syncLayout = () => {
          Object.entries(groups).forEach(([k, v]) => {
            v.visible = k === state.mode;
          });
          state.extra.forEach((o) => {
            o.visible = state.mode === 'terminal';
          });
          if (state.model) {
            state.model.position.z = state.mode === 'road' ? 2 : 0;
            state.model.position.x = 0;
          }
          scene.background.set(
            state.night ? '#07151e' : state.mode === 'road' ? '#9bbdc6' : '#233b3c'
          );
          scene.fog.color.copy(scene.background);
          scene.fog.density = state.mode === 'road' ? 0.017 : 0.009;
          hemi.intensity = state.night ? 0.35 : 1.1;
          key.intensity = state.night ? 0.55 : 3.2;
          rim.intensity = state.night ? 2.8 : 2.1;
          renderer.toneMappingExposure = state.night ? 0.95 : 1.18;
        };

        const loadGlb = async (url, custom = false) => {
          const id = ++state.loadSerial;
          try {
            const gltf = await loader.loadAsync(url);
            if (disposed || id !== state.loadSerial) {
              gltf.scene.traverse((o) => {
                if (o.isMesh) {
                  o.geometry.dispose();
                  for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
                }
              });
              return;
            }
            removeModel();
            state.model = new THREE.Group();
            const o = gltf.scene;
            o.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(o);
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            const scale = 10.6 / Math.max(size.x, size.z, 0.01);
            o.scale.multiplyScalar(scale);
            o.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
            o.traverse((m) => {
              if (m.isMesh) {
                m.castShadow = true;
                m.receiveShadow = true;
                for (const a of Array.isArray(m.material) ? m.material : [m.material]) {
                  if (a.isMeshStandardMaterial) {
                    a.envMapIntensity = 1.2;
                    a.needsUpdate = true;
                  }
                }
              }
            });
            state.model.add(o);
            scene.add(state.model);
            for (let i = 0; i < 2; i++) {
              const clone = state.model.clone(true);
              clone.position.set(i ? 14 : -14, 0, -0.4);
              scene.add(clone);
              state.extra.push(clone);
            }
            syncLayout();
            setStatus(
              custom
                ? 'GLB importado localmente · solo vista ilustrativa'
                : 'GLB VÍA · materiales PBR · sombras dinámicas'
            );
          } catch (err) {
            if (id === state.loadSerial && !disposed) {
              setStatus(`No se pudo cargar el modelo GLB: ${err?.message || 'error'}`);
            }
          }
        };

        const resetCamera = () => {
          state.walk = false;
          state.film = false;
          state.keys.clear();
          controls.enabled = true;
          setWalk(false);
          setFilm(false);
          controls.target.set(0, 1.6, 0);
          cam.position.set(15, 7, 14);
          controls.update();
        };

        const resize = () => {
          const w = Math.max(1, container.clientWidth);
          const h = Math.max(1, container.clientHeight);
          renderer.setSize(w, h, false);
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
        };

        const ro = new ResizeObserver(resize);
        ro.observe(container);
        resize();
        syncLayout();

        const onKeyDown = (e) => {
          if (
            state.walk &&
            ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(
              e.key.toLowerCase()
            )
          ) {
            e.preventDefault();
            state.keys.add(e.key.toLowerCase());
          }
        };
        const onKeyUp = (e) => state.keys.delete(e.key.toLowerCase());
        const onBlur = () => state.keys.clear();

        let drag = null;
        const onPointerDown = (e) => {
          state.film = false;
          setFilm(false);
          if (state.walk) {
            drag = [e.clientX, e.clientY];
            cv.setPointerCapture(e.pointerId);
          }
        };
        const onPointerMove = (e) => {
          if (!state.walk || !drag) return;
          cam.rotation.order = 'YXZ';
          cam.rotation.y -= (e.clientX - drag[0]) * 0.004;
          cam.rotation.x = THREE.MathUtils.clamp(
            cam.rotation.x - (e.clientY - drag[1]) * 0.004,
            -1,
            1
          );
          drag = [e.clientX, e.clientY];
        };
        const onPointerEnd = () => {
          drag = null;
        };

        cv.addEventListener('keydown', onKeyDown);
        cv.addEventListener('keyup', onKeyUp);
        cv.addEventListener('blur', onBlur);
        cv.addEventListener('pointerdown', onPointerDown);
        cv.addEventListener('pointermove', onPointerMove);
        cv.addEventListener('pointerup', onPointerEnd);
        cv.addEventListener('pointercancel', onPointerEnd);
        cv.addEventListener('lostpointercapture', onPointerEnd);

        let isInView = true;
        let isContentSkipped = false;

        const loop = (now) => {
          if (disposed || !isInView || isContentSkipped || document.hidden) {
            state.frame = 0;
            return;
          }
          const dt = Math.min(0.05, Math.max(0, (now - state.last) / 1000));
          state.last = now;
          if (!reduced.matches) state.time += dt;

          if (state.film && !reduced.matches) {
            cam.position.set(
              Math.cos(state.time * 0.24) * 16,
              5.5 + Math.sin(state.time * 0.3) * 1.3,
              Math.sin(state.time * 0.24) * 16
            );
            controls.target.set(0, 1.5, 0);
          }

          if (state.walk) {
            const dir = new THREE.Vector3();
            cam.getWorldDirection(dir);
            dir.y = 0;
            dir.normalize();
            const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
            const move = new THREE.Vector3();
            if (state.keys.has('w') || state.keys.has('arrowup')) move.add(dir);
            if (state.keys.has('s') || state.keys.has('arrowdown')) move.sub(dir);
            if (state.keys.has('a') || state.keys.has('arrowleft')) move.sub(side);
            if (state.keys.has('d') || state.keys.has('arrowright')) move.add(side);
            cam.position.addScaledVector(move.normalize(), dt * 5);
            cam.position.x = THREE.MathUtils.clamp(cam.position.x, -24, 24);
            cam.position.z = THREE.MathUtils.clamp(cam.position.z, -8, 23);
            cam.position.y = 1.75;
          } else {
            controls.update();
          }

          if (state.mode === 'road' && !reduced.matches) {
            stripes.forEach((o, i) => {
              o.position.x = (((i * 4 - state.time * 12 + 64) % 132) + 132) % 132 - 66;
            });
          }

          if (state.mode === 'terminal' && !reduced.matches && state.extra[1]) {
            state.extra[1].position.x = 14 + Math.sin(state.time * 0.18) * 3;
          }

          renderer.render(scene, cam);
          if (!disposed && isInView && !isContentSkipped && !document.hidden) {
            state.frame = requestAnimationFrame(loop);
          } else {
            state.frame = 0;
          }
        };

        const syncRenderLoop = () => {
          if (disposed) return;
          const active = isInView && !isContentSkipped && !document.hidden;
          if (!active) {
            if (state.frame) {
              cancelAnimationFrame(state.frame);
              state.frame = 0;
            }
            return;
          }
          state.last = performance.now();
          resize();
          if (!state.frame) {
            state.frame = requestAnimationFrame(loop);
          }
        };

        const deferredAncestor = container.closest('.via-deferred-section');
        const onCvChange = (event) => {
          if (event.target === container || event.target === deferredAncestor || event.target?.contains?.(container)) {
            isContentSkipped = Boolean(event.skipped);
            syncRenderLoop();
          }
        };
        document.addEventListener('contentvisibilityautostatechange', onCvChange, { capture: true });

        const onVisChange = () => syncRenderLoop();
        document.addEventListener('visibilitychange', onVisChange);

        let io = null;
        if ('IntersectionObserver' in window) {
          io = new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (entry) {
                isInView = entry.isIntersecting;
                syncRenderLoop();
              }
            },
            { rootMargin: '250px' }
          );
          io.observe(container);
        }

        renderer.render(scene, cam);
        syncRenderLoop();
        const variantIdx = ((Math.abs(Number(initialVariantRef.current || 1)) - 1) % 3) + 1;
        loadGlb(`/models/via-coach-${variantIdx}.glb`);

        controllerRef.current = {
          setMode(next) {
            state.mode = next;
            setMode(next);
            resetCamera();
            syncLayout();
          },
          toggleFilm() {
            if (reduced.matches) return;
            state.walk = false;
            controls.enabled = true;
            setWalk(false);
            state.film = !state.film;
            setFilm(state.film);
          },
          toggleWalk() {
            if (state.walk) {
              resetCamera();
              return;
            }
            state.mode = 'terminal';
            setMode('terminal');
            syncLayout();
            state.walk = true;
            state.film = false;
            controls.enabled = false;
            setFilm(false);
            setWalk(true);
            cam.position.set(0, 1.75, 12);
            cam.lookAt(0, 1.75, 0);
            cv.focus();
          },
          toggleNight() {
            state.night = !state.night;
            setNight(state.night);
            syncLayout();
          },
          toggleQuality() {
            state.quality = !state.quality;
            setUltra(state.quality);
            renderer.setPixelRatio(state.quality ? Math.min(window.devicePixelRatio || 1, 2) : 1);
            renderer.shadowMap.enabled = state.quality;
            resize();
          },
          reset: resetCamera,
          loadCustomFile(file) {
            if (!file) return;
            if (file.size > 80 * 1024 * 1024) {
              setStatus('El archivo GLB supera el límite de 80 MB.');
              return;
            }
            const url = URL.createObjectURL(file);
            loadGlb(url, true).finally(() => URL.revokeObjectURL(url));
          },
          loadVariant(v) {
            const idx = ((Math.abs(Number(v || 1)) - 1) % 3) + 1;
            loadGlb(`/models/via-coach-${idx}.glb`);
          },
        };

        cleanupFn = () => {
          disposed = true;
          state.loadSerial++;
          if (state.frame) cancelAnimationFrame(state.frame);
          io?.disconnect();
          document.removeEventListener('contentvisibilityautostatechange', onCvChange, { capture: true });
          document.removeEventListener('visibilitychange', onVisChange);
          ro.disconnect();
          controls.dispose();
          removeModel();
          const geos = new Set();
          const materials = new Set();
          const textures = new Set();
          scene.traverse((o) => {
            if (o.isMesh) {
              geos.add(o.geometry);
              for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
                materials.add(m);
                if (m.map) textures.add(m.map);
              }
            }
          });
          geos.forEach((x) => x.dispose());
          materials.forEach((x) => x.dispose());
          textures.forEach((x) => x.dispose());
          env.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
          cv.remove();
        };
      } catch (err) {
        if (!disposed) {
          setStatus(`Studio XR no disponible: ${err?.message || 'error'}`);
        }
      }
    }

    boot();

    return () => {
      disposed = true;
      controllerRef.current = null;
      cleanupFn?.();
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.loadVariant(busVariant);
  }, [busVariant]);

  const btnCls = (pressed) =>
    `rounded-[9px] border px-2.5 py-1.5 text-[11px] font-semibold transition ${
      pressed
        ? 'border-[#cfebc6] bg-[#cfebc6] text-[#1b3226]'
        : 'border-[#45635f] bg-[#223c3c] text-[#e2f4ed] hover:border-[#83b7a7] hover:bg-[#315854]'
    }`;

  return (
    <div className="mt-3 grid gap-2.5">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={btnCls(mode === 'studio')}
          aria-pressed={mode === 'studio'}
          onClick={() => controllerRef.current?.setMode('studio')}
        >
          Showroom
        </button>
        <button
          type="button"
          className={btnCls(mode === 'terminal')}
          aria-pressed={mode === 'terminal'}
          onClick={() => controllerRef.current?.setMode('terminal')}
        >
          Terminal XR
        </button>
        <button
          type="button"
          className={btnCls(mode === 'road')}
          aria-pressed={mode === 'road'}
          onClick={() => controllerRef.current?.setMode('road')}
        >
          Carretera
        </button>
        <button
          type="button"
          className={btnCls(film)}
          aria-pressed={film}
          onClick={() => controllerRef.current?.toggleFilm()}
        >
          Cinemática
        </button>
        <button
          type="button"
          className={btnCls(walk)}
          aria-pressed={walk}
          onClick={() => controllerRef.current?.toggleWalk()}
        >
          Recorrer terminal
        </button>
        <button
          type="button"
          className={btnCls(night)}
          aria-pressed={night}
          onClick={() => controllerRef.current?.toggleNight()}
        >
          Noche
        </button>
        <button
          type="button"
          className={btnCls(ultra)}
          aria-pressed={ultra}
          onClick={() => controllerRef.current?.toggleQuality()}
        >
          {ultra ? 'Ultra' : 'Ligero'}
        </button>
        <button
          type="button"
          className={btnCls(false)}
          onClick={() => controllerRef.current?.reset()}
        >
          Restablecer
        </button>
        <label className="cursor-pointer rounded-[9px] border border-[#45635f] bg-[#223c3c] px-2.5 py-1.5 text-[11px] font-semibold text-[#e2f4ed] transition hover:border-[#83b7a7] hover:bg-[#315854]">
          Importar GLB
          <input
            type="file"
            accept=".glb"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) controllerRef.current?.loadCustomFile(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <div
        ref={stageRef}
        className="relative h-[clamp(280px,40vw,460px)] w-full overflow-hidden rounded-xl border border-[#42605a] bg-[#203839]"
      />

      <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold text-[#b8d9cc]">
        <span role="status">{status}</span>
        <span>THREE.JS / STUDIO XR</span>
      </div>
      <p className="text-xs leading-relaxed text-[#afc9c3]">
        Escenarios y vehículos VÍA ilustrativos. Arrastra para orbitar, usa la rueda para acercar o activa Recorrer terminal con WASD o flechas.
      </p>
    </div>
  );
}

export function shadeHexColor(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const rgb = hex.startsWith('#')
    ? [n >> 16, (n >> 8) & 255, n & 255]
    : (hex.match(/\d+/g) || [127, 127, 127]).slice(0, 3).map(Number);
  return `rgb(${rgb
    .map((v) => Math.max(0, Math.min(255, Math.round(v * factor))))
    .join(',')})`;
}

export function isSeatFreeState(estado) {
  const normalized = String(estado || '').toLowerCase();
  return normalized === 'disponible' || normalized === 'libre';
}

export function buildCoachMesh({
  capacidad = 32,
  busVariant = 1,
  inside = false,
  seats = [],
  selectedIds = new Set(),
  door = 0,
  night = false,
  pov = false,
}) {
  const faces = [];
  let currentSeatId = null;

  function face(p, c, edge = false, mat = 'matte') {
    faces.push({ p, c, edge, seatId: currentSeatId, mat });
  }

  function box(x, y, z, l, h, w, c, ends = [true, true]) {
    if (l > 1.6) {
      const n = Math.ceil(l / 1.2);
      for (let i = 0; i < n; i++) {
        box(x - l / 2 + ((i + 0.5) * l) / n, y, z, l / n, h, w, c, [i === 0, i === n - 1]);
      }
      return;
    }
    const a = x - l / 2;
    const b = x + l / 2;
    const d = y;
    const e = y + h;
    const f = z - w / 2;
    const g = z + w / 2;
    const v = [
      [a, d, f],
      [b, d, f],
      [b, e, f],
      [a, e, f],
      [a, d, g],
      [b, d, g],
      [b, e, g],
      [a, e, g],
    ];
    [
      [[0, 3, 2, 1], 0.83],
      [[4, 5, 6, 7], 1],
      [[0, 4, 7, 3], 0.67],
      [[1, 2, 6, 5], 0.9],
      [[3, 7, 6, 2], 1.15],
      [[0, 1, 5, 4], 0.55],
    ].forEach(([ids, k], idx) => {
      if ((idx === 2 && !ends[0]) || (idx === 3 && !ends[1])) return;
      face(
        ids.map((i) => v[i]),
        shadeHexColor(c, k),
        true
      );
    });
  }

  function wheel(x, z) {
    const cy = 0.57;
    const n = 40;
    const side = Math.sign(z);
    const rings = [
      [0.0, 0.32],
      [0.35, 0.32],
      [0.43, 0.29],
      [0.51, 0.24],
      [0.54, 0.14],
      [0.54, -0.14],
      [0.51, -0.24],
      [0.43, -0.29],
      [0.35, -0.32],
      [0, -0.32],
    ];
    const p = (a, r, d) => [x + Math.cos(a) * r, cy + Math.sin(a) * r, z + d * side];
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < n; j++) {
        const a = (j * Math.PI * 2) / n;
        const b = ((j + 1) * Math.PI * 2) / n;
        const [r, d] = rings[i];
        const [r2, d2] = rings[i + 1];
        face(
          [p(a, r, d), p(b, r, d), p(b, r2, d2), p(a, r2, d2)],
          i < 1 || i > 7 ? '#788589' : i === 4 && j % 2 ? '#222b30' : '#141a1d',
          false,
          i < 1 || i > 7 ? 'metal' : 'rubber'
        );
      }
    }
    const d = 0.327;
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI * 2) / 10;
      const b = a + 0.25;
      face([p(a, 0.09, d), p(a, 0.29, d), p(b, 0.29, d), p(b, 0.09, d)], '#c4cdd0', false, 'metal');
    }
    for (let j = 0; j < n; j++) {
      const a = (j * Math.PI * 2) / n;
      const b = ((j + 1) * Math.PI * 2) / n;
      face([p(a, 0, 0.35), p(a, 0.1, 0.35), p(b, 0.1, 0.35)], '#a2aeb1', false, 'metal');
    }
  }

  const palette = ['#397d64', '#426c88', '#8b6347'];
  const c = palette[Math.abs(Number(busVariant || 1)) % 3] || '#397d64';
  const safeCap = Math.max(8, Number(capacidad) || 32);
  const L = inside ? Math.max(10, Math.ceil(safeCap / 4) * 1.1 + 2.6) : 10.6;
  const front = L / 2;

  box(0, 0.65, 0, L, 0.33, 2.45, '#253b38');
  for (const x of [-L * 0.32, L * 0.32]) {
    for (const z of [-1.12, 1.12]) wheel(x, z);
  }

  if (!inside) {
    const sections = [
      [-5.36, 0.87],
      [-5.29, 0.96],
      [-5.12, 1.0],
      [-4.85, 1.03],
      [-3.9, 1.04],
      [-2.6, 1.04],
      [-1.3, 1.04],
      [0, 1.04],
      [1.3, 1.04],
      [2.6, 1.04],
      [3.8, 1.04],
      [4.55, 1.03],
      [4.9, 0.99],
      [5.17, 0.93],
      [5.32, 0.82],
    ];
    const profile = [
      [0.79, 0.88],
      [0.97, 1.13],
      [1.16, 1.23],
      [1.54, 1.26],
      [1.93, 1.27],
      [2.13, 1.25],
      [2.32, 1.24],
      [2.76, 1.2],
      [3.05, 1.13],
      [3.19, 1.02],
      [3.28, 0.76],
      [3.3, 0],
    ];
    const wheelX = [-L * 0.32, L * 0.32];

    for (let i = 0; i < sections.length - 1; i++) {
      const [x, k] = sections[i];
      const [xx, kk] = sections[i + 1];
      for (const sign of [-1, 1]) {
        for (let j = 0; j < profile.length - 1; j++) {
          const [y, z] = profile[j];
          const [yy, zz] = profile[j + 1];
          const color = j >= 5 && j <= 7 ? '#233c4a' : j >= 8 ? '#e0e6e4' : j === 0 ? '#293b40' : c;
          const mat = j >= 5 && j <= 7 ? 'glass' : 'paint';
          face(
            [
              [x, y, z * k * sign],
              [xx, y, z * kk * sign],
              [xx, yy, zz * kk * sign],
              [x, yy, zz * k * sign],
            ],
            color,
            false,
            mat
          );
        }
      }
    }

    for (const end of [-1, 1]) {
      const [x, k] = end === 1 ? sections[sections.length - 1] : sections[0];
      for (let j = 0; j < profile.length - 1; j++) {
        const [y, z] = profile[j];
        const [yy, zz] = profile[j + 1];
        face(
          [
            [x, y, -z * k],
            [x, y, z * k],
            [x, yy, zz * k],
            [x, yy, -zz * k],
          ],
          j >= 5 && j <= 7 ? '#294754' : j >= 8 ? '#e0e6e4' : c,
          false,
          j >= 5 && j <= 7 ? 'glass' : 'paint'
        );
      }
    }

    for (const z of [-1, 1]) {
      const side = z * 1.289;
      for (let i = 0; i < 8; i++) {
        const x = -4.58 + i * 1.13;
        box(x, 2.2, side, 0.99, 0.62, 0.035, '#334e5d');
        box(x - 0.53, 2.17, side, 0.047, 0.69, 0.05, '#172b34');
        face(
          [
            [x - 0.49, 2.7, side * 1.017],
            [x + 0.49, 2.7, side * 1.017],
            [x + 0.49, 2.77, side * 1.013],
            [x - 0.49, 2.77, side * 1.013],
          ],
          '#92aeb9',
          false,
          'glass'
        );
      }

      face(
        [
          [-5.02, 1.55, side],
          [1.3, 1.42, side],
          [4.68, 1.77, side],
          [4.68, 1.87, side],
          [1.3, 1.54, side],
          [-5.02, 1.65, side],
        ],
        '#bce7a2',
        false,
        'paint'
      );

      for (const x of [-2.4, -0.8, 0.8, 2.35]) {
        box(x, 1.12, side, 1.44, 0.33, 0.035, shadeHexColor(c, 0.87));
        box(x + 0.45, 1.36, side * 1.016, 0.18, 0.035, 0.022, '#a8bfbb');
      }

      for (const x of wheelX) {
        for (let j = 0; j < 24; j++) {
          const a = (j * Math.PI) / 24;
          const b = ((j + 1) * Math.PI) / 24;
          const r = 0.62;
          const q = (v, rr) => [x + Math.cos(v) * rr, 0.57 + Math.sin(v) * rr, side * 1.017];
          face([q(a, r), q(b, r), q(b, r + 0.047), q(a, r + 0.047)], '#182a2d', false, 'rubber');
        }
      }

      for (const x of [-4.5, -1.7, 1.6, 4.4]) {
        box(x, 1.01, side * 1.02, 0.12, 0.07, 0.04, '#e9a64a');
      }

      box(-4.52, 1.09, side, 0.66, 0.28, 0.028, '#203b3c');
      for (let i = 0; i < 6; i++) {
        box(-4.52, 1.11 + i * 0.046, side * 1.014, 0.56, 0.018, 0.02, '#71918b');
      }

      if (z > 0) {
        face(
          [
            [4.17, 1.08, side * 1.02],
            [4.89, 1.08, side * 1.02],
            [4.89, 1.94, side * 1.02],
            [4.17, 1.94, side * 1.02],
          ],
          '#070b0d',
          false,
          'matte'
        );
        face(
          [
            [4.17, 1.94, side * 1.02],
            [4.89, 1.94, side * 1.02],
            [4.89, 2.84, side * 0.996],
            [4.17, 2.84, side * 0.996],
          ],
          '#070b0d',
          false,
          'matte'
        );
        for (const stepY of [1.13, 1.38]) {
          face(
            [
              [4.22, stepY, side * 1.022],
              [4.84, stepY, side * 1.022],
              [4.84, stepY + 0.055, side * 1.022],
              [4.22, stepY + 0.055, side * 1.022],
            ],
            '#1d272b',
            false,
            'matte'
          );
        }
      }

      const before = faces.length;
      box(4.53, 1.06, side, 0.78, 1.81, 0.055, '#172b32');
      box(4.53, 1.1, side * 1.021, 0.69, 0.88, 0.045, c);
      box(4.53, 2.04, side * 1.021, 0.69, 0.72, 0.048, '#466675');
      box(4.26, 1.83, side * 1.045, 0.17, 0.045, 0.024, '#b8c5c6');
      if (z > 0) {
        const pivot = 4.92;
        const angle = door * 1.5;
        for (const f of faces.slice(before)) {
          f.p = f.p.map(([px, py, pz]) => [
            pivot + (px - pivot) * Math.cos(angle) + (pz - side) * Math.sin(angle),
            py,
            side - (px - pivot) * Math.sin(angle) + (pz - side) * Math.cos(angle),
          ]);
        }
      }
    }

    box(-0.8, 3.3, 0, 2.4, 0.12, 1.3, '#aebcc0');
    for (let j = 0; j < 9; j++) {
      box(-1.78 + j * 0.22, 3.42, 0, 0.075, 0.018, 1.02, '#647579');
    }

    for (const z of [-0.77, 0.77]) {
      box(5.34, 1.28, z, 0.075, 0.25, 0.59, '#17252a');
      box(5.39, 1.36, z, 0.035, 0.12, 0.5, night ? '#fff8ce' : '#e9f6f7');
      box(5.4, 1.5, z, 0.035, 0.045, 0.46, '#f5ffff');
      box(-5.39, 1.39, z, 0.055, 0.36, 0.23, '#782d36');
      box(-5.43, 1.5, z, 0.025, 0.2, 0.16, night ? '#ff665b' : '#d94f4f');
      box(4.88, 2.35, z * 1.78, 0.48, 0.2, 0.18, '#263b41');
      box(4.67, 2.41, z * 1.65, 0.12, 0.08, 0.34, '#8caaa9');
    }

    box(5.36, 1.03, 0, 0.1, 0.17, 1.84, '#1d3035');
    for (let j = 0; j < 4; j++) {
      box(5.43, 1.06 + j * 0.035, 0, 0.025, 0.012, 1.35, '#83989b');
    }
    box(5.43, 1.22, 0, 0.025, 0.13, 0.47, '#dce6e1');
    box(-5.42, 1.18, 0, 0.07, 0.14, 0.55, '#dce6e1');
    box(5.39, 2.23, 0, 0.027, 0.71, 0.035, '#172c34');
    for (const z of [-0.4, 0.4]) {
      box(5.38, 2.29, z, 0.03, 0.028, 0.66, '#15282c');
    }
  } else {
    box(0, 0.98, 0, L, 0.16, 2.48, '#a7b8ab');
    box(0, 1.14, 0, L - 0.2, 0.028, 0.53, '#657d74');
    for (const z of [-1.24, 1.24]) {
      box(0, 1.14, z, L, 0.22, 0.08, '#477d69');
    }
    box(front - 0.66, 1.15, -0.75, 0.75, 0.66, 0.65, '#263e40');
    box(front - 0.27, 1.14, 0, 0.36, 0.34, 2.28, '#4c6c68');

    const ordered = seats.length
      ? seats
      : Array.from({ length: safeCap }, (_, i) => ({
          id: i + 1,
          numero: String(i + 1),
          estado: 'DESCONOCIDA',
        }));

    ordered.forEach((s, i) => {
      const row = Math.floor(i / 4);
      const col = i % 4;
      const x = front - 1.75 - row * 1.1;
      const z = [-0.92, -0.39, 0.39, 0.92][col];
      const st = String(s.estado || '').toLowerCase();
      const color = selectedIds.has(s.id)
        ? '#21845d'
        : st === 'ocupada' || st === 'vendida'
          ? '#697b7b'
          : st === 'reservada'
            ? '#c49a48'
            : isSeatFreeState(st)
              ? '#aad4a1'
              : '#8a9994';

      currentSeatId = s.id;
      box(x, 1.15, z, 0.62, 0.27, 0.44, shadeHexColor(color, 0.9));
      box(x - 0.24, 1.42, z, 0.17, 0.62, 0.44, color);
      box(x - 0.23, 2.04, z, 0.19, 0.15, 0.32, shadeHexColor(color, 1.08));
      box(x - 0.14, 1.53, z, 0.06, 0.43, 0.34, shadeHexColor(color, 1.06));
      box(x + 0.04, 1.43, z, 0.4, 0.035, 0.31, shadeHexColor(color, 1.1));
      for (const offset of [-0.15, 0.15]) {
        box(x - 0.1, 1.58, z + offset, 0.025, 0.32, 0.015, shadeHexColor(color, 0.72));
      }
      box(x + 0.02, 1.48, z - 0.22, 0.48, 0.07, 0.07, shadeHexColor(color, 0.67));
      box(x + 0.02, 1.48, z + 0.22, 0.48, 0.07, 0.07, shadeHexColor(color, 0.67));
      currentSeatId = null;
    });

    if (pov) {
      for (const z of [-1.24, 1.24]) {
        box(0, 1.37, z, L, 0.52, 0.1, '#b9c6b9');
        box(0, 2.64, z, L, 0.3, 0.12, '#d4dfd5');
        for (let i = 0; i < Math.ceil(L / 1.15); i++) {
          const x = -L / 2 + 0.6 + i * 1.15;
          box(x, 1.89, z, 0.09, 0.75, 0.1, '#a0b4af');
        }
        box(0, 2.87, z * 0.76, L, 0.1, 0.48, '#8da69e');
        box(0, 2.98, z * 0.76, L, 0.035, 0.06, night ? '#ffe0a1' : '#f0f6e6');
      }
      box(0, 3.03, 0, L, 0.08, 2.5, '#c3d2c8');
      box(front - 0.04, 1.45, 0, 0.08, 1.35, 2.28, '#587e88');
      box(front - 0.12, 1.45, 0, 0.08, 1.35, 0.045, '#314d4c');
    }
  }

  return faces;
}

export function createGpuRenderer() {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;

  function shader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Shader error');
    }
    return sh;
  }

  try {
    const program = gl.createProgram();
    gl.attachShader(
      program,
      shader(
        gl.VERTEX_SHADER,
        'attribute vec3 pos;attribute vec3 col;varying vec3 color;void main(){gl_Position=vec4(pos,1.);color=col;}'
      )
    );
    gl.attachShader(
      program,
      shader(
        gl.FRAGMENT_SHADER,
        'precision mediump float;varying vec3 color;void main(){gl_FragColor=vec4(color,1.);}'
      )
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    const a = gl.getAttribLocation(program, 'pos');
    const b = gl.getAttribLocation(program, 'col');

    const rgb = (s) => {
      if (s[0] === '#') {
        const n = parseInt(s.slice(1), 16);
        return [n >> 16, (n >> 8) & 255, n & 255];
      }
      return (s.match(/\d+/g) || [127, 127, 127]).slice(0, 3).map(Number);
    };

    return {
      render(faces, project, w, h, dpr) {
        if (gl.isContextLost()) return null;
        const cw = Math.round(w * dpr);
        const ch = Math.round(h * dpr);
        if (cv.width !== cw || cv.height !== ch) {
          cv.width = cw;
          cv.height = ch;
        }
        gl.viewport(0, 0, cv.width, cv.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.useProgram(program);

        const data = [];
        for (const f of faces) {
          const color = rgb(f.c);
          const poly = f.p.map(project);
          for (let i = 1; i < poly.length - 1; i++) {
            for (const j of [0, i, i + 1]) {
              const [x, y, z] = poly[j];
              const world = f.p[j];
              const u = f.p[1].map((v, k) => v - f.p[0][k]);
              const v = f.p[2].map((val, k) => val - f.p[0][k]);
              const n = [
                u[1] * v[2] - u[2] * v[1],
                u[2] * v[0] - u[0] * v[2],
                u[0] * v[1] - u[1] * v[0],
              ];
              const len = Math.hypot(...n) || 1;
              const diffuse = 0.64 + 0.36 * Math.abs((n[0] * 0.35 + n[1] * 0.82 + n[2] * 0.45) / len);
              const band = Math.exp(-Math.pow((world[1] - 2.69 - world[0] * 0.035) / 0.13, 2));
              const spec =
                f.mat === 'glass'
                  ? 0.24 * band + 0.09 * Math.exp(-Math.pow((world[0] + 1.5) / 1.8, 2))
                  : f.mat === 'paint'
                    ? 0.12 * Math.exp(-Math.pow((world[1] - 1.78) / 0.25, 2))
                    : f.mat === 'metal'
                      ? 0.14
                      : 0;
              const light = Math.abs((n[0] * -0.55 + n[1] * 0.7 + n[2] * 0.45) / len);
              const rim = Math.pow(Math.max(0, 1 - Math.abs(n[1] / len)), 4) * 0.045;
              const metal = f.mat === 'metal' ? Math.pow(light, 12) * 0.2 : 0;
              const coat = f.mat === 'paint' ? Math.pow(light, 9) * 0.095 : 0;
              const sky = f.mat === 'glass' ? Math.pow(light, 6) * 0.13 : 0;
              const k = diffuse * (0.8 + 0.17 * Math.min(1, world[1] / 3));

              data.push(
                (x / w) * 2 - 1,
                1 - (y / h) * 2,
                -z / 25,
                ...color.map((col, idx) =>
                  Math.min(1, (col * k) / 255 + spec + metal + coat + sky + rim * (idx === 2 ? 1 : 0.6))
                )
              );
            }
          }
        }

        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(a);
        gl.enableVertexAttribArray(b);
        gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(b, 3, gl.FLOAT, false, 24, 12);
        gl.drawArrays(gl.TRIANGLES, 0, data.length / 6);
        return cv;
      },
      dispose() {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  } catch {
    return null;
  }
}

export function drawEnvironment(ctx, w, h, scene, night, roadTime) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, night ? '#08131e' : scene === 2 ? '#608da7' : '#192c34');
  sky.addColorStop(0.57, night ? '#263747' : scene === 2 ? '#d6e0d7' : '#52636a');
  sky.addColorStop(1, night ? '#0e1920' : '#182a30');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const horizon = h * 0.52;
  const poly = (points, color) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  if (scene === 2) {
    for (let layer = 0; layer < 3; layer++) {
      const pts = [[0, horizon]];
      for (let i = 0; i <= 18; i++) {
        const x = (i * w) / 18;
        pts.push([
          x,
          horizon -
            h *
              (0.08 + layer * 0.035) *
              (1 + Math.sin(i * 1.71 + layer * 2) + 0.44 * Math.cos(i * 2.6 + layer)),
        ]);
      }
      pts.push([w, horizon], [w, h], [0, h]);
      poly(
        pts,
        night ? ['#253d4b', '#1b3338', '#172d31'][layer] : ['#8caca8', '#597f78', '#315e53'][layer]
      );
    }
    poly(
      [
        [w * 0.46, horizon],
        [w * 0.55, horizon],
        [w * 0.98, h],
        [w * 0.02, h],
      ],
      night ? '#242e35' : '#465054'
    );
    for (const side of [-1, 1]) {
      const x = w * 0.5 + side * w * 0.035;
      poly(
        [
          [x, horizon],
          [x + side * w * 0.007, horizon],
          [w * 0.5 + side * w * 0.48, h],
          [w * 0.5 + side * w * 0.45, h],
        ],
        '#d7d8cc'
      );
    }
    for (let i = 0; i < 10; i++) {
      const f = (i / 10 + roadTime * 0.48) % 1;
      const y = horizon + (h - horizon) * f * f;
      const ww = 2 + f * 8;
      ctx.fillStyle = '#e0c888';
      ctx.fillRect(w * 0.5 - ww / 2, y, ww, 2 + f * 18);
    }
  } else {
    const floor = ctx.createLinearGradient(0, horizon, 0, h);
    floor.addColorStop(0, night ? '#2a3841' : '#69777a');
    floor.addColorStop(1, night ? '#101a20' : '#29393d');
    ctx.fillStyle = floor;
    ctx.fillRect(0, horizon, w, h - horizon);
    ctx.strokeStyle = '#a8c0c33a';
    ctx.lineWidth = 1;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * w * 0.03, horizon);
      ctx.lineTo(w * 0.5 + i * w * 0.18, h);
      ctx.stroke();
    }
    for (let i = 1; i <= 7; i++) {
      const y = horizon + (h - horizon) * (i / 7) ** 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (scene === 1) {
      ctx.fillStyle = night ? '#1a2833' : '#b1bfc1';
      ctx.fillRect(0, h * 0.15, w, h * 0.34);
      for (let i = 0; i < 7; i++) {
        const x = (i * w) / 7;
        ctx.fillStyle = night ? '#344d5c' : '#42606c';
        ctx.fillRect(x + 5, h * 0.21, w / 7 - 10, h * 0.23);
        ctx.fillStyle = night ? '#b9c4bc' : '#d0dbda';
        ctx.fillRect(x, h * 0.12, 5, h * 0.48);
      }
      ctx.fillStyle = '#243d3a';
      ctx.fillRect(w * 0.35, h * 0.08, w * 0.3, h * 0.09);
      ctx.fillStyle = '#dce8da';
      ctx.font = `600 ${Math.max(10, w * 0.023)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('VÍA · TERMINAL / 04', w * 0.5, h * 0.14);
      ctx.fillStyle = '#dbbc71';
      ctx.fillRect(0, h * 0.88, w, 3);
    } else {
      for (const i of [0.17, 0.82]) {
        const g = ctx.createRadialGradient(w * i, h * 0.12, 0, w * i, h * 0.12, w * 0.34);
        g.addColorStop(0, '#e2f4fa40');
        g.addColorStop(1, '#e2f4fa00');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, horizon);
      }
    }
  }
}

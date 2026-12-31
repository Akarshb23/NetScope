import { createElement, useEffect, useRef } from "react";

// Golden willow. All coordinates are relative to the tree's centre line.
// The same seed keeps the tree, branches and stars stable across resizes.
const SEED = 75241;
const GAIN = 1.06;   // foliage brightness
const BREEZE = 1;    // wind strength
const FALLING = 74;  // number of drifting characters at desktop size
const LEAF = "xyovuacXY80sef%ztiqrCOxyovx*+";
const MONO = 'Consolas, "DejaVu Sans Mono", Menlo, monospace';
const TAU = Math.PI * 2;
const { sin, cos, abs, sqrt, floor, min, max, exp } = Math;
const clamp = v => max(0, min(1, v));
const mix = (a, b, t) => a + (b - a) * t;

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const pick = (str, random) => str[floor(random() * str.length)];
const ramp = [
  [26, 12, 6], [82, 34, 8], [153, 65, 9], [210, 105, 13],
  [246, 149, 27], [255, 190, 55], [255, 220, 117], [255, 241, 178], [255, 252, 224]
];
const colors = Array.from({ length: 129 }, (_, i) => {
  const k = min(7, i >> 4);
  const rgb = ramp[k].map((a, j) => Math.round(mix(a, ramp[k + 1][j], i / 16 - k)));
  return 'rgb(' + rgb.join(',') + ')';
});
const gold = light => colors[Math.round(128 * clamp(light * GAIN))];

function surface(w, h, scale, x = 0, y = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  return { canvas, ctx, x, y, w: canvas.width / scale, h: canvas.height / scale };
}

function blit(ctx, layer, dx = 0, dy = 0) {
  ctx.drawImage(layer.canvas, layer.x + dx, layer.y + dy, layer.w, layer.h);
}

function ellipseLight(ctx, x, y, rx, ry, rgb, strength) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  const color = a => 'rgba(' + rgb + ',' + a * strength + ')';
  g.addColorStop(0, color(1));
  g.addColorStop(.26, color(.68));
  g.addColorStop(.58, color(.22));
  g.addColorStop(1, color(0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function point(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TAU);
  ctx.fill();
}

function mono(ctx, size, weight = 700) {
  ctx.font = weight + " " + size.toFixed(2) + "px " + MONO;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
}

function makeFlare(cross) {
  const { ctx, canvas } = surface(96, 96, 1);
  ellipseLight(ctx, 48, 48, 48, 48, "255,132,16", .34);
  ellipseLight(ctx, 48, 48, 19, 19, "255,190,51", .78);
  if (cross) {
    ellipseLight(ctx, 48, 48, 2.1, 44, "255,222,130", .92);
    ellipseLight(ctx, 48, 48, 36, 1.8, "255,222,130", .9);
  }
  ellipseLight(ctx, 48, 48, 8, 8, "255,248,187", 1);
  point(ctx, 48, 48, 3.9, "#fffde8");
  return canvas;
}

function spark(ctx, sprite, x, y, radius, brightness) {
  ctx.globalAlpha = clamp(brightness);
  ctx.drawImage(sprite, x - radius, y - radius, 2 * radius, 2 * radius);
  ctx.globalAlpha = 1;
}

const WATER = 856;

function paintSky(s) {
  const { ctx: c } = s.sky;
  const { w, h, top } = s;
  const rand = randomStream(SEED);
  c.fillStyle = "#030306";
  c.fillRect(-w / 2, top, w, h);
  ellipseLight(c, 0, 495, 1060, 800, "58,26,5", .35);
  ellipseLight(c, 0, 592, 650, 544, "125,50,5", .28);
  ellipseLight(c, 0, 814, 980, 123, "161,69,7", .30);
  // A little suspended dust at the horizon.
  for (let i = 0; i < 170; i++) {
    const x = (rand() - rand()) * 1150;
    const y = 780 + rand() * 90 - 110 * rand() ** 4;
    ellipseLight(c, x, y, 32 + rand() * 173, 6 + rand() * 48, "178,76,13", .012 + rand() * .045);
  }
  // The faintest lights scatter just outside the canopy.
  for (let i = 0; i < 1350; i++) {
    const u = (rand() - .5) * Math.PI;
    const r = 1 + .3 * (rand() - rand());
    const x = 635 * r * sin(u);
    const y = 488 - 360 * r * cos(u) + 78 * sin(u * 3) ** 2 + (rand() - .5) * 117;
    const k = rand() ** 3;
    c.globalAlpha = .18 + k * .75;
    point(c, x, y, .27 + .88 * k, gold(.49 + .46 * rand()));
  }
  c.globalAlpha = 1;
  mono(c, 10);
  const count = min(5000, floor(w * (WATER - top) / 870));
  for (let i = 0; i < count; i++) {
    const x = (rand() - .5) * w, y = mix(top, WATER, rand());
    const u = rand() ** 4;
    c.globalAlpha = (.13 + .67 * u) * (.55 + rand() * .45);
    const color = rand() > .33 ? "#ffe7ae" : "#f69e4e";
    if (rand() < .058) {
      c.fillStyle = color;
      c.fillText(pick("+·*.:'", rand), x, y);
    } else {
      point(c, x, y, .3 + .71 * u, color);
    }
    if (u > .70 && rand() < .57) {
      s.stars.push({ x, y, size: 5 + 13 * rand(), phase: TAU * rand(), speed: .4 + rand(), cross: rand() < .47 });
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 1300; i++) {
    const x = (rand() - rand()) * 870;
    const y = WATER - 510 * rand() ** 2;
    c.globalAlpha = rand() * .46;
    point(c, x, y, .28 + rand() * .75, "#ffb339");
  }
  c.globalAlpha = 1;
}

// Each control point is [x, y, radius]. The forks share their starting
// points with the parent limb so that they stay connected at any size.
const BOUGHS = [
  [[-44,837,24],[-8,782,52],[11,710,37],[4,641,38],[-23,555,44],[-10,488,28],[43,414,20],[65,340,12],[48,247,4],[78,143,0]],
  [[2,665,33],[-41,574,37],[-112,519,26],[-214,471,21],[-282,409,11],[-332,343,6],[-398,311,0]],
  [[-118,517,23],[-218,476,17],[-341,462,13],[-424,415,8],[-501,380,3],[-606,393,0]],
  [[-306,465,10],[-399,463,8],[-482,461,4],[-617,426,0]],
  [[-210,468,14],[-257,373,10],[-266,298,6],[-325,223,0]],
  [[-14,537,26],[-60,457,25],[-150,376,18],[-193,313,12],[-183,225,6],[-240,163,0]],
  [[-58,454,20],[-136,417,12],[-201,395,9],[-274,326,3],[-361,279,0]],
  [[-186,313,11],[-241,268,7],[-357,242,0]],
  [[-22,496,20],[-41,401,14],[-21,309,10],[-63,211,6],[-118,129,0]],
  [[-21,318,9],[-5,255,6],[36,191,0]],
  [[-3,684,28],[28,605,35],[106,543,25],[208,506,20],[299,429,13],[336,350,6],[434,300,0]],
  [[100,545,21],[180,478,16],[208,404,11],[267,342,7],[333,262,0]],
  [[209,501,17],[286,487,12],[378,439,9],[481,452,6],[605,404,0]],
  [[335,461,8],[401,402,6],[460,345,0]],
  [[-15,551,28],[48,491,23],[129,432,17],[155,344,10],[211,250,5],[203,176,0]],
  [[125,430,14],[188,397,9],[239,349,6],[291,241,0]],
  [[48,413,15],[102,331,9],[107,260,4],[153,204,0]],
  [[61,334,9],[32,262,6],[-28,179,0]],
  [[-151,371,12],[-133,305,7],[-104,238,1]],
  [[284,485,8],[359,480,6],[459,472,3],[531,420,0]]
];
const ROOTS = [
  [[12,663,13],[-10,745,34],[-43,782,31],[-105,809,22],[-205,812,12],[-320,840,6],[-542,854,0]],
  [[-29,771,26],[-96,819,17],[-186,831,11],[-243,850,5],[-368,855,0]],
  [[9,715,22],[49,780,27],[136,812,18],[239,820,10],[319,844,4],[513,854,0]],
  [[-7,760,32],[37,815,25],[119,827,12],[190,850,6],[326,855,0]],
  [[14,673,10],[9,762,27],[-23,814,29],[-63,842,14],[-166,858,0]],
  [[-35,807,21],[-10,826,18],[18,849,8],[95,858,0]],
  [[-106,806,12],[-192,805,5],[-340,826,0]],
  [[125,808,10],[256,812,5],[370,839,0]],
  [[-18,790,19],[-93,834,10],[-161,841,6],[-239,855,0]]
];

// Catmull–Rom spline. The radius follows the same curve as the centre.
function along(path, t) {
  const n = path.length - 1;
  const u = clamp(t) * n, i = min(floor(u), n - 1), f = u - i;
  const a = path[max(0, i - 1)], b = path[i], c = path[i + 1], d = path[min(i + 2, n)];
  return b.map((v, j) => v + f * .5 * (c[j] - a[j] + f * (2 * a[j] - 5 * v + 4 * c[j] - d[j] +
    f * (3 * (v - c[j]) + d[j] - a[j]))));
}

function limb(s, path, rand, root = false) {
  const c = s.wood.ctx;
  const maxR = max(...path.map(p => p[2]));
  const length = path.reduce((v, p, i) => i ? v + Math.hypot(p[0] - path[i-1][0], p[1] - path[i-1][1]) : 0, 0);
  const steps = Math.ceil(length / 4);
  const phase = rand() * TAU;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const [x, y, r] = along(path, t);
    const [x2, y2] = along(path, t + (t < .999 ? .001 : -.001));
    const a = Math.atan2(y2 - y, x2 - x) + (t < .999 ? 0 : Math.PI);
    const jitter = .6 * sin(i * .56 + phase) + .33 * sin(i * 1.2);
    return { x: x - sin(a) * jitter, y: y + cos(a) * jitter, nx: -sin(a), ny: cos(a),
      r: max(0, r * (1 + .06 * sin(i * .38 + phase))) };
  });
  const ribbon = (p, f) => [p.x + p.nx * p.r * f, p.y + p.ny * p.r * f];
  c.beginPath();
  for (const p of points) c.lineTo(...ribbon(p, -1));
  for (let i = steps; i >= 0; i--) c.lineTo(...ribbon(points[i], 1));
  c.closePath();
  c.fillStyle = "rgba(24,10,3,.82)";
  c.fill();
  c.lineJoin = "round";
  c.lineCap = "round";
  // Tapered bands of bark and fine veins of light between the letters.
  const fibers = Math.ceil(maxR * .86) + 2;
  for (let j = 0; j < fibers; j++) {
    const f = mix(-1, 1, j / (fibers - 1)), phi = rand() * TAU;
    const ridge = j % 5 === 0;
    const amount = rand();
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const twist = .19 * sin(i * .099 + phase) + .065 * sin(i * .21 + phi);
      c.lineTo(...ribbon(points[i], f + twist * (1.05 - f * f)));
    }
    c.lineWidth = ridge ? .65 + amount : 1 + 1.1 * amount;
    c.globalAlpha = ridge ? .28 + .38 * amount : .35;
    c.strokeStyle = gold(ridge ? .46 + amount * .33 : .04 + amount * .26);
    c.stroke();
  }
  c.globalAlpha = 1;
  const fs = (root ? 9.4 : 10.6) * s.detail;
  mono(c, fs);
  for (let i = 1; i < steps - 1; i += 2) {
    const p = points[i];
    const n = Math.max(1, Math.round(p.r * 2 / (fs * .6)));
    for (let j = 0; j < n; j++) {
      const f = 2 * ((j + rand() * .55 + .22) / n) - 1;
      const [x, y] = ribbon(p, f);
      if (y > WATER - 1) continue;
      const twist = sin(6 * f + i * .16 + phase) * .14;
      const brightness = .14 + twist + rand() * .25 + abs(f) ** 3 * .24;
      if (rand() < .14) continue;
      const str = abs(p.ny) > .89 ? "-=~:.*" : abs(p.ny) < .35 ? "iI|l/1:r!" : p.ny * p.nx < 0 ? "xv\\Y:i" : "xv//7r:";
      c.fillStyle = gold(brightness);
      c.fillText(pick(str, rand), x, y);
      if (rand() < .031) s.knots.push({ x, y, phase: rand() * TAU, size: 5 + rand() * 13 });
    }
  }
}

function paintWood(s) {
  const rand = randomStream(SEED + 1);
  // Secondary twigs start on a parent and split into the leaf clusters.
  for (const path of BOUGHS) {
    for (let j = 0; j < 5; j++) {
      const [x, y, r] = along(path, .46 + rand() * .44);
      const dx = (rand() - .5) * 157, dy = -min(y * .22, 26 + rand() * 93);
      limb(s, [[x,y,min(4,r*.6)],[x+dx*.48,y+dy*.36,2],[x+dx*.65,y+dy*.75,1],[x+dx,y+dy,0]], rand);
    }
  }
  for (const path of BOUGHS.slice().reverse()) limb(s, path, rand);
  for (const path of ROOTS) limb(s, path, rand, true);
  // A few continuous filaments connect the flare of the roots to the crown.
  const c = s.wood.ctx;
  c.save();
  c.globalCompositeOperation = "lighter";
  for (let j = 0; j < 15; j++) {
    const f = (j - 7) * 4;
    c.beginPath();
    c.moveTo(-198 + f * 5, 852);
    c.bezierCurveTo(-120 + f * 3, 818, 82 + f, 821, -12 + f, 586);
    c.bezierCurveTo(-38 + f, 511, -9 + f, 494, 44 + f * .5, 403);
    c.lineWidth = j % 4 === 0 ? 1.1 : .55;
    c.strokeStyle = "rgba(255,169,37," + (.1 + .36 * rand()) + ")";
    c.stroke();
  }
  ellipseLight(c, -14, 589, 101, 216, "244,125,11", .09);
  ellipseLight(c, -24, 793, 216, 65, "234,122,12", .11);
  c.restore();
}

// [x, y, horizontal radius, vertical radius, tilt, light, hanging length].
// The two layers leave open space through the centre for the branching limbs.
const FAR = [
  [-104,211,174,103,-.21,.59,44], [114,250,138,91,.18,.55,42],
  [-292,274,137,75,-.34,.62,53], [318,285,154,85,.24,.62,48],
  [-404,340,140,82,-.16,.69,62], [443,383,118,78,.27,.65,42],
  [-240,358,104,77,.12,.52,62], [211,349,134,78,-.23,.48,41],
  [-26,305,96,75,-.07,.56,53],
  [-526,430,104,57,-.12,.64,96], [525,441,131,63,.14,.72,58],
  [-354,391,89,50,-.47,.53,45], [335,384,89,57,.3,.52,55]
];
const NEAR = [
  [-90,142,141,65,-.04,1.05,42], [-224,174,140,55,-.28,1,57],
  [75,176,94,64,.38,.92,43], [-9,233,110,56,-.12,.9,48],
  [-334,225,126,62,-.16,1.03,45], [242,219,159,76,-.08,1.03,40],
  [-164,283,99,61,.02,.86,63], [130,290,73,49,-.15,.9,52],
  [-462,325,133,57,-.31,1.07,54], [-335,323,88,54,-.08,.85,48],
  [395,287,103,72,.32,1.02,48], [291,329,97,49,-.14,.98,55],
  [-44,346,76,50,.15,.94,55], [-117,379,48,31,-.23,.82,42],
  [-543,434,119,58,-.17,1.01,85], [-456,410,60,58,.14,.93,97],
  [531,399,148,73,.19,1.02,87], [416,376,59,47,.06,.8,35],
  [202,402,67,47,-.37,.93,67], [-270,389,63,56,-.27,.9,65],
  [-582,501,68,48,-.23,.84,93], [566,471,76,61,-.22,.95,102],
  [466,463,69,57,.33,.8,70], [-377,432,62,37,-.09,.8,36],
  [-265,138,59,30,-.1,.96,26], [282,158,71,41,.19,1.05,42],
  [488,282,57,38,.31,.9,52], [-505,265,66,40,-.09,.85,37],
  [-619,385,49,38,-.15,.97,62], [389,452,42,29,-.01,.91,65]
];

// Blurring a small copy of the characters gives a glow with the colour
// of the surrounding letters. Only performed when a cluster is built.
function bloom(layer) {
  const mini = document.createElement("canvas");
  mini.width = Math.ceil(layer.w / 4);
  mini.height = Math.ceil(layer.h / 4);
  const a = mini.getContext("2d");
  a.drawImage(layer.canvas, 0, 0, mini.width, mini.height);
  const c = layer.ctx;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.globalAlpha = .41;
  c.filter = "blur(3px)";
  c.drawImage(mini, layer.x, layer.y, layer.w, layer.h);
  c.restore();
}

function crown(s, spec, index, front) {
  const [x, y, rx, ry, slope, lum, tail] = spec;
  const rand = randomStream(SEED + (index + 1) * 914 + (front ? 1234 : 0));
  const padX = rx * 1.35 + 28, padY = ry * 1.5 + rx * abs(slope) + 25;
  const layer = surface(padX * 2, padY * 2 + tail, s.scale, x - padX, y - padY);
  const c = layer.ctx;
  const phase = rand() * TAU;
  const group = { layer, phase, x, y, highlights: [], lights: [], front, dx: 0, dy: 0 };
  // Irregular overlapping sprays within each crown catch light separately.
  const sprays = [];
  for (let j = 0; j < 15; j++) {
    const theta = j * 2.4 + phase;
    const r = sqrt(j / 15);
    const u = .81 * cos(theta) * r, v = .74 * sin(theta) * r;
    const a = .205 + rand() * .31, b = .225 + rand() * .44;
    sprays.push({ u, v, a, b, tint: rand() * .29, trail: (rand() * .9 + .1) * tail });
    const gx = x + u * rx, gy = y + v * ry + u * slope * rx;
    ellipseLight(c, gx, gy, rx * a * 1.25, ry * b * 1.29, "20,8,2", .66);
    ellipseLight(c, gx - 4, gy - 7, rx * a * 1.67, ry * b * 1.5, "183,80,2", .14 * lum);
  }
  const size = (front ? 11.9 : 10) * s.detail;
  const cw = size * .61, ch = size * .89;
  group.font = size;
  mono(c, size, front ? 700 : 500);
  const seedY = rand() * ch;
  for (let xx = -rx * 1.29; xx < rx * 1.29; xx += cw) {
    const strand = rand() ** 1.35;
    let fringe = 0;
    for (let yy = -ry * 1.39 + seedY; yy < ry * 1.36 + tail; yy += ch) {
      const u = xx / rx;
      const v = (yy - xx * slope) / ry;
      let best = -9, light = 0;
      for (const spray of sprays) {
        let dx = (u - spray.u) / spray.a, dy = (v - spray.v) / spray.b;
        if (dy > 0) {
          dy /= 1 + strand * spray.trail / (spray.b * ry);
          dx += .12 * dy * sin(yy * .05 + phase);
        }
        const d = 1 - sqrt(dx * dx + dy * dy);
        if (d <= best) continue;
        best = d;
        light = .29 + spray.tint - dy * .24 - dx * .09 + d * .15;
      }
      const edge = best + .14 * sin(.084 * xx + .071 * yy + phase) + .09 * cos(.15 * yy - .13 * xx);
      if (edge < -.29 || rand() > .95 * clamp((edge + .26) * 2.35)) continue;
      const px = x + xx + (rand() - .5) * cw * .25 + 1.5 * sin(yy * .051 + phase);
      const py = y + yy + (rand() - .5) * ch * .21;
      const value = (light - v * .039 + .125 * cos(.07 * px - py * .059) +
        .055 * sin(.093 * px + .036 * py) + (rand() - .5) * .39) * lum;
      const glyph = pick(edge < .05 ? "+xv'*.oy:;" : LEAF, rand);
      c.globalAlpha = .62 + .38 * clamp(edge * 2.3 + .44);
      if (front && rand() < .111) {
        group.highlights.push({ x: px, y: py, phase: rand() * TAU, glyph, value, alpha: c.globalAlpha });
      } else {
        c.fillStyle = gold(max(.09, value));
        c.fillText(glyph, px, py);
      }
      c.globalAlpha = 1;
      if (front && rand() < .031) group.lights.push({ x: px, y: py, phase: rand() * TAU, size: 5 + 16 * rand(), cross: rand() < .15 });
      if (value > .5 || rand() < .15) fringe = py;
    }
    if (front && fringe > 296) {
      // Trailing chains of glyphs catch a little light at their tips.
      const trail = randomStream(SEED + index * 245 + floor(xx * 20));
      if (tail > 48 && trail() < .29) {
        const count = 1 + floor(trail() ** 1.5 * tail / 8);
        for (let k = 0; k < count; k++) {
          const py = fringe + ch * .95;
          if (py > y + padY + tail - 12) break;
          const px = x + xx + 4 * sin(k * .34 + phase);
          const hot = trail() < .23;
          c.fillStyle = gold((hot ? .73 : .24) + trail() * .12);
          c.fillText(pick("x.i:'v+o", trail), px, py);
          if (hot) group.lights.push({x: px, y: py, phase: trail() * TAU, size: 14, cross: false});
          fringe = py;
        }
      }
      s.tips.push({ x: x + xx, y: fringe, group });
    }
  }
  // Tiny warm specks break up the edge of the terminal grid.
  for (let j = 0; j < rx * 3.25; j++) {
    const a = rand() * TAU, r = sqrt(rand()) * 1.33;
    const dx = r * rx * cos(a);
    c.globalAlpha = rand() * .85;
    point(c, x + dx, y + dx * slope + r * ry * sin(a), .39 + rand() * 1.17, gold(lum * (.55 + rand() * .6)));
  }
  c.globalAlpha = 1;
  bloom(layer);
  return group;
}

function paintBank(s) {
  const c = s.wood.ctx, rand = randomStream(SEED + 7);
  mono(c, 9 * s.detail);
  for (let i = 0; i < 3300; i++) {
    const x = (rand() - rand()) * 810;
    const k = exp(-((x / 337) ** 2));
    const y = WATER - k * 47 - 3 + (1 - .64 * k) * (rand() - .68) * 30 + rand() * 30;
    if (y > WATER || abs(x) < 79 && rand() < .8) continue;
    c.fillStyle = gold(.15 + rand() * .62);
    c.globalAlpha = (.1 + .89 * rand()) * (1 - abs(x) / 830);
    if (i % 3 === 0) c.fillText(pick("*/.,+xi~:-", rand), x, y);
    else point(c, x, y, .36 + rand() * 1.22, c.fillStyle);
    if (rand() < .027) s.knots.push({ x, y, phase: rand() * TAU, size: 7 + rand() * 11 });
  }
  c.globalAlpha = 1;
}

function paintWater(s) {
  const c = s.sky.ctx, rand = randomStream(SEED + 8);
  const depth = s.top + s.h - WATER;
  c.fillStyle = "#030305";
  c.fillRect(-s.w / 2, WATER, s.w, depth);
  ellipseLight(c, 0, WATER + 1, 650, 103, "185,71,4", .21);
  ellipseLight(c, 0, WATER - 6, 127, 201, "249,140,13", .19);
  const count = floor(min(3500, s.w * 1.25));
  for (let i = 0; i < count; i++) {
    const v = rand() ** 2.35;
    const d = v * min(260, depth);
    const x = (rand() - rand()) * (940 - 470 * sqrt(v));
    const strength = exp(-d / 66 - abs(x) / 271) * rand() ** 2;
    const width = 1 + rand() ** 2 * (15 + 56 * sqrt(v));
    c.globalAlpha = strength * .87;
    c.fillStyle = gold(.23 + rand() * .6);
    c.fillRect(x, WATER + 1 + d, width, .4 + rand() * 1.25);
    if (strength > .095) s.ripples.push({ x, y: WATER + 1 + d, width, phase: rand() * TAU, strength });
  }
  c.globalAlpha = 1;
}

function createScene(width, height, dpr) {
  // Narrow the spread on portrait displays and move the horizon up.
  const portrait = clamp((1.43 - width / height) / .93);
  const spread = 1 - .31 * portrait;
  const unit = min(height / 1000, width / (1470 * spread));
  const w = width / (unit * spread), h = height / unit;
  const top = -(h - 1000) * .54;
  const scale = unit * dpr;
  const s = {
    w, h, top, unit, spread, scale, detail: 1 + portrait * .29,
    stars: [], knots: [], tips: [], leaves: [], ripples: [],
    star: makeFlare(true), ember: makeFlare(false),
    sky: surface(w, h, scale * (spread < .85 ? .92 : 1), -w / 2, top),
    wood: surface(1660, 805, scale, -830, 65)
  };
  paintSky(s);
  paintWater(s);
  s.wood.ctx.save();
  s.wood.ctx.beginPath();
  s.wood.ctx.rect(-830, 65, 1660, WATER - 65);
  s.wood.ctx.clip();
  paintWood(s);
  paintBank(s);
  s.wood.ctx.restore();
  // A slight warm highlight where the roots meet the water.
  ellipseLight(s.wood.ctx, 0, WATER - 3, 425, 7, "255,158,18", .26);
  s.far = FAR.map((spec, i) => crown(s, spec, i, false));
  s.near = NEAR.map((spec, i) => crown(s, spec, i, true));
  const rand = randomStream(SEED + 9);
  const ends = s.tips.filter(p => abs(p.x) > 95 && p.y > 380);
  for (let i = 0; i < FALLING * (1 - portrait * .3); i++) {
    const start = pick(ends, rand);
    s.leaves.push({
      start, glyph: pick(LEAF, rand), life: 4 + rand() * 5, phase: rand() * TAU,
      drift: 25 + rand() * 102, strength: .35 + rand() * .65, near: rand() < .25,
      end: WATER - 4 - rand() * 18 - 27 * exp(-((start.x / 340) ** 2))
    });
  }
  s.motes = Array.from({ length: 86 }, () => ({
    x: (rand() - .5) * 1530, y: 198 + 586 * rand(), speed: .24 + rand() * .48,
    phase: rand() * TAU, size: 6 + 10 * rand()
  }));
  return s;
}

function paintCrowns(c, s, groups, t, pointer) {
  for (const g of groups) {
    const sway = BREEZE * (g.front ? 1 : .56) * (1.12 - g.y / 890);
    g.dx = sway * (8 * sin(t * .74 - g.x * .003) + 3.6 * sin(t * 1.38 + g.phase));
    g.dy = sway * (1.9 * cos(t * 1.02 + g.phase) + 1.6 * sin(g.dx * .15));
    blit(c, g.layer, g.dx, g.dy);
    if (!g.front) continue;
    mono(c, g.font);

    for (const h of g.highlights) {
      const pulse = .5 + .5 * sin(t * 1.63 + h.phase);
      const wave = .5 + .5 * sin(t * 1.27 - h.x * .019 + h.y * .021);
      let intensity = .84 * wave * pulse ** 3;
      if (pointer.power) {
        const dist = (pointer.x - h.x) ** 2 + (pointer.y - h.y) ** 2;
        intensity += .82 * pointer.power * exp(-dist / 7400);
      }
      // Change the symbol during the dim part of its shimmer cycle.
      const cycle = floor((t * 1.63 + h.phase + Math.PI / 2) / TAU);
      const glyph = cycle ? LEAF[(floor(h.phase * 41) + cycle * 7) % LEAF.length] : h.glyph;
      c.globalAlpha = h.alpha * (.83 + .17 * pulse);
      c.fillStyle = gold(max(.11, h.value) + intensity * .58);
      c.fillText(glyph, h.x + g.dx, h.y + g.dy);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "lighter";
    for (const p of g.lights) {
      const k = .5 + .5 * sin(1.9 * t + p.phase + .01 * p.y);
      spark(c, p.cross ? s.star : s.ember, p.x + g.dx, p.y + g.dy, p.size * (.43 + .89 * k), .14 + .86 * k ** 3);
    }
    c.globalCompositeOperation = "source-over";
  }
}

function paintLeaves(c, s, t) {
  for (const leaf of s.leaves) {
    const { start, life, phase, drift, end, strength } = leaf;
    const u = (t / life + phase / TAU) % 1;
    const v = min(1, u / .82);
    const gust = sin(t * 1.89 + 3 * phase);
    const x = start.x + (1 - v) * start.group.dx + BREEZE *
      (v * drift + (22 * sin(v * 11 + phase) + 10 * gust) * sin(v * Math.PI));
    const y = mix(start.y + start.group.dy, end, .66 * v + .34 * v * v) + 4 * sin(16 * v) * sin(v * Math.PI);
    const alpha = strength * min(1, u * 10, (1 - u) * 5.55) * (.84 + .16 * gust);
    const r = leaf.near ? 1.18 : .91;
    c.save();
    c.translate(x, y);
    c.rotate(.49 * gust * (1 - v * v));
    c.scale(r, r);
    spark(c, s.ember, 0, 0, 17, .41 * alpha);
    c.globalAlpha = alpha;
    c.fillStyle = gold(leaf.near ? .9 : .63);
    c.fillText(leaf.glyph, 0, 0);
    c.restore();
  }
}

function render(c, s, time, pointer) {
  const { scale, spread, top } = s;
  c.setTransform(scale * spread, 0, 0, scale, c.canvas.width / 2, -top * scale);
  blit(c, s.sky);
  c.globalCompositeOperation = "lighter";
  for (const p of s.stars) {
    const a = .5 + .5 * cos(time * p.speed + p.phase);
    spark(c, p.cross ? s.star : s.ember, p.x, p.y, p.size * (.47 + .59 * a), .09 + .67 * a ** 3);
  }
  c.fillStyle = "#ffb836";
  for (const r of s.ripples) {
    const k = .5 + .5 * cos(time * 1.41 + r.phase);
    c.globalAlpha = r.strength * k * .66;
    c.fillRect(r.x + 11 * sin(.73 * time + r.phase), r.y, r.width * (.42 + k), 1);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  paintCrowns(c, s, s.far, time, pointer);
  blit(c, s.wood);
  c.globalCompositeOperation = "lighter";
  for (const p of s.knots) {
    const a = .5 + .5 * sin(1.45 * time - p.y * .044 + p.phase);
    spark(c, s.ember, p.x, p.y, p.size * (.6 + .4 * a), .11 + .63 * a ** 3);
  }
  c.globalCompositeOperation = "source-over";
  paintCrowns(c, s, s.near, time, pointer);
  // A sparse layer of fireflies floats in front of the moving leaves.
  c.globalCompositeOperation = "lighter";
  for (const p of s.motes) {
    const k = time * p.speed + p.phase;
    const x = p.x + 35 * sin(k) + 9 * cos(k * 2.47);
    const y = p.y + 17 * cos(k * 1.87) - 22 * sin(k * .79);
    const a = (.5 + .5 * cos(k * 3.8)) ** 2;
    spark(c, s.ember, x, y, p.size * (.59 + .54 * a), .08 + .83 * a);
  }
  c.globalCompositeOperation = "source-over";
  mono(c, 12 * s.detail);
  paintLeaves(c, s, time);
}


// Attach the drawing to one full-viewport canvas. The animation never sets
// React state, and the expensive layers are rebuilt only after resizing.
function mountTree(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = { x: 0, y: 0, power: 0 };
  const frameTime = 1000 / 30;
  let scene, frame, resizeTimer;
  let width = 0, height = 0, ratio = 0;
  let elapsed = 0, last = 0, due = 0;

  function stop() {
    cancelAnimationFrame(frame);
    last = 0;
    due = 0;
  }

  function animate(now) {
    if (document.hidden || motion.matches) return;
    if (now >= due - .5) {
      const dt = last ? min(.1, (now - last) / 1000) : 0;
      elapsed += dt;
      last = now;
      due = due && now - due < frameTime ? due + frameTime : now + frameTime;
      pointer.power *= exp(-dt * 2.75);
      if (pointer.power < .005) pointer.power = 0;
      render(ctx, scene, elapsed, pointer);
    }
    frame = requestAnimationFrame(animate);
  }

  function refresh() {
    stop();
    if (document.hidden) return;
    const w = max(1, canvas.clientWidth), h = max(1, canvas.clientHeight);
    const dpr = min(2, window.devicePixelRatio || 1, sqrt(3200000 / (w * h)));
    if (w !== width || h !== height || dpr !== ratio) {
      width = w;
      height = h;
      ratio = dpr;
      canvas.width = max(1, Math.round(w * dpr));
      canvas.height = max(1, Math.round(h * dpr));
      scene = createScene(w, h, dpr);
    }
    pointer.power = 0;
    if (motion.matches) render(ctx, scene, elapsed, pointer);
    else frame = requestAnimationFrame(animate);
  }

  function resize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refresh, 125);
  }

  function move(event) {
    if (!scene || motion.matches || document.hidden) return;
    pointer.x = (event.clientX - width / 2) / (scene.unit * scene.spread);
    pointer.y = event.clientY / scene.unit + scene.top;
    pointer.power = 1;
  }

  // Scheduling the first build also avoids doing it twice in React StrictMode.
  frame = requestAnimationFrame(refresh);
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", refresh);
  motion.addEventListener("change", refresh);
  return () => {
    stop();
    clearTimeout(resizeTimer);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", refresh);
    motion.removeEventListener("change", refresh);
  };
}

// Place <TreeBackground /> once, next to your page content. If the page
// has an opaque parent, give that parent isolation: isolate or use zIndex.
export default function TreeBackground({ zIndex = -1 } = {}) {
  const ref = useRef(null);
  useEffect(() => mountTree(ref.current), []);
  return createElement("div", {
    className: "world-tree-background",
    "aria-hidden": true,
    style: {
      position: "fixed", inset: 0, zIndex, pointerEvents: "none",
      overflow: "hidden", background: "#030306"
    }
  }, createElement("canvas", {
    ref,
    className: "world-tree-background__canvas",
    style: { display: "block", width: "100%", height: "100%" }
  }));
}

import { text } from '../site.config.js';

const vertexShader = `#version 300 es
void main() {
  vec2 corners[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
  gl_Position = vec4(corners[gl_VertexID], 0., 1.);
}`;

// The material map stores gold, silver and relief in its RGB channels.
const fragmentShader = `#version 300 es
precision highp float;
out vec4 frag;
uniform vec2 res;
uniform sampler2D material;
uniform vec2 rotation;

mat3 rx(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1, 0, 0, 0, c, s, 0, -s, c);
}

mat3 ry(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0, -s, 0, 1, 0, s, 0, c);
}

vec3 materialAt(vec2 p) {
  return texture(material, clamp(vec2(.5 + p.x / 2., .5 - p.y / 2.), .0005, .9995)).rgb;
}

const float thickness = .092;
float distanceToMedal(vec3 p) {
  float bevel = .026;
  vec2 edge = vec2(length(p.xy) - .985, abs(p.z) - thickness) + bevel;
  return min(max(edge.x, edge.y), 0.) + length(max(edge, 0.)) - bevel;
}

vec3 surfaceNormal(vec3 p) {
  vec2 e = vec2(.0006, 0);
  return normalize(vec3(distanceToMedal(p + e.xyy) - distanceToMedal(p - e.xyy),
    distanceToMedal(p + e.yxy) - distanceToMedal(p - e.yxy),
    distanceToMedal(p + e.yyx) - distanceToMedal(p - e.yyx)));
}

vec3 reflectedLights(vec3 r, float roughness) {
  float blur = roughness * .7;
  vec3 light = mix(vec3(.008, .009, .012), vec3(.13, .15, .19), smoothstep(-.8, .9, r.y));
  light += vec3(.10, .11, .13) * pow(max(r.z, 0.), 2.);
  float left = exp(-pow(abs((r.x + .38) / (.29 + blur)), 6.) - pow(abs((r.y - .55) / (.56 + blur)), 6.));
  float right = exp(-pow(abs((r.x - .66) / (.16 + blur)), 6.) - pow(abs((r.y - .12) / (.68 + blur)), 6.));
  light += (vec3(5.5, 5.35, 5.1) * left + vec3(3.9, 4.2, 4.8) * right) * smoothstep(-.2, .5, r.z);
  float lower = exp(-pow(abs((r.y + .64) / (.08 + blur)), 4.) - pow(abs((r.x + .08) / (.84 + blur)), 4.));
  float upper = exp(-pow(abs((r.y - .85) / (.075 + blur)), 4.));
  light += vec3(2.9, 2.65, 2.25) * lower * smoothstep(-.4, .25, r.z) + vec3(2.1, 2.2, 2.4) * upper;
  vec3 fill = r - vec3(.05, .15, 1.);
  return light + vec3(.18, .18, .19) * exp(-dot(fill, fill) * 4.);
}

void main() {
  vec2 pixel = (gl_FragCoord.xy - .5 * res) / res.x;
  mat3 orient = ry(rotation.y) * rx(rotation.x);
  mat3 inverseOrient = transpose(orient);
  vec3 origin = inverseOrient * vec3(0, 0, 4.4);
  vec3 ray = inverseOrient * normalize(vec3(pixel * 2.26, -4.4));
  float nearFace = (-thickness - .025 - origin.z) / ray.z;
  float farFace = (thickness + .025 - origin.z) / ray.z;
  float travel = max(0., min(nearFace, farFace));
  float limit = max(nearFace, farFace) + .001;
  bool hit = false;
  vec3 p;
  for (int i = 0; i < 44; i++) {
    p = origin + ray * travel;
    float distance = distanceToMedal(p);
    if (distance < .00035) { hit = true; break; }
    travel += max(distance, .00035);
    if (travel > limit) break;
  }
  if (!hit) { frag = vec4(0); return; }

  vec3 n = surfaceNormal(p);
  vec3 map = materialAt(p.xy);
  float front = smoothstep(.55, .98, n.z);
  float gold = mix(map.r, 1., 1. - front);
  float silver = map.g * front;
  float metal = clamp(gold + silver, 0., 1.);
  vec3 reflectance = mix(mix(vec3(.048, .047, .047), vec3(1., .52, .095), gold), vec3(.96, .97, .99), silver);

  vec2 e = vec2(.003, 0);
  vec2 relief = vec2(materialAt(p.xy + e.xy).b - materialAt(p.xy - e.xy).b,
    materialAt(p.xy + e.yx).b - materialAt(p.xy - e.yx).b) * 3.;
  n = normalize(orient * (n + front * vec3(p.xy * .145 - relief, 0.)));
  vec3 v = normalize(-orient * ray);
  float grazing = 1. - max(dot(n, v), 0.);
  vec3 light = reflectedLights(reflect(-v, n), .038 + .010 * (1. - metal));
  vec3 fresnel = reflectance + (1. - reflectance) * pow(grazing, 5.);
  vec3 metalColor = light * fresnel * mix(.46, 1.34, metal);

  float glassEdge = pow(grazing, 4.2);
  vec3 glassColor = light * mix(.012, .42, glassEdge) * vec3(.92, .96, 1.04);
  glassColor += vec3(.00020, .00026, .00038) * (1. + .85 * pow(1. - max(n.z, 0.), 2.));
  glassColor += vec3(.0035, .0042, .0052) * pow(glassEdge, 1.6) * (.35 + .65 * front);
  glassColor *= mix(.78, 1., smoothstep(.16, .70, map.b)) * mix(.72, 1., front);
  vec3 color = mix(glassColor, metalColor, metal) * mix(1., mix(.84, 1., smoothstep(.18, .60, map.b)), front);
  frag = vec4(pow(color / (color + 1.), vec3(1. / 2.2)), 1.);
}`;

function createProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

let started = false;

export async function startHeroMedal(motion) {
  if (started) return;
  started = true;
  const medal = document.getElementById('hero-medal');
  const canvas = medal.querySelector('canvas');
  medal.setAttribute('aria-label', text('heroMedal'));

  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false });
  if (!gl) return;

  const image = new Image();
  image.src = new URL('./home/aurum-medal-material.png', import.meta.url);
  let program;
  try {
    await image.decode();
    program = createProgram(gl);
  } catch {
    return;
  }
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

  const resolution = gl.getUniformLocation(program, 'res');
  const rotation = gl.getUniformLocation(program, 'rotation');
  const initialX = .11;
  const initialY = -.20;
  let x = initialX;
  let y = initialY;
  let targetX = x;
  let targetY = y;
  let frame = 0;
  let lastFrameTime = 0;
  let idleTime = 0;
  let rotationPhase = 0;
  let inView = false;
  let pointerNear = false;
  let keyboardActive = false;
  let drag;

  function draw(now) {
    frame = 0;
    if (!canvas.clientWidth || gl.isContextLost()) return;
    const elapsed = lastFrameTime ? Math.min(now - lastFrameTime, 50) : 1000 / 60;
    lastFrameTime = now;
    const idle = !motion.matches && !pointerNear && !drag && !keyboardActive;
    idleTime = idle ? idleTime + elapsed : 0;
    const automatic = idleTime >= 650;
    if (automatic) rotationPhase = (rotationPhase + elapsed * 2 * Math.PI / 13000) % (2 * Math.PI);
    const nextX = automatic ? initialX + Math.sin(rotationPhase * 2) * .11 : targetX;
    const nextY = automatic ? initialY + Math.sin(rotationPhase) * .52 : targetY;
    const moving = !motion.matches && Math.abs(nextX - x) + Math.abs(nextY - y) > .001;
    const step = moving ? 1 - Math.exp(-elapsed / (automatic ? 360 : 95)) : 1;
    x += (nextX - x) * step;
    y += (nextY - y) * step;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(resolution, canvas.width, canvas.height);
    gl.uniform2f(rotation, x, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    medal.classList.add('is-rendered');
    if (idle || moving) requestDraw();
    else lastFrameTime = 0;
  }

  function requestDraw() {
    if (inView && !frame) frame = requestAnimationFrame(draw);
  }

  function rotate(nextX, nextY) {
    targetX = Math.max(-.72, Math.min(.72, nextX));
    targetY = Math.max(-.95, Math.min(.95, nextY));
    requestDraw();
  }

  const resize = new ResizeObserver(([entry]) => {
    const ratio = Math.min(devicePixelRatio || 1, 1.65);
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    requestDraw();
  });
  resize.observe(medal);

  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) {
      pointerNear = medal.matches(':hover');
      requestDraw();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrameTime = 0;
    }
  });
  visibility.observe(medal);

  const controls = new AbortController();
  const options = { signal: controls.signal };
  motion.addEventListener('change', requestDraw, options);
  medal.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    keyboardActive = false;
    rotate(x, y);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, targetX, targetY };
    medal.setPointerCapture(event.pointerId);
  }, options);
  medal.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointerNear = true;
    rotate(x, y);
  }, options);
  medal.addEventListener('pointermove', (event) => {
    if (drag) {
      if (event.pointerId !== drag.id) return;
      rotate(drag.targetX + (event.clientY - drag.y) * .008, drag.targetY + (event.clientX - drag.x) * .008);
    } else if (event.pointerType === 'mouse' && !motion.matches) {
      const rect = medal.getBoundingClientRect();
      rotate(initialX - ((event.clientY - rect.top) / rect.height - .5) * .36,
        initialY + ((event.clientX - rect.left) / rect.width - .5) * .58);
    }
  }, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    medal.addEventListener(type, (event) => {
      if (event.pointerId !== drag?.id) return;
      drag = undefined;
      requestDraw();
    }, options);
  }
  medal.addEventListener('pointerleave', () => {
    pointerNear = false;
    requestDraw();
  }, options);
  const directions = { ArrowLeft: [0, -.1], ArrowRight: [0, .1], ArrowUp: [-.1, 0], ArrowDown: [.1, 0] };
  medal.addEventListener('keydown', (event) => {
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    rotate((keyboardActive ? targetX : x) + direction[0], (keyboardActive ? targetY : y) + direction[1]);
    keyboardActive = true;
  }, options);
  medal.addEventListener('blur', () => {
    keyboardActive = false;
    requestDraw();
  }, options);

  canvas.addEventListener('webglcontextlost', () => {
    controls.abort();
    resize.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
    medal.classList.remove('is-rendered');
    medal.removeAttribute('tabindex');
    medal.setAttribute('role', 'img');
    medal.setAttribute('aria-label', text('heroMedal'));
  }, { once: true });
  medal.tabIndex = 0;
  medal.setAttribute('role', 'group');
  medal.setAttribute('aria-label', text('rotateMedal'));
}

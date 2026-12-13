import plaqueShader from './brandplate.glsl?raw';

// Revolve the rounded disc from the Aurum / Obsidian reference.
// The rounded bevel is tangent to the face and side wall.
function makeMedal(gl) {
  const radius = .985, depth = .092, fillet = .026;
  const rings = [[0, depth, 0]];
  for (const sign of [1,-1]) {
    for (let i = 0; i <= 16; i++) {
      const angle = (sign === 1 ? i : 16-i)*Math.PI/32;
      rings.push([radius-fillet+fillet*Math.sin(angle),
        sign*(depth-fillet+fillet*Math.cos(angle)),
        sign === 1 ? angle : Math.PI-angle]);
    }
  }
  rings.push([0,-depth,Math.PI]);
  const points = [], indices = [], slices = 1024;
  for (const [r,z,a] of rings) {
    for (let i = 0; i < slices; i++) {
      const angle = i * 2 * Math.PI / slices;
      const x = Math.cos(angle), y = Math.sin(angle);
      points.push(r*x, r*y, z, Math.sin(a)*x, Math.sin(a)*y, Math.cos(a));
    }
  }
  for (let row = 0; row < rings.length - 1; row++) {
    for (let i = 0; i < slices; i++) {
      const a = row*slices+i, b = row*slices+(i+1)%slices;
      indices.push(a, a+slices, b, b, a+slices, b+slices);
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i*12);
  }
  gl.bindVertexArray(null);
  return { vao, count: indices.length };
}

const medalVertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform mat3 orient;
uniform vec4 lens; // film offset, focal length and camera distance in medal radii
uniform float aspect;
out vec3 point, view, surface;
void main() {
  point = position;
  surface = normal;
  vec3 world = orient*position;
  view = vec3(0,0,lens.w)-world;
  vec2 projected = lens.xy * view.z + world.xy * lens.z;
  gl_Position = vec4(projected * vec2(2./aspect,2.), -world.z, view.z);
}`;

// Both surfaces see the same softbox in screen space, measured in medal radii.
const softbox = `
uniform vec2 viewport;
uniform float stripPosition, discSize;
float whiteStrip() {
  vec2 pos = (gl_FragCoord.xy-.5*viewport)/viewport.y;
  float d = ((pos.x-.12*pos.y)/discSize-stripPosition)/2.5;
  return 1.35*exp(-121.*d*d)+.28*exp(-10.24*d*d);
}`;

const finish = `vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// All lights are neutral. Only the material response carries colour.
float reflectedLights(vec3 r, float roughness) {
  float blur = roughness * .7;
  float light = mix(.009, .15, smoothstep(-.8, .9, r.y));
  light += .11 * pow(max(r.z, 0.), 2.);
  float left = exp(-pow(abs((r.x + .38) / (.29 + blur)), 6.) - pow(abs((r.y - .55) / (.56 + blur)), 6.));
  float right = exp(-pow(abs((r.x - .66) / (.16 + blur)), 6.) - pow(abs((r.y - .12) / (.68 + blur)), 6.));
  light += (5.35 * left + 4.2 * right) * smoothstep(-.2, .5, r.z);
  float lower = exp(-pow(abs((r.y + .64) / (.08 + blur)), 4.) - pow(abs((r.x + .08) / (.84 + blur)), 4.));
  float upper = exp(-pow(abs((r.y - .85) / (.075 + blur)), 4.));
  light += 2.65 * lower * smoothstep(-.4, .25, r.z) + 2.2 * upper;
  vec3 bounce = r - vec3(.05, .15, 1.);
  return light + .18 * exp(-dot(bounce, bounce) * 4.);
}


vec3 materialResponse(vec3 f0, float grazing, float metal, float height) {
  vec3 fresnel = f0+(1.-f0)*pow(grazing,5.);
  vec3 richGold = mix(f0 * vec3(1.,.72,.35), fresnel, pow(grazing,1.6));
  float polish = mix(.78,1.,smoothstep(.16,.70,height));
  vec3 glass = mix(.012,.42,pow(grazing,4.2))*vec3(.92,.96,1.04)*polish;
  return mix(glass,1.55*richGold,metal);
}`;

const medalFragment = `#version 300 es
precision highp float;
in vec3 point, view, surface;
uniform mat3 orient;
uniform vec3 sweep;
uniform float time, fill;
${softbox}
${finish}
uniform sampler2D material;
out vec4 result;

float gaussian(float x) { return exp(-x*x); }
vec3 sampleFace(vec2 p) {
  return texture(material, .5 + p * vec2(.5,-.5)).rgb;
}

void main() {
  vec2 p = point.xy;
  float radius = length(p);
  float angle = atan(p.y,p.x);
  vec3 map = sampleFace(p);
  vec2 e = vec2(.003,0.);
  vec2 relief = vec2(sampleFace(p+e.xy).b-sampleFace(p-e.xy).b,
                      sampleFace(p+e.yx).b-sampleFace(p-e.yx).b)*3.;
  float front = smoothstep(.55,.98,surface.z);
  float gold = mix(1.,map.r,front);
  float silver = map.g*front;
  float metal = min(1.,gold+silver);
  vec3 n = normalize(orient*(surface + front*vec3(p*.145-relief,0.)));
  vec3 v = normalize(view);
  vec3 r = reflect(-v,n);
  vec3 f0 = mix(mix(vec3(.048),vec3(1.,.52,.095),gold),vec3(.96,.97,.99),silver);
  float grazing = 1.-clamp(dot(n,v),0.,1.);

  // 1. 压低环境贴图模糊度，让柔光箱边缘更锐利
  float env = reflectedLights(r, .012 + .022 * (1. - metal));
  float strip = whiteStrip() * (.7 + .3 * front);
  float polish = mix(.78,1.,smoothstep(.16,.70,map.b));
  vec3 response = materialResponse(f0,grazing,metal,map.b);
  vec3 face = env * response + (1. - metal) * polish * vec3(.0002, .00026, .00038);

  // 2. 扫光阶段：用双层高光（极锐镜面 + 紧凑光泽）替代原本发糊的 pow(..., 30.)
  float delta = sweep.x - angle;
  float age = atan(sin(delta), cos(delta)) / sweep.y;
  float wave = sin(24. * angle - time * 4.) * .006 + sin(41. * angle + time * 8.) * .003;
  float phase = age - wave;
  float pulse = smoothstep(0., .095, phase) * (1. - smoothstep(.38, 1., phase));
  float head = gaussian((phase - .13) * 8.) * smoothstep(0., .09, phase);

  vec3 lamp = orient * (vec3(cos(sweep.x), sin(sweep.x), .22) * 1.16 - point);
  float ndh = max(dot(normalize(lamp), r), 0.);
  float sharpSpec = pow(ndh, 240.) * 3.8; // 刀锋般的镜面反光
  float sheenSpec = pow(ndh, 36.) * 0.65; // 紧贴高光的金色晕染

  // 倒角边缘的高光条变窄、变亮
  float bevel = gaussian((surface.z - .72) * 14.) * 1.4 + .45 * gaussian(surface.z * 12.);
  float falloff = exp(-max(.0, .965 - radius) * 22.);

  // 压低平铺底亮(.06)，同时把锐利的环境反射(env)混进扫光里，特写时也能反射出光带
  float strength = .06 + .25 * bevel + sharpSpec + sheenSpec + .42 * env * metal + .18 * grazing + .25 * length(relief);
  float arc = (.55 * pulse + 1.15 * head) * sweep.z * falloff * strength;

  vec3 reflected = response * (arc + strip * fill);
  // 即使在特写镜头(fill=0)也保留极微弱(0.06)的环境反射，勾出纯金轮廓
  vec3 color = max(fill, 0.06) * face + reflected;

  // 3. ACES 色调映射：高光自然过渡到白金，暗部沉稳不发灰
  color = pow(aces(color * 1.15), vec3(1. / 2.2));
  float energy = dot(reflected, vec3(.2126, .7152, .0722));
  result = vec4(color, smoothstep(.18, 1.35, energy));
}`;

const screenVertex = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(2.*uv-1.,0.,1.);
}`;

const blurFragment = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 stepUV;
in vec2 uv;
out vec4 result;
void main() {
  vec3 glow = vec3(0.);
  for (int i=-8; i<=8; ++i) {
    float offset = float(i);
    vec4 c = texture(source,uv+stepUV*offset);
    vec3 light = c.rgb * (stepUV.x>0. ? c.a : 1.);
    glow += light*exp(-offset*offset*.054)*.132;
  }
  result = vec4(glow,1.);
}`;

// Diffuse the existing highlights at 1/8 resolution. The first pass uses
// the bloom mip chain to prefilter fine glints before the wider scattering.
const mistFragment = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 stepUV;
uniform float time;
in vec2 uv;
out vec4 result;
void main() {
  bool horizontal = stepUV.x > 0.;
  vec3 light = vec3(0.);
  for(int i=-6;i<=6;i++) {
    float x = float(i);
    light += textureLod(source,uv+stepUV*x,horizontal ? 2. : 0.).rgb*exp(-.08*x*x)*.16;
  }
  float drift = sin(uv.x*26.+uv.y*11.+time*.46)*sin(uv.y*19.-time*.33);
  result = vec4(light*(horizontal ? 1. : .9+.1*drift),1.);
}`;

const compositeFragment = `#version 300 es
precision highp float;
uniform sampler2D scene, bloom, mist;
uniform float opacity;
in vec2 uv;
out vec4 result;
void main() {
  vec3 base = texture(scene,uv).rgb;
  vec3 halo = texture(bloom,uv).rgb*.16 + texture(mist,uv).rgb*.24;
  result = vec4((base+(1.-base)*halo)*opacity,1.);
}`;

// Columns of Rz * Ry * Rx, shared by the physical model and its projected lights.
function orientation(pitch, yaw, roll) {
  const [a,b,c] = [pitch,yaw,roll].map(Math.cos);
  const [x,y,z] = [pitch,yaw,roll].map(Math.sin);
  return [b*c,b*z,-y, x*y*c-a*z,x*y*z+a*c,x*b, a*y*c+x*z,a*y*z-x*c,a*b];
}

const linger = 1;
const closeUp = 1.6+linger;
const reveal = 4.1;
const held = closeUp*4 + reveal;
const duration = held+5.8;
const smooth = t => {
  const x = Math.min(1,Math.max(0,t));
  return x*x*(3-2*x);
};

function shot(time,aspect) {
  const index = Math.min(4,Math.floor(time/closeUp));
  const t = time-index*closeUp;
  const side = index%2 === 0 ? 1 : -1;
  const discSize = Math.min(.328,aspect*.44);
  const k = Math.min(1,t / (index===4 ? reveal : closeUp));
  const travel = .55*k+.45*smooth(k);
  // Integrate a smooth ramp into the slow final rotation.
  const u = Math.max(0,time-held+1);
  const drift = (u<1 ? u*u*u*(1-.5*u) : u-.5)*.012;
  let distance, focal, rotation, start, end, fill=0, x, y;

  // Aim at a physical point on the rim. As the camera dollies in, the
  // foreground grows faster than the far edge, without losing the subject.
  function frameRim(angle,screenX,screenY) {
    const a = Math.cos(angle), b = Math.sin(angle);
    const component = i => a*rotation[i]+b*rotation[i+3]+.08*rotation[i+6];
    const scale = focal/(distance-component(2));
    x = screenX-scale*component(0);
    y = screenY-scale*component(1);
  }

  if (index<2) {
    // Opposing macro pushes. Reverse the tilt to see the top and lower bevels.
    distance = 3.72-1.04*travel;
    focal = 4.1;
    rotation = index===0 ? orientation(-.54+.23*travel, .14-.19*travel, -.055)
      : orientation(-.55-.19*travel, -.22+.12*travel, .055);
    start = side>0 ? 2.91 : -.23;
    end = start-1.68;
    frameRim(start-.83,side*(-.18+.22*travel),side*(.015+.055*travel)-.06);
  } else if (index<4) {
    // The disc lies flat. A 23–30 degree elevation with a long lens
    // compresses depth as the camera trucks past the left and right lips.
    distance = 10.2-.55*travel;
    focal = 12.3;
    rotation = orientation(-1.17+.12*travel,0,side*(.095-.14*travel));
    start = -Math.PI/2-side*1.28;
    end = -Math.PI/2+side*.35;
    frameRim(-Math.PI/2-side*.52,side*(.14-.32*travel),-.026+.045*travel);
  } else {
    // Pull away, roll into the final three-quarter pose, then open the softbox.
    const pull = 1-Math.pow(1-k,3.4);
    const turn = smooth(Math.min(1,k*1.23));
    focal = 2.45;
    distance = 3.05+(focal/discSize-3.05)*pull;
    rotation = orientation(-1.22+.91*turn+.55*drift,-.08-.39*turn-drift,.17-.245*turn-.3*drift);
    x = -.09*(1-pull)-.012;
    y = .075-.071*pull;
    start = -2.95;
    end = 1.8;
    fill = smooth((k-.17)/.79);
  }

  // Leave the last point a full second to decay before cutting.
  const travelTime = index===4 ? 2.35 : closeUp-linger;
  const velocity = (end-start)/travelTime;
  const power = smooth(t/.13)*(1-smooth((t-travelTime-.75)/.25));
  const logoOpacity = smooth((time-held)/.6);
  const stripPosition = -2.4+4.8*smooth((time-held-.64)/3.8);
  const opacity = 1-smooth((time-held-4.54)/1.05);
  return {drift,stripPosition,discSize,logoOpacity,opacity,rotation, lens:[x,y,focal,distance], sweep:[start+t*velocity,velocity,power], fill};
}

function makeProgram(gl,vertex,fragment) {
  const program = gl.createProgram();
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  const uniforms = {};
  for (let i=0; i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS); i++) {
    const {name} = gl.getActiveUniform(program,i);
    uniforms[name] = gl.getUniformLocation(program,name);
  }
  return {program,...uniforms};
}

function renderer(gl,image,logo) {
  const medal = makeMedal(gl);
  const model = makeProgram(gl,medalVertex,medalFragment);
  const plaque = makeProgram(gl,screenVertex,`#version 300 es
precision highp float;
${softbox}
${finish}
${plaqueShader}`);
  const blur = makeProgram(gl,screenVertex,blurFragment);
  const scatter = makeProgram(gl,screenVertex,mistFragment);
  const composite = makeProgram(gl,screenVertex,compositeFragment);
  // Multisample the real edge before extracting highlights. The WebGL
  // context antialias flag alone has no effect on offscreen framebuffers.
  const samples = Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
  const target = gl.createFramebuffer();
  const color = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  const canvas = gl.canvas;

  function texture() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  }
  const plate = texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,logo);
  const inlays = texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);

  function buffer() { return { target:gl.createFramebuffer(), tex:texture() }; }
  const scene = buffer(), horizontal = buffer(), vertical = buffer();
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,2);
  const mistX = buffer(), mistY = buffer();
  function resizeBuffer({target,tex},width,height) {
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  }
  function useTex(tex,location,unit=0) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.uniform1i(location,unit);
  }
  function drawBlur(program,target,source,dx,dy) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    useTex(source,program.source);
    gl.uniform2f(program.stepUV,dx,dy);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }

  return time => {
    const {clientWidth,clientHeight} = canvas.parentElement;
    const aspect = clientWidth/clientHeight;
    const scale = Math.min(Math.max(1,devicePixelRatio),Math.sqrt(4000000/(clientWidth*clientHeight)));
    const w = Math.max(1,Math.round(clientWidth*scale));
    const h = Math.max(1,Math.round(clientHeight*scale));
    const bw = Math.ceil(w/2), bh = Math.ceil(h/2);
    const mw = Math.ceil(w/8), mh = Math.ceil(h/8);
    if (!scene.ready || w!==canvas.width || h!==canvas.height) {
      scene.ready=true;
      canvas.width=w;
      canvas.height=h;
      resizeBuffer(horizontal,bw,bh);
      resizeBuffer(vertical,bw,bh);
      resizeBuffer(mistX,mw,mh);
      resizeBuffer(mistY,mw,mh);
      resizeBuffer(scene,w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.bindRenderbuffer(gl.RENDERBUFFER,color);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.RGBA8,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,color);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    }
    const { drift,rotation,lens,sweep,fill,stripPosition,discSize,logoOpacity,opacity } = shot(time,aspect);
    function bindStrip(program) {
      gl.uniform2f(program.viewport,w,h);
      gl.uniform1f(program.discSize,discSize);
      gl.uniform1f(program.stripPosition,stripPosition);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.viewport(0,0,w,h);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(model.program);
    gl.uniformMatrix3fv(model.orient,false,rotation);
    gl.uniform4fv(model.lens,lens);
    gl.uniform1f(model.aspect,aspect);
    gl.uniform3fv(model.sweep,sweep);
    gl.uniform1f(model.fill,fill);
    gl.uniform1f(model.time,time);
    bindStrip(model);
    useTex(inlays,model.material);
    gl.bindVertexArray(medal.vao);
    gl.drawElements(gl.TRIANGLES,medal.count,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);

    if (logoOpacity>0) {
      // Restrict the plaque's distance-field shader to the bottom strip.
      const halfWidth = Math.ceil(discSize*h*1.04);
      gl.viewport(Math.floor(w/2)-halfWidth,0,halfWidth*2,Math.ceil(h*.17));
      gl.useProgram(plaque.program);
      bindStrip(plaque);
      useTex(plate,plaque.tex);
      gl.uniform1f(plaque.logoOpacity,logoOpacity);
      gl.uniform2f(plaque.rotation,.10-.55*drift,-.06+drift);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.viewport(0,0,w,h);
    }

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,target);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,scene.target);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.viewport(0,0,bw,bh);
    gl.useProgram(blur.program);
    drawBlur(blur,horizontal.target,scene.tex,1/bw,0);
    drawBlur(blur,vertical.target,horizontal.tex,0,1/bh);
    gl.bindTexture(gl.TEXTURE_2D,vertical.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0,0,mw,mh);
    gl.useProgram(scatter.program);
    gl.uniform1f(scatter.time,time);
    drawBlur(scatter,mistX.target,vertical.tex,1/mw,0);
    drawBlur(scatter,mistY.target,mistX.tex,0,1/mh);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,w,h);
    gl.useProgram(composite.program);
    useTex(scene.tex,composite.scene);
    useTex(vertical.tex,composite.bloom,1);
    useTex(mistY.tex,composite.mist,2);
    gl.uniform1f(composite.opacity,opacity);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}


// Pause the clock offscreen, including when a different preview page is shown.
export function playMedal(canvas, image, logo) {
  const gl = canvas.getContext('webgl2',{alpha:false,antialias:false});
  if (!gl) throw new Error('WebGL 2 unavailable');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let draw = renderer(gl,image,logo);
  let visible = false, frame = 0, previous = null, time = 0;
  function tick(now) {
    frame = 0;
    if (previous !== null) time = (time+(now-previous)/1000)%duration;
    previous = now;
    draw(motion.matches ? held+.62 : time);
    if (!motion.matches) schedule();
  }
  function schedule() {
    if (!visible || document.hidden || gl.isContextLost()) {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
    } else if (!frame) frame = requestAnimationFrame(tick);
  }
  function replay() {
    time = 0;
    previous = null;
    schedule();
  }
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const observer = new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(canvas);
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  document.addEventListener('visibilitychange',schedule,options);
  motion.addEventListener('change',replay,options);
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    canvas.style.visibility = 'hidden';
    schedule();
  },options);
  canvas.addEventListener('webglcontextrestored',()=>{
    draw = renderer(gl,image,logo);
    canvas.style.visibility = '';
    replay();
  },options);
  return {
    replay,
    stop() {
      controller.abort();
      observer.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}

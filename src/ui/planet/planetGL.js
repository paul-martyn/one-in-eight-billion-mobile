// The planet's body on the video chip (WebGL): the halo, the sea, the land dots and the shade.
// planetCore.js draws the rest (flashes, faces, borders, the pin) on the 2D canvas above it, and
// all of this too when there is no WebGL. The picture is the same as the 2D one: same gradients,
// same dots; only turning thousands of dots every frame is no longer the processor's work.

var QUAD_VS = 'attribute vec2 q;void main(){gl_Position=vec4(q,0.,1.);}';
// Colours are premultiplied. grad(): the canvas's createRadialGradient between two circles.
var QUAD_FS = [
  'precision highp float;',
  'uniform float dpr,H,R,clipR,hr,fade,shade;uniform vec2 c,L;uniform vec3 ocean,deep,night;',
  'float grad(vec2 p,vec2 a,float r0,vec2 b,float r1){',
  '  vec2 cd=b-a,pd=p-a;float dr=r1-r0,A=dot(cd,cd)-dr*dr,B=dot(pd,cd)+r0*dr,C=dot(pd,pd)-r0*r0;',
  '  return clamp((B-sqrt(max(0.,B*B-A*C)))/A,0.,1.);}',
  'vec4 halo(float t){',
  '  vec4 a=vec4(1.,1.,1.,.95),b=vec4(1.,.992,.965,.8),d=vec4(1.,.976,.918,.45),e=vec4(1.,.965,.882,0.);',
  '  vec4 k=t<.38?mix(a,b,t/.38):t<.64?mix(b,d,(t-.38)/.26):mix(d,e,min(1.,(t-.64)/.36));',
  '  return vec4(k.rgb*k.a,k.a);}',
  'void main(){',
  '  vec2 p=vec2(gl_FragCoord.x,H-gl_FragCoord.y)/dpr;float d=distance(p,c);',
  '  float in_=clamp((min(R,clipR)-d)*dpr+.5,0.,1.);',
  '  if(shade>.5){float t=grad(p,c+L*R*.7,R*.2,c,R*1.05);float a=.14*t*fade*in_;gl_FragColor=vec4(night*t*a,a);return;}',
  '  vec4 h=halo(d/hr)*fade;float t=grad(p,c+L*R*.55,R*.05,c,R*1.02);',
  '  vec4 s=vec4(mix(ocean,deep,t),1.)*fade*in_;gl_FragColor=s+h*(1.-s.a);}'
].join('\n');

// One dot: a = sin/cos of its latitude and longitude, k = its country. Two picked countries (the
// one lit now and the one still going out), and the country we dive into.
var DOT_VS = [
  'precision highp float;',
  'attribute vec4 a;attribute float k;',
  'uniform vec4 v;uniform vec2 c,size;uniform float R,dpr,base,p,fine,fineR,fineA,diveK,diveLim,gold;',
  'uniform vec3 light,diveC,land,pick,selP0,selP1,sel0,sel1;',
  'varying vec4 col;varying float rad;varying vec2 at;',
  'float lit(vec3 s,vec3 from,vec3 u,inout float r){',
  '  if(abs(k-s.x)>.5||s.z<=0.)return 0.;',
  '  float h=clamp((s.y-acos(clamp(dot(u,from),-1.,1.))*.8)/.25,0.,1.);',
  '  r*=1.+.8*sin(3.14159*h);return h*s.z;}',
  'void main(){',
  '  float cd=a.w*v.x+a.z*v.y,z=v.w*a.x+v.z*a.y*cd;',
  '  float x=a.y*(a.z*v.x-a.w*v.y),y=v.z*a.x-v.w*a.y*cd;',
  '  vec3 u=vec3(a.y*a.w,a.y*a.z,a.x);float l=max(0.,dot(vec3(x,y,z),light)),r,al=1.;vec3 rgb=land;',
  '  at=c+R*vec2(x,-y);',
  '  if(fine>.5){r=fineR*(.6+.6*l);al=fineA;rgb=mix(land,pick,gold);}',
  '  else{',
  '    r=base*(.3+1.3*l)*(.72+.28*z);',
  '    if(abs(k-diveK)<.5){rgb=mix(land,pick,gold);if(dot(u,diveC)>=diveLim){float t=clamp((p-.2)/.5,0.,1.);al=1.-t*t*(3.-2.*t);}}',
  '    else{if(diveK>=0.)al=1.-.84*p;float g=max(lit(sel1,selP1,u,r),lit(sel0,selP0,u,r));rgb=mix(land,pick,g);}',
  '  }',
  '  rad=r*dpr;col=vec4(rgb*al,al);gl_PointSize=2.*rad+2.;',
  '  gl_Position=z<=.02||al<=0.?vec4(2.,2.,2.,1.):vec4(at.x/size.x*2.-1.,1.-at.y/size.y*2.,0.,1.);}'
].join('\n');
var DOT_FS = [
  'precision highp float;',
  'uniform vec2 mid;uniform float edge,H;varying vec4 col;varying float rad;',
  'void main(){',
  '  float d=length(gl_PointCoord-.5)*(2.*rad+2.),o=distance(vec2(gl_FragCoord.x,H-gl_FragCoord.y),mid);',
  '  gl_FragColor=col*clamp(rad-d+.5,0.,1.)*clamp(edge-o+.5,0.,1.);}'
].join('\n');

function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }

function program(gl, vs, fs) {
  var p = gl.createProgram(), ok = true;
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
    var sh = gl.createShader(s[0]);
    gl.shaderSource(sh, s[1]);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) ok = false;
    gl.attachShader(p, sh);
  });
  gl.linkProgram(p);
  if (!ok || !gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p: p, u: u };
}

/** The planet's body on this canvas, or null when the browser gives no WebGL. */
export function makePlanetGL(canvas, colors) {
  var gl = null;
  try { gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true }); } catch (e) { /* no WebGL */ }
  if (!gl) return null;
  var quad, dots, square, sets;
  var setup = function () {
    sets = new Map();
    quad = program(gl, QUAD_VS, QUAD_FS);
    dots = program(gl, DOT_VS, DOT_FS);
    if (!quad || !dots) return false;
    square = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, square);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  };
  if (!setup()) return null;
  // The phone may take the chip's memory away (another app, a long sleep): 2D draws until it is back.
  var self = { ok: true };
  var onLost = function (e) { e.preventDefault(); self.ok = false; };
  var onBack = function () { self.ok = setup(); };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onBack);

  // A set of points goes to the chip once; the close-ups of countries left behind are dropped.
  var bufferOf = function (S, keep) {
    var b = sets.get(S);
    if (b) return b;
    sets.forEach(function (o, K) { if (!o.keep) { gl.deleteBuffer(o.b); sets.delete(K); } });
    var d = new Float32Array(S.n * 5);
    for (var i = 0; i < S.n; i++) { d[i * 5] = S.sl[i]; d[i * 5 + 1] = S.cl[i]; d[i * 5 + 2] = S.so[i]; d[i * 5 + 3] = S.co[i]; d[i * 5 + 4] = S.c[i]; }
    b = { b: gl.createBuffer(), keep: keep };
    gl.bindBuffer(gl.ARRAY_BUFFER, b.b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    sets.set(S, b);
    return b;
  };
  var C = { land: rgb(colors.land), pick: rgb(colors.pick), ocean: rgb(colors.ocean), deep: rgb(colors.shade), night: rgb(colors.nightInk) };
  var NONE = [-1, 0, 0];

  /** One frame; f is what planetCore's draw() worked out. */
  self.draw = function (f) {
    if (canvas.width !== f.pw || canvas.height !== f.ph) { canvas.width = f.pw; canvas.height = f.ph; }
    gl.viewport(0, 0, f.pw, f.ph);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    var u = quad.u, a, fill = function (shade) {
      gl.useProgram(quad.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, square);
      a = gl.getAttribLocation(quad.p, 'q');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(u.dpr, f.dpr); gl.uniform1f(u.H, f.ph); gl.uniform1f(u.R, f.R); gl.uniform1f(u.clipR, f.clipR);
      gl.uniform1f(u.hr, f.hr); gl.uniform1f(u.fade, 1 - f.p); gl.uniform1f(u.shade, shade);
      gl.uniform2f(u.c, f.cx, f.cy); gl.uniform2f(u.L, f.light[0], -f.light[1]);
      gl.uniform3fv(u.ocean, C.ocean); gl.uniform3fv(u.deep, C.deep); gl.uniform3fv(u.night, C.night);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (f.p < 0.999) fill(0);

    var w = dots.u, V = f.view;
    gl.useProgram(dots.p);
    gl.uniform4f(w.v, V.c0, V.s0, V.cp, V.sp);
    gl.uniform2f(w.c, f.cx, f.cy); gl.uniform2f(w.size, f.w, f.h); gl.uniform2f(w.mid, f.cx * f.dpr, f.cy * f.dpr);
    gl.uniform1f(w.edge, f.clipR * f.dpr); gl.uniform1f(w.H, f.ph);
    gl.uniform1f(w.R, f.R); gl.uniform1f(w.dpr, f.dpr); gl.uniform1f(w.base, f.base); gl.uniform1f(w.p, f.p);
    gl.uniform3fv(w.light, f.light); gl.uniform3fv(w.land, C.land); gl.uniform3fv(w.pick, C.pick);
    gl.uniform1f(w.diveK, f.dive ? f.dive.ci : -1); gl.uniform1f(w.gold, f.gold);
    gl.uniform3fv(w.diveC, f.dive ? f.dive.mid : NONE); gl.uniform1f(w.diveLim, f.dive ? f.dive.lim : 2);
    gl.uniform3fv(w.sel0, f.sel[0] ? f.sel[0].s : NONE); gl.uniform3fv(w.selP0, f.sel[0] ? f.sel[0].from : NONE);
    gl.uniform3fv(w.sel1, f.sel[1] ? f.sel[1].s : NONE); gl.uniform3fv(w.selP1, f.sel[1] ? f.sel[1].from : NONE);
    var points = function (S, keep, fine) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufferOf(S, keep).b);
      a = gl.getAttribLocation(dots.p, 'a');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 20, 0);
      var k = gl.getAttribLocation(dots.p, 'k');
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, 1, gl.FLOAT, false, 20, 16);
      gl.uniform1f(w.fine, fine ? 1 : 0);
      gl.drawArrays(gl.POINTS, 0, S.n);
      gl.disableVertexAttribArray(k);
    };
    points(f.set, true, false);
    // Up close the country's dots split into finer ones.
    if (f.dive && f.fineA > 0 && f.dive.fine.n) {
      gl.uniform1f(w.fineR, f.fineR); gl.uniform1f(w.fineA, f.fineA);
      points(f.dive.fine, false, true);
    }
    if (f.p < 0.999) fill(1);
  };
  self.clear = function () { if (self.ok) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };
  self.free = function () {
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onBack);
    self.ok = false;
  };
  return self;
}

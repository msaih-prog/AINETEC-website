/* Organic particle sphere — Three.js (global THREE, r128) + custom GLSL shaders.
 *
 * Thousands of fine white points on a sphere, displaced in real time by 3D
 * simplex noise (soft waves + silky creases). A Fresnel-style term makes the
 * limbs and overlapping folds bright while the centre stays dark and hollow.
 * Additive blending, slow undulation and rotation, subtle pointer reaction.
 *
 * Usage:  initParticleSphere('canvasId', { count, size, opacity });
 * The canvas fills its parent element (which must be position:relative with a size).
 * Transparent background: it takes the colour of its container (black for pure #000).
 */
(function () {
  'use strict';

  var NOISE = [
    'vec3 mod289(vec3 x){return x - floor(x*(1.0/289.0))*289.0;}',
    'vec4 mod289(vec4 x){return x - floor(x*(1.0/289.0))*289.0;}',
    'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
    'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314*r;}',
    'float snoise(vec3 v){',
    '  const vec2 C = vec2(1.0/6.0, 1.0/3.0);',
    '  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);',
    '  vec3 i  = floor(v + dot(v, C.yyy));',
    '  vec3 x0 = v - i + dot(i, C.xxx);',
    '  vec3 g = step(x0.yzx, x0.xyz);',
    '  vec3 l = 1.0 - g;',
    '  vec3 i1 = min(g.xyz, l.zxy);',
    '  vec3 i2 = max(g.xyz, l.zxy);',
    '  vec3 x1 = x0 - i1 + C.xxx;',
    '  vec3 x2 = x0 - i2 + C.yyy;',
    '  vec3 x3 = x0 - D.yyy;',
    '  i = mod289(i);',
    '  vec4 p = permute(permute(permute(',
    '            i.z + vec4(0.0, i1.z, i2.z, 1.0))',
    '          + i.y + vec4(0.0, i1.y, i2.y, 1.0))',
    '          + i.x + vec4(0.0, i1.x, i2.x, 1.0));',
    '  float n_ = 0.142857142857;',
    '  vec3 ns = n_ * D.wyz - D.xzx;',
    '  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);',
    '  vec4 x_ = floor(j * ns.z);',
    '  vec4 y_ = floor(j - 7.0 * x_);',
    '  vec4 x = x_ * ns.x + ns.yyyy;',
    '  vec4 y = y_ * ns.x + ns.yyyy;',
    '  vec4 h = 1.0 - abs(x) - abs(y);',
    '  vec4 b0 = vec4(x.xy, y.xy);',
    '  vec4 b1 = vec4(x.zw, y.zw);',
    '  vec4 s0 = floor(b0)*2.0 + 1.0;',
    '  vec4 s1 = floor(b1)*2.0 + 1.0;',
    '  vec4 sh = -step(h, vec4(0.0));',
    '  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;',
    '  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;',
    '  vec3 p0 = vec3(a0.xy, h.x);',
    '  vec3 p1 = vec3(a0.zw, h.y);',
    '  vec3 p2 = vec3(a1.xy, h.z);',
    '  vec3 p3 = vec3(a1.zw, h.w);',
    '  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));',
    '  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;',
    '  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);',
    '  m = m * m;',
    '  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));',
    '}'
  ].join('\n');

  var VERT = [
    'uniform float uTime;',
    'uniform float uSize;',
    'uniform float uScale;',
    'uniform float uOpacity;',
    'uniform vec3  uMouse;',
    'uniform float uMouseAmt;',
    'attribute float aRand;',
    'varying float vAlpha;',
    NOISE,
    'void main(){',
    '  vec3 dir = normalize(position);',
    '  float t = uTime;',
    // Domain warp: bends the noise field so the folds look like drifting silk.
    '  vec3 w = vec3(',
    '    snoise(dir*0.9 + vec3(0.0,  t*0.10, 0.0)),',
    '    snoise(dir*0.9 + vec3(5.2, -t*0.08, 1.7)),',
    '    snoise(dir*0.9 + vec3(-3.1, 2.4, t*0.07)));',
    '  vec3 p = dir + 0.30*w;',
    '  float n1 = snoise(p*1.25 + vec3(0.0, t*0.14, 0.0));',
    '  float n2 = snoise(p*2.3 - vec3(t*0.16, 0.0, t*0.10));',
    '  float ridge = 1.0 - abs(n2);',
    '  ridge *= ridge;',
    '  float disp = 0.17*n1 + 0.05*ridge - 0.02;',
    // Pointer disturbance, localised around the pointed direction.
    '  float md = 1.0 - smoothstep(0.0, 0.95, distance(dir, uMouse));',
    '  disp += uMouseAmt * md * 0.17 * snoise(dir*4.0 + vec3(t*0.7));',
    // Slight thickness so overlapping sheets read as translucent veils.
    '  float r = 1.0 + disp + (aRand - 0.5)*0.022;',
    '  vec4 mv = modelViewMatrix * vec4(dir*r, 1.0);',
    '  gl_Position = projectionMatrix * mv;',
    // Fresnel / density: bright on the limb and on folds seen edge-on, dark at the centre.
    '  vec3 nrm = normalize(normalMatrix * normalize(dir + 1.0*w));',
    '  float ndv = abs(dot(nrm, normalize(-mv.xyz)));',
    '  float fres = pow(1.0 - ndv, 1.45);',
    '  float hollow = smoothstep(-0.75, 0.35, n1 + 0.45*n2);',
    '  vAlpha = (0.07 + 0.93*fres) * (0.40 + 1.0*ridge) * (0.45 + 0.55*hollow) * uOpacity;',
    '  gl_PointSize = max(1.0, uSize * (0.85 + 0.5*ridge) * (uScale / -mv.z));',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform vec3 uColor;',
    'varying float vAlpha;',
    'void main(){',
    '  float d = length(gl_PointCoord - 0.5);',
    '  if (d > 0.5) discard;',
    '  float a = smoothstep(0.5, 0.05, d) * vAlpha;',
    '  gl_FragColor = vec4(uColor, a);',
    '}'
  ].join('\n');

  function initParticleSphere(canvasId, options) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof THREE === 'undefined') return;
    var host = canvas.parentElement;
    if (!host) return;
    var opts = options || {};
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // The canvas fills the host without influencing its size.
    canvas.style.position = 'absolute';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';

    var renderer = null, scene, camera, points, material;
    var running = false, raf = 0, last = 0, elapsed = reduceMotion ? 7.0 : Math.random() * 20;
    var tx = 0, ty = 0, mx = 0, my = 0;        // pointer target / smoothed (-1..1)
    var inside = 0, insideTarget = 0;          // pointer presence, eased
    var width = 0, height = 0;
    var mouseDir = new THREE.Vector3();
    var invQuat = new THREE.Quaternion();

    function build(w, h) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(dpr);
      renderer.setClearColor(0x000000, 0);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 50);

      var auto = Math.round(Math.max(24000, Math.min(w < 600 ? 45000 : 95000, (w * h) / 1.7)));
      var count = opts.count || auto;
      var pos = new Float32Array(count * 3);
      var rnd = new Float32Array(count);
      for (var i = 0; i < count; i++) {
        // Uniform random direction on the sphere (normalised Gaussian).
        var x = gauss(), y = gauss(), z = gauss();
        var l = Math.sqrt(x * x + y * y + z * z) || 1;
        pos[i * 3] = x / l; pos[i * 3 + 1] = y / l; pos[i * 3 + 2] = z / l;
        rnd[i] = Math.random();
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));

      material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: (opts.size || 1.1) * dpr },
          uScale: { value: 3.6 },
          uOpacity: { value: opts.opacity || 1.0 },
          uMouse: { value: new THREE.Vector3(0, 0, 1) },
          uMouseAmt: { value: 0 },
          uColor: { value: opts.light ? new THREE.Color(opts.color || 0x15171c) : new THREE.Color(0xffffff) }
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: opts.light ? THREE.NormalBlending : THREE.AdditiveBlending
      });

      points = new THREE.Points(geo, material);
      points.frustumCulled = false;
      points.rotation.x = 0.28;
      scene.add(points);
    }

    function gauss() {
      var u = 0, v = 0;
      while (u === 0) u = Math.random();
      while (v === 0) v = Math.random();
      return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    }

    function fit(w, h) {
      width = w; height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      var tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // Keep the whole sphere (radius ~1.25 with waves) visible in both directions.
      var z = 1.24 / (tan * Math.min(1, camera.aspect));
      camera.position.set(0, 0, z);
      camera.updateProjectionMatrix();
      material.uniforms.uScale.value = z;
    }

    function update(dt) {
      elapsed += dt;
      mx += (tx - mx) * Math.min(1, dt * 3.5);
      my += (ty - my) * Math.min(1, dt * 3.5);
      inside += (insideTarget - inside) * Math.min(1, dt * 4);

      points.rotation.y = elapsed * 0.075 + mx * 0.55;
      points.rotation.x = 0.28 + my * 0.32;
      points.updateMatrixWorld();

      // Pointed direction, expressed in the points' own space for the shader.
      var px = mx * 0.9, py = -my * 0.9;
      mouseDir.set(px, py, Math.sqrt(Math.max(0, 1 - px * px - py * py))).normalize();
      invQuat.copy(points.quaternion).invert();
      mouseDir.applyQuaternion(invQuat);

      material.uniforms.uTime.value = elapsed;
      material.uniforms.uMouse.value.copy(mouseDir);
      material.uniforms.uMouseAmt.value = inside;
    }

    function render() { renderer.render(scene, camera); }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      render();
    }

    function start() {
      if (running || reduceMotion || !renderer) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    function onSize() {
      var w = host.clientWidth, h = host.clientHeight;
      if (w < 2 || h < 2) { stop(); return; }
      try {
        if (!renderer) {
          build(w, h);
          fit(w, h);
          update(0);
          render();
          if (visible) start();
        } else if (w !== width || h !== height) {
          fit(w, h);
          render();
        }
      } catch (e) {
        // WebGL unavailable: leave the area empty rather than break the page.
        renderer = null;
        if (resizeObs) resizeObs.disconnect();
      }
    }

    var visible = true;
    var resizeObs = null;
    if ('ResizeObserver' in window) {
      resizeObs = new ResizeObserver(onSize);
      resizeObs.observe(host);
    } else {
      window.addEventListener('resize', onSize);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !document.hidden) start(); else stop();
      }).observe(host);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (visible) start();
    });

    if (!reduceMotion) {
      host.addEventListener('pointermove', function (e) {
        var r = host.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width) * 2 - 1;
        ty = ((e.clientY - r.top) / r.height) * 2 - 1;
        tx = Math.max(-1, Math.min(1, tx));
        ty = Math.max(-1, Math.min(1, ty));
        insideTarget = 1;
      });
      host.addEventListener('pointerleave', function () { tx = 0; ty = 0; insideTarget = 0; });
    }

    onSize();
  }

  window.initParticleSphere = initParticleSphere;
})();

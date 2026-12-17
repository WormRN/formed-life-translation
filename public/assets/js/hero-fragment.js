// Decorative manuscript-fragment renderer for the landing hero.
// Adapted from a WebGL study: a gently curved papyrus sheet that turns over as the visitor scrolls.
(function () {
  var holder = document.querySelector('[data-fragment]');
  if (!holder) return;
  var c = holder.querySelector('canvas');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var SOURCES = ['/assets/img/fragment-front.webp', '/assets/img/fragment-back.webp'];

  function face(src) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        var x = document.createElement('canvas'); x.width = 1200; x.height = 1840;
        var b = x.getContext('2d', { willReadFrequently: true });
        b.drawImage(img, 280, 42, 1200, 1840, 0, 0, 1200, 1840);
        var px = b.getImageData(0, 0, 1200, 1840), d = px.data;
        for (var j = 0; j < d.length; j += 4) { var chroma = d[j] - d[j + 2]; d[j + 3] = Math.max((chroma - 10) * 11, (218 - d[j + 1]) * 7); }
        b.putImageData(px, 0, 0); res(x);
      };
      img.onerror = rej; img.src = src;
    });
  }

  function start(faces) {
    var gl = c.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }), draw;
    if (gl) try {
      var prog = gl.createProgram();
      var shader = function (type, code) { var s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s); };
      shader(gl.VERTEX_SHADER, 'attribute vec2 uv;uniform float t,ratio,scale;varying vec2 v;varying float light;\n' +
        'void main(){v=uv;float x=(uv.x-.5)*1.304,y=1.-2.*uv.y;\n' +
        'float z=.07*x*x+.016*sin(6.*x+2.*y)+.014*sin(5.*y-x);\n' +
        'float co=cos(t),si=sin(t);float X=x*co+z*si,Z=z*co-x*si;\n' +
        'float r=.048*cos(t),Y=y+.045*Z;\n' +
        'gl_Position=vec4((X*cos(r)-Y*sin(r))*scale/ratio,(Y*cos(r)+X*sin(r))*scale,-Z*.2,1.-Z*.23);\n' +
        'light=.55+.45*abs(co)+.13*si*cos(6.*x+2.*y)+.05*y;}');
      shader(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D frontTex,backTex;varying vec2 v;varying float light;\n' +
        'void main(){vec4 p=gl_FrontFacing?texture2D(frontTex,v):texture2D(backTex,vec2(1.-v.x,v.y));if(p.a<.25)discard;gl_FragColor=vec4(p.rgb*light*p.a,p.a);}');
      gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('link'); gl.useProgram(prog);
      var pts = [], n = 72;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]].forEach(function (q) { pts.push((x + q[0]) / n, (y + q[1]) / n); });
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'uv'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      faces.forEach(function (f, i) {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform1i(gl.getUniformLocation(prog, i ? 'backTex' : 'frontTex'), i);
      });
      gl.enable(gl.DEPTH_TEST);
      var U = { t: gl.getUniformLocation(prog, 't'), ratio: gl.getUniformLocation(prog, 'ratio'), scale: gl.getUniformLocation(prog, 'scale') };
      draw = function (t) {
        var ratio = c.width / c.height; gl.viewport(0, 0, c.width, c.height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(U.t, t); gl.uniform1f(U.ratio, ratio); gl.uniform1f(U.scale, Math.min(.82, ratio * 1.12));
        gl.drawArrays(gl.TRIANGLES, 0, pts.length / 2);
      };
    } catch (err) { var fresh = c.cloneNode(); c.replaceWith(fresh); c = fresh; gl = null; }
    if (!gl) {
      var ctx = c.getContext('2d');
      draw = function (t) {
        var h = Math.min(c.height * .82, c.width * 1.12), w = h * .652;
        ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(faces[0], (c.width - w) / 2, (c.height - h) / 2, w, h);
        c.style.transform = 'perspective(1200px) rotateY(' + t + 'rad)';
      };
    }

    var visible = true, queued = false, flip = 0, flipFrom = 0, flipTo = 0, flipStart = 0;
    var turnBtn = holder.querySelector('.turn-btn');
    if (turnBtn) turnBtn.addEventListener('click', function () {
      flipFrom = flip; flipTo = flipTo ? 0 : Math.PI; flipStart = performance.now();
      turnBtn.classList.toggle('flipped', !!flipTo);
      turnBtn.querySelector('span').textContent = flipTo ? 'Turn it back' : 'Turn it over';
      (function step(now) {
        var k = reduce.matches ? 1 : Math.min(1, (now - flipStart) / 1400), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        flip = flipFrom + (flipTo - flipFrom) * e; render();
        if (k < 1) requestAnimationFrame(step);
      })(performance.now());
    });
    var heroEl = holder.closest('.hero') || holder;
    function progress() { var span = Math.max(300, heroEl.offsetHeight * 0.95); return Math.max(0, Math.min(1, scrollY / span)); }
    function render() {
      queued = false; if (!visible) return;
      var p = reduce.matches ? 0 : progress(), q = p * p * (3 - 2 * p);
      // Turns the fragment over (front to back) as the hero scrolls away.
      draw(0.12 + q * Math.PI + flip);
      c.style.transform = 'translateY(' + (q * 8).toFixed(2) + '%)';
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(render); } }
    function resize() { var d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); render(); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) queue(); }).observe(holder);
    addEventListener('resize', resize); addEventListener('scroll', queue, { passive: true });
    resize(); c.classList.add('ready');
  }

  function boot() { Promise.all(SOURCES.map(face)).then(start).catch(function () { holder.style.display = 'none'; }); }
  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();

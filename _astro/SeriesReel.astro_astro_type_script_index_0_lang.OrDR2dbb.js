var e={x:785.7,y:119.6},t=360,n=1500,r=`#version 300 es
precision highp float;
uniform sampler2D logo, eye;
uniform vec2 size, drift, cam; uniform vec4 box, sheet, hand;
uniform float time, fly, near, far, focal, speed, unit, words;
out vec4 color;
const vec3 CYAN = vec3(.157, .58, .831), MAGENTA = vec3(.769, .141, .518), VIOLET = vec3(.44, .16, .62), WHITE = vec3(.953, .953, .961);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

// r — «R» и «C», g — «e», b — подпись
vec3 at(vec2 q) {
  vec2 t = (q * box.zw + box.xy - sheet.xy) / sheet.zw;
  return all(greaterThan(t, vec2(0.))) && all(lessThan(t, vec2(1.))) ? textureLod(logo, t, 0.).rgb : vec3(0.);
}
float ink(vec3 m) { return max(max(m.r, m.g), m.b * words); }
vec4 over(vec4 under, vec3 paint, float a) { return under * (1. - a) + vec4(paint, 1.) * a; }

vec4 lockup(vec2 p, float grain) {
  vec2 q = (p - box.xy) / box.zw;
  if (q.y < -.2 || q.y > 1.9) return vec4(0.);
  q -= drift / box.zw;
  bool text = q.y > 1.05;
  if (text) q -= drift / box.zw * .7; // подпись ближе к зрителю, поэтому сдвигается сильнее
  float fine = floor(q.y * 58.), wide = floor(q.y * 13. + .35 * sin(q.y * 19.));
  // строки под курсором уходят вбок и оставляют короткий след
  vec2 away = (q - hand.xy) * vec2(4.1, 1.); float touch = exp(-dot(away, away) * 5.) * hand.w;
  q.x -= touch * hand.z * (.035 + .05 * hash(vec2(wide, 5.)));
  q.x += sin(q.y * 11. + time * 1.9) * sin(q.y * 4.3 - time * 1.1) * .0016;
  float jag = hash(vec2(fine, floor(time * 9. + hash(vec2(fine, 1.)) * 7.)));
  float tail = touch * .13 * jag * jag;
  vec4 c = vec4(0.);
  if (tail > .0015) {
    float a = 0., where = 0.;
    for (int i = 0; i < 26; i++) {
      float s = (float(i) + grain) / 26., v = ink(at(q + vec2(s * tail, 0.))) * pow(1. - s, 1.2);
      if (v > a) { a = v; where = s; }
    }
    vec3 last = hash(vec2(wide, 9.)) > .5 ? MAGENTA : VIOLET;
    a *= .95 * touch;
    c = over(c, mix(mix(vec3(.75, .92, 1.), CYAN, smoothstep(0., .16, where)), last, smoothstep(.14, .5, where)), a);
  }
  float split = (text ? 0. : .0012 + .006 * speed) + .01 * touch * (text ? .4 : 1.);
  // цветная кайма выглядывает из-под буквы; прозрачность общая, иначе края становятся жирнее
  vec3 m = at(q);
  float body = ink(m), left = ink(at(q - vec2(split, 0.))), right = ink(at(q + vec2(split, 0.))), a = max(body, max(left, right) * .9);
  if (a <= 0.) return c;
  vec3 fringe = (MAGENTA * left + CYAN * right) / max(left + right, .001), main = mix(WHITE, CYAN, m.g / max(m.r + m.g + m.b, .001));
  return over(c, mix(fringe, main, body / a), a);
}

// тот же фон, что в стилях .stage: в полёте холст закрывает им видео
vec3 backdrop(vec2 p) {
  float a = 1. - length((p - vec2(.22, .3)) / vec2(.78, .7)) / 1.41421 / .5, b = 1. - length((p - vec2(.8, .72)) / vec2(.8, .72)) / 1.41421 / .48;
  vec3 c = mix(vec3(6., 6., 8.) / 255., vec3(42., 15., 42.) / 255., max(b, 0.));
  return mix(c, vec3(11., 32., 51.) / 255., max(a, 0.));
}
float radius(vec2 w) {
  float a = fract(atan(w.y, w.x) / 6.2831853) * ${t}., i = floor(a);
  float contour = mix(texelFetch(eye, ivec2(int(i) % ${t}, 0), 0).r, texelFetch(eye, ivec2((int(i) + 1) % ${t}, 0), 0).r, a - i);
  // За входом сечение постепенно становится симметричным относительно оси камеры.
  return mix(contour, 115., smoothstep(.32, .76, fly)) * unit;
}

// луч на глубине d: где он в сечении тоннеля и сколько осталось до стены
vec2 along(vec2 v, float d) { return cam * step(0., near) + v * d; }
float room(vec2 v, float d) { vec2 w = along(v, d); return radius(w) - length(w); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float grain = hash(p);
  if (fly <= 0.) { color = lockup(p, grain); return; }
  vec2 v = (p - size * .5) / focal;
  vec3 c = backdrop(p / size);
  float open = smoothstep(.0, .07, fly), hole = 1.;
  // плоскость логотипа: вокруг глазка буквы, внутри — вход в тоннель
  if (near > 1.) {
    vec2 w = cam + v * near;
    vec4 l = lockup(w + box.xy + vec2(${e.x-78}, ${e.y-4}) * unit, grain);
    c = l.rgb + c * (1. - l.a);
    float px = near / focal, edge = (radius(w) - length(w)) / px;
    hole = clamp(edge * .8 + .5, 0., 1.);
  }
  hole *= open;
  float gone = 0.;
  if (hole > 0.) {
    // идём от арки к арке; там, где луч вышел за стену, уточняем глубину
    float d0 = max(near, 0.) + unit, f0 = room(v, d0), step125 = 125. * unit, d = d0, rim = -1e4;
    if (f0 > 0.) for (int i = 0; i < 14; i++) {
      float d1 = near + (floor((d0 - near) / step125 + .001) + 1.) * step125;
      if (far - d1 < .5 * step125) d1 = far;
      float f1 = room(v, d1);
      if (d1 >= far) rim = f1 * focal / far;
      if (f1 < 0.) {
        for (int k = 0; k < 4; k++) {
          d = d0 + (d1 - d0) * f0 / (f0 - f1);
          float f = room(v, d);
          if (f > 0.) { d0 = d; f0 = f; } else { d1 = d; f1 = f; }
        }
        break;
      }
      d = d0 = d1; f0 = f1;
      if (d1 >= far) break;
    }
    vec2 w = along(v, d);
    float z = (d - near) / unit, px = d / ((length(v) + 1e-5) * focal) / unit; // глубина в тоннеле и её изменение на один пиксель
    gone = clamp(rim * .8 + .5, 0., 1.);
    // стена: у входа синяя, как буква, дальше темно; арки света отражаются в стене
    vec3 t = vec3(.010, .014, .026) + CYAN * .62 * exp(-z / 150.);
    float n = floor(z / 125. + .5), off = abs(z - n * 125.);
    float kind = mod(n, 4.), arc = atan(w.y, w.x) / 6.2831853 * 44., tooth = abs(fract(arc) - .5) * 2., bite = 10. * d / (focal * length(w) + 1.);
    vec3 kerb = mix(WHITE, MAGENTA * 1.2, smoothstep(.5 - bite, .5 + bite, tooth));
    float wide = (kind > 2.5 ? 5. : 1.6) + speed * 26., line = 1. - smoothstep(wide, wide + 1.5 + px * 1.6, off);
    vec3 lamp = kind < .5 ? WHITE : kind < 2.5 ? CYAN * 1.15 : MAGENTA * 1.2;
    float seen = exp(-max(d, 0.) / unit / 900.) * step(.5, n) * step(z, ${n}.);
    t += lamp * (exp(-off / 13.) * .30 + exp(-off / 42.) * .10) * seen;
    t = mix(t, kind > 2.5 ? kerb : lamp, line * seen * mix(1., .72, speed));
    t += vec3(.45, .62, .8) * exp(-max(0., ${n}. - z) / 60.) * .35; // свет с выхода
    float lip = 7. * unit * focal / far; // выход обведён поребриком
    t = mix(t, kerb, smoothstep(-lip - 1., -lip, rim));
    c = mix(c, t, hole);
  }
  float reveal = smoothstep(.34, .70, fly);
  c = mix(c, vec3(.012, .018, .032), gone * hole * (1. - reveal));
  float a = 1. - gone * hole * reveal;
  color = vec4(c * a, a);
}`,i=e=>Math.max(0,Math.min(1,e)),a=(e,t,n)=>{let r=i((e-t)/(n-t));return r*r*(3-2*r)};function o(i,o,s,c,l){let u=i.getContext(`webgl2`,{alpha:!0,antialias:!1});if(!u)return null;let d=u.createProgram();for(let[e,t]of[[u.VERTEX_SHADER,`#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`],[u.FRAGMENT_SHADER,r]]){let n=u.createShader(e);u.shaderSource(n,t),u.compileShader(n),u.attachShader(d,n)}if(u.linkProgram(d),!u.getProgramParameter(d,u.LINK_STATUS))return null;u.useProgram(d),u.bindBuffer(u.ARRAY_BUFFER,u.createBuffer()),u.bufferData(u.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),u.STATIC_DRAW),u.enableVertexAttribArray(0),u.vertexAttribPointer(0,2,u.FLOAT,!1,0,0);let f=new Proxy({},{get:(e,t)=>e[t]??=u.getUniformLocation(d,t)}),p=e=>{let t=u.createTexture();u.bindTexture(u.TEXTURE_2D,t);for(let[t,n]of[[u.TEXTURE_MIN_FILTER,e],[u.TEXTURE_MAG_FILTER,e],[u.TEXTURE_WRAP_S,u.CLAMP_TO_EDGE],[u.TEXTURE_WRAP_T,u.CLAMP_TO_EDGE]])u.texParameteri(u.TEXTURE_2D,t,n);return t},m=[`rec-rc`,`rec-e`].map(e=>new Path2D(document.getElementById(e).getAttribute(`d`))),h=(e,t)=>{let n=document.createElement(`canvas`);return n.width=e,n.height=t,n.getContext(`2d`)},g=p(u.NEAREST),_=h(1,1),v=Float32Array.from({length:t},(n,r)=>{let i=r/t*Math.PI*2,a=t=>_.isPointInPath(m[1],e.x+Math.cos(i)*t,e.y+Math.sin(i)*t,`evenodd`),o=40,s=8;for(;o<300&&!a(o+s);)o+=s;for(;s>.02;s/=2)a(o+s)||(o+=s);return o});u.texImage2D(u.TEXTURE_2D,0,u.R32F,t,1,0,u.RED,u.FLOAT,v),u.pixelStorei(u.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0);let y=p(u.LINEAR),b=p(u.LINEAR),x=1,S=1,C=1,w=1,T=[0,0,1,1],E=[0,0,1,1];function D(e,t,n,r,i,a,o){let s=h(t,n);s.globalCompositeOperation=`lighter`,s.setTransform(r,0,0,r,i-78*r,a-4*r),m.forEach((e,t)=>{s.fillStyle=[`#f00`,`#0f0`][t],s.fill(e,`evenodd`)}),o(s),u.bindTexture(u.TEXTURE_2D,e),u.texImage2D(u.TEXTURE_2D,0,u.RGBA,u.RGBA,u.UNSIGNED_BYTE,s.canvas)}function O(){let n=i.getBoundingClientRect(),r=o.getBoundingClientRect(),a=s.getBoundingClientRect();if(!r.width||!n.width)return;C=Math.min(devicePixelRatio||1,2,Math.sqrt(55e5/(n.width*n.height))),x=i.width=Math.round(n.width*C),S=i.height=Math.round(n.height*C),u.viewport(0,0,x,S);let c=Math.round((r.left-n.left)*C),l=Math.round((r.top-n.top)*C),d=Math.round(r.width*C),f=Math.round(r.height*C),p=Math.round(d*.01);w=d/1428,T=[c,l,d,f],E=[c-p,l-p,d+p*2,Math.round((a.bottom-r.top)*C)+p*2],D(y,E[2],E[3],w,p,p,e=>{let t=getComputedStyle(s),n=s.textContent;e.setTransform(C,0,0,C,0,0),e.font=`${t.fontWeight} ${t.fontSize} ${t.fontFamily}`;let i=e.measureText(n);e.fillStyle=`#00f`,e.fillText(n,a.left-r.left+p/C+(a.width-i.width)/2,a.top-r.top+p/C+(a.height+i.fontBoundingBoxAscent-i.fontBoundingBoxDescent)/2)});let m=Math.min(4096,d*3),h=m/1428;D(b,m,Math.round(348*h),h,0,0,n=>{n.beginPath(),v.forEach((r,i)=>n.lineTo(e.x+Math.cos(i/t*Math.PI*2)*(r+9),e.y+Math.sin(i/t*Math.PI*2)*(r+9))),n.fill()}),!k&&N<1&&z()}let k=0,A=0,j=0,M=0,N=-1,P=0,F={x:.5,y:.5,way:0,power:0},I={x:0,y:0},L={x:0,y:0},R=!1;function z(){let t=Math.max(0,N),r=1-a(t,0,.07);u.uniform2f(f.size,x,S),u.uniform4f(f.box,T[0],T[1],T[2],T[3]),u.uniform1f(f.unit,w),u.uniform1f(f.time,j%600),u.uniform2f(f.drift,L.x*T[2]*.02*r,L.y*T[3]*.07*r),u.uniform4f(f.hand,F.x,F.y,F.way,F.power*r),u.uniform1f(f.fly,t),u.uniform1f(f.speed,P),u.uniform1f(f.words,1-a(t,0,.05));let i=n*2*w*(1-t)**1.7,o=i-n*w,s=1-a(t,0,.24);u.uniform1f(f.focal,n*w),u.uniform1f(f.far,i),u.uniform1f(f.near,o),u.uniform2f(f.cam,(x/2-T[0]-(e.x-78)*w)*s,(S/2-T[1]-(e.y-4)*w)*s);let c=o>0&&n*w/o>1.35,l=c?T:E;u.uniform4f(f.sheet,l[0],l[1],l[2],l[3]),u.uniform1i(f.eye,1),u.activeTexture(u.TEXTURE1),u.bindTexture(u.TEXTURE_2D,g),u.activeTexture(u.TEXTURE0),u.bindTexture(u.TEXTURE_2D,c?b:y),u.drawArrays(u.TRIANGLES,0,3)}function B(e){let t=Math.min(.04,(e-A)/1e3||0);A=e,j+=t,F.power*=Math.exp(-t*5);let n=R?I:{x:Math.sin(j*.7)*.35,y:Math.cos(j*.9)*.3};L.x+=(n.x-L.x)*(1-Math.exp(-t*5)),L.y+=(n.y-L.y)*(1-Math.exp(-t*5));let r=N,i=M-N;N=N<0||Math.abs(i)<4e-4?M:N+i*(1-Math.exp(-t*8)),P+=(Math.min(1,r<0||!t?0:Math.abs(N-r)/t/.9)-P)*(1-Math.exp(-t*10)),r!==N&&c(N),N<1&&z(),k=N>=1&&M>=1?0:requestAnimationFrame(B)}let V=()=>{N!==M&&c(N=M)},H=()=>{!k&&U&&(A=performance.now(),k=requestAnimationFrame(B))},U=!1;return addEventListener(`pointermove`,e=>{if(e.pointerType!==`mouse`||M>.05)return;let t=o.getBoundingClientRect();R=!0,I.x=e.clientX/innerWidth*2-1,I.y=e.clientY/innerHeight*2-1,F.x=(e.clientX-t.left)/t.width,F.y=(e.clientY-t.top)/t.height,F.way+=(Math.sign(e.movementX)-F.way)*.25,F.power=Math.min(1,F.power+Math.hypot(e.movementX,e.movementY)/90)},{passive:!0}),i.addEventListener(`webglcontextlost`,()=>{cancelAnimationFrame(k),k=0,U=!1,l()}),new ResizeObserver(O).observe(i),document.fonts.ready.then(O),{fly(e){M=e,U?(e<1||N<1)&&H():V()},wake(e){U=e,e?H():(cancelAnimationFrame(k),k=0,V())}}}var s=document.querySelector(`.reel`),c=e=>s.querySelector(e),l=c(`.stage`),u=c(`.front`),d=c(`video`),f=s.lastElementChild,p=matchMedia(`(prefers-reduced-motion: reduce)`),m=!!navigator.connection?.saveData,h=!0,g=0,_=!1,v;function y(e){g=e;let t=Math.max(0,Math.min(1,(e-.34)/.52));d.style.transform=v&&t<1?`scale(${.23+.77*t*t*(3-2*t)})`:``,s.classList.toggle(`flying`,e>0),u.style.opacity=e>0?String(Math.max(0,1-e*14)):``,u.inert=e>.05,s.classList.toggle(`landed`,e>.9),b()}function b(){g>0&&h&&!document.hidden&&!p.matches&&!m?(d.src||=matchMedia(`(max-aspect-ratio: 1/1)`).matches?`/rec-site/reel/about-s.mp4`:`/rec-site/reel/about.mp4`,d.muted=!0,d.paused&&d.play().catch(()=>{})):d.pause()}function x(){if(_||p.matches)return;_=!0;let e=document.documentElement,t=f.getBoundingClientRect().top;e.style.overflowAnchor=`none`,e.classList.add(`passed`),scrollTo({top:scrollY+f.getBoundingClientRect().top-t,behavior:`instant`});let n=t-f.getBoundingClientRect().top;n>1&&n<l.offsetHeight*.42&&f.animate({translate:[`0 ${n}px`,`0 0`]},{duration:600,easing:`cubic-bezier(0.22, 1, 0.36, 1)`}),requestAnimationFrame(()=>requestAnimationFrame(()=>{e.style.overflowAnchor=``})),history.replaceState({...history.state,passed:_},``),dispatchEvent(new Event(`scroll`))}var S=e=>{let t=e.length>1&&document.getElementById(decodeURIComponent(e.slice(1)));return!!t&&!t.contains(s)};function C(){if(p.matches)return;let e=_?1:Math.max(0,Math.min(1,(scrollY-s.offsetTop)/Math.max(1,f.offsetTop-l.offsetHeight*.12)));if(e>.9&&!_)return x();v?v.fly(e):y(e)}function w(){let e=!p.matches;e&&v===void 0&&(v=o(c(`canvas`),c(`h1 svg`),c(`.motto`),y,()=>{v=null,w()})),s.classList.toggle(`air`,e),s.classList.toggle(`live`,e&&!!v),v?.wake(e&&h&&!document.hidden),e?C():y(0),b()}(history.state?.passed||S(location.hash))&&x(),document.addEventListener(`click`,e=>{let t=e.target.closest(`a[href]`);!t||t.origin!==location.origin||t.pathname!==location.pathname||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||(S(t.hash)?x():_&&!t.hash&&(e.preventDefault(),_=!1,document.documentElement.classList.remove(`passed`),history.replaceState(null,``,location.pathname),scrollTo({top:0,behavior:`instant`}),dispatchEvent(new Event(`scroll`))))},!0),addEventListener(`scroll`,C,{passive:!0}),new ResizeObserver(C).observe(l),p.addEventListener(`change`,w),document.addEventListener(`visibilitychange`,w),new IntersectionObserver(([e])=>{h=e.isIntersecting,w()}).observe(s),w();
/* 背景着色器：雾、月光、被光束照亮的叶子、开花时的涟漪。不支持 WebGL 时返回 null，由 2D 画面顶上 */
const FRAG = `precision mediump float;
uniform sampler2D uLeaf,uGlow; uniform vec2 uRes; uniform float uT,uPow; uniform vec3 uTint,uRip;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.55;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return v;}
// 十三点模糊，抹掉低清光晕的台阶
vec3 soft(vec2 u,float r){vec2 e=vec2(r)*min(uRes.x,uRes.y)/uRes;vec3 s=texture2D(uGlow,u).rgb*2.;for(int i=0;i<6;i++){float a=float(i)*1.0472;vec2 o=vec2(cos(a),sin(a));s+=texture2D(uGlow,u+o*e).rgb+texture2D(uGlow,u+o.yx*e*.5).rgb*1.5;}return s/17.;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),uv=px/uRes; float m=min(uRes.x,uRes.y);
  vec2 q=(px-uRip.xy*uRes)/m; float d=length(q),front=d-uRip.z*1.15,amp=exp(-uRip.z*1.5)*uPow;
  uv+=q/max(d,.001)*sin(front*26.)*exp(-abs(front)*8.)*amp*.035;
  vec2 p=uv*uRes/m; float t=uT;
  float fog=fbm(p*2.6+vec2(t*.035,-t*.02)+fbm(p*1.7-t*.03));
  vec3 col=mix(uTint*1.15,uTint*.22,smoothstep(0.,1.,uv.y))*(.55+.8*fog);
  vec2 o=p-vec2(.12*uRes.x/m,-.08); float an=atan(o.y,o.x),dl=length(o);
  float ray=n(vec2(an*13.+t*.05,t*.04))*n(vec2(an*31.-t*.07,7.)); vec3 moon=normalize(uTint+.35)*1.1;
  col+=moon*(ray*.42*exp(-dl)+.2*exp(-dl*3.));
  vec3 L=soft(uv,.055); float smoke=fbm(p*5.+vec2(-t*.06,t*.05));
  col+=L*(.25+1.7*smoke*smoke);
  vec4 lf=texture2D(uLeaf,uv+vec2(sin(t*.7+uv.y*9.),cos(t*.6+uv.x*8.))*.0016);
  vec3 near=L+soft(uv+(vec2(.5)-uv)*.09,.03);
  vec3 lc=lf.rgb*(uTint*2.6+.42)+near*(lf.rgb*3.2+.03*lf.a);
  col=col*(1.-lf.a)+lc+vec3(1.,.95,.8)*exp(-abs(front)*16.)*amp*.4;
  vec2 v=uv-.5; col*=1.-dot(v,v)*.75; col+=(h(px+fract(t))-.5)*.018;
  gl_FragColor=vec4(pow(max(col,0.),vec3(.92)),1.);}`;
function makeFx(el, leaves, light) {
  let gl; try { gl = el.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); } catch (e) {} if (!gl) return null;
  const pr = gl.createProgram(), add = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); };
  add(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); add(gl.FRAGMENT_SHADER, FRAG); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const tex = [0, 1].map(i => { gl.activeTexture(gl.TEXTURE0 + i); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); return t; });
  const U = {}; ['uLeaf', 'uGlow', 'uRes', 'uT', 'uTint', 'uRip', 'uPow'].forEach(k => { U[k] = gl.getUniformLocation(pr, k); }); gl.uniform1i(U.uLeaf, 0); gl.uniform1i(U.uGlow, 1);
  let dead = false; el.addEventListener('webglcontextlost', () => { dead = true; });
  const up = (i, c) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); };
  return {
    resize(w, h, s) { el.width = Math.ceil(w * s); el.height = Math.ceil(h * s); gl.viewport(0, 0, el.width, el.height); up(0, leaves); },
    // 返回 false 表示显卡上下文丢失
    draw(t, tint, rip) { if (dead) { el.style.display = 'none'; return false; } up(1, light); gl.uniform2f(U.uRes, el.width, el.height); gl.uniform1f(U.uT, t % 900); gl.uniform3f(U.uTint, tint[0], tint[1], tint[2]); gl.uniform3f(U.uRip, rip.x, rip.y, rip.age); gl.uniform1f(U.uPow, rip.p); gl.drawArrays(gl.TRIANGLES, 0, 3); return true; }
  };
}

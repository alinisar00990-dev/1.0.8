/* Hero globe: a realistic WebGL Earth (ocean shallows, biomes, ice, clouds, night lights, atmosphere).
   Devices without WebGL get a simple flat globe instead. Continents are drawn from built-in outlines, no downloads. */
(() => {
  const hero = document.querySelector('.hero'), stage = hero && hero.querySelector('.stage');
  if (!stage) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LAND = [[-168,65.6,-166,68.3,-162,70,-156.5,71.3,-150,70.5,-141,69.7,-135,69,-128,70,-120,69.5,-115,68,-108,68,-100,68,-96,70,-94,68,-90,68.5,-86,67.5,-85,66,-89,64,-94,62,-94.5,59,-92.5,57,-88,56,-82.5,55,-82,52.5,-80,51.5,-79,54.5,-77,56,-78,58.5,-77.5,62,-73,62.3,-69,61,-65,60,-64.5,60.3,-62,57.5,-60,55.5,-57,52.5,-56,51.5,-59,50.3,-63,50.2,-66.5,50.1,-68.8,48.8,-66,49.1,-64.4,48.6,-65,47.6,-64,46.5,-61,45.5,-64,43.5,-66,43.7,-66,45,-67,44.7,-70,43.5,-70.5,41.8,-74,40.5,-75.5,38.5,-76,37,-75.7,35.2,-78,33.8,-81,31.5,-80.2,27,-80.1,25.5,-81.3,25.2,-82.7,27.5,-83,29.5,-85,29.7,-89,30.2,-89.3,29,-92,29.5,-94.5,29.5,-97.2,27.5,-97.5,25,-97.8,22,-96.2,19.2,-94.5,18.2,-91.5,18.7,-90.5,21,-87,21.5,-87.5,18.5,-88.2,16,-84,15.7,-83.3,14.5,-83.5,11,-82,9,-79.5,9.5,-77.5,8.5,-77.4,8,-78.5,7.4,-80,7.3,-81.5,8.2,-83.5,8.5,-85.7,10,-87.5,13,-91,14,-94,16,-96.5,15.7,-101,17.3,-105.5,20,-105.5,22.5,-109,25.5,-112.5,29.5,-114.7,31.5,-114.8,30,-112.5,27.5,-110,24,-109.5,23,-112.2,24.8,-114.5,27.8,-116.2,30.5,-117.2,32.6,-118.5,34,-120.6,34.6,-121.9,36.5,-123,38,-124.2,40.3,-124.1,43,-124,46.2,-124.7,48.3,-123,48.2,-125,50,-128,51.5,-130,54,-133,56,-136,58.2,-140,59.7,-144,60,-148,60.5,-151.5,59.2,-154,58,-158,56.5,-162,55,-164.5,54.7,-161,58,-162.5,59.8,-165,61.5,-165,63,-161,64.5,-166,65.5],[-77.4,8.7,-76,9.3,-75.5,10.8,-74,11.2,-72,12,-71.5,11,-71.7,12.3,-70,12.3,-68,10.5,-64,10.6,-62,10.7,-61.5,10,-60,8.5,-57.5,6.2,-55,5.8,-52,4.8,-50.5,1.8,-50,0,-48,-1,-44.5,-2.5,-40,-2.8,-37,-4.8,-35,-6,-34.8,-8,-36,-10.5,-38.5,-13,-39.2,-17,-40.3,-20.3,-41.8,-23,-44.5,-23.2,-47,-24.8,-48.5,-26.5,-48.7,-28.5,-50.5,-31,-52.5,-33,-54.5,-34.5,-56,-34.8,-58.3,-34.2,-57,-36.2,-57.5,-38,-62,-39,-62.2,-40.7,-64.8,-42,-65,-45,-67.5,-46.5,-66,-48,-68.5,-50,-69,-52,-68.3,-53.5,-68.5,-54.8,-71,-54.2,-74,-52,-75.5,-48.5,-74,-44,-73.7,-40,-73.5,-37,-71.7,-33,-71.5,-30,-70.8,-26,-70.2,-21,-70.3,-18.4,-76,-14,-77.5,-11,-79.5,-7.5,-81.3,-5.5,-80,-3.2,-80.5,-1,-80,1,-78.8,1.8,-77.4,4,-77.5,6.5],[-5.6,36,-9,37,-9.5,38.7,-8.9,41,-9.3,43,-8,43.7,-2,43.4,-1.3,44.5,-1.2,46,-2.5,47.3,-4.5,48,-4.7,48.6,-1.6,48.7,-1.2,49.6,0.2,49.5,1.6,50.9,3.5,51.4,4.5,52.5,5.5,53.3,8.5,53.7,8.6,54.9,8,56.5,10.5,57.7,10.3,56,9.8,54.8,11,54.2,14,54,18,54.8,19.5,54.4,21,55.2,21.1,57,23.5,57,24.5,58.3,23.5,59.3,28,59.5,30,60,28.5,60.6,25,60.2,22.5,60,21.4,61.5,21.5,63,25,65,25.4,65.5,22,65.8,18,63,17.3,61,17,60.3,18.8,59.7,16.8,57.5,16.5,56.2,14.3,55.6,12.8,55.7,12,57.5,11,59,8.5,58.2,6,58.2,5.5,59.5,5,61,5.5,62.5,8,63.5,10.5,64.5,12.5,66,14.5,67.8,17,69,19.5,70,24,71,28,71,31,70.2,33,69.4,41,67.3,40,66.3,35,66.2,34.8,64.4,37.6,63.8,40,64.5,44,66,44,68.5,46.5,67.8,53,68.5,59,68.5,60,69.8,68,68.5,66.5,69.5,67,71,69,73,72,73,74.5,72.8,80,72.5,80.5,73.7,87,74.5,98,76.2,104,77.7,108,76.5,113,74,118,73.5,124,73.7,128,72,131,71,138,72.3,142,72.7,150,71.5,160,69.7,170,70,180,68.9,180,65,177,62.5,173,61.5,170,60,164,59.8,160,61.8,155,59.3,150,59.5,143,59.3,138,56,135,54.8,140.5,53.5,141,52,140.5,50,138,46.5,135,43.5,132,43,131,42.5,129.7,41,128,39.5,127.5,38.5,129.4,36,129.2,35.1,126.4,34.5,126.5,36,126,37,125.2,38,125,39.5,121.5,39,121.5,40.8,119.5,39.5,118,39,117.7,38.5,119,37.2,122.5,37,121,36.5,119.3,35,121,32,121.9,30.9,122,29.8,120.5,28,119,25.5,116.5,22.8,114.3,22.3,111,21.5,110.2,20.3,108.5,21.8,106.8,20.5,105.8,19,107,16.5,108.8,15,109.3,12,107.5,10.5,105,8.7,104.8,10.3,103,11,102.5,12.2,100.8,13.4,100,13.4,99.9,12.5,99.2,10,100.3,8.3,100.4,7,101.5,6.8,103.4,4.5,103.5,2.5,104.2,1.4,103.5,1.3,102,2.2,101,3.2,100.3,5.5,98.3,8,98.5,10,98.7,12,97.7,16.5,94.5,16,94.3,18.5,92.5,20.5,91.8,22.3,90.5,22.2,89,21.8,87,21.4,86.7,20,84.5,18.3,82.3,16.5,80.2,15.5,80.2,13,79.8,11,78.9,9.2,77.5,8.1,76.4,9.5,75,12.5,74.6,14.5,73.4,17,72.8,19.5,72.8,21,70.5,20.8,69,22.3,70,23,68.5,23.5,67,24.7,66.5,25.4,62,25.2,58,25.6,57.5,27,56.3,27.1,54.5,26.6,51.5,27.9,50,30,48.8,30.2,48,29.5,48.4,28,49.5,27,50.2,26.2,50.8,25,51.5,25.9,51.4,24.5,54,24.2,56,26,56.5,24.6,58.5,23.7,59.8,22.3,58.5,20.4,57.8,19,55,17.2,52.2,15.7,49,14.3,45,12.8,43.4,12.7,42.8,14.5,42.7,16.5,41,19.5,39,22,37,25,35,28,34.9,29.5,32.6,30,34.3,31.3,35,33,35.9,34.6,36,36,34,36.5,31,36.9,29,36.5,27.5,37,26.5,38.5,26.5,39.5,26.2,40.4,24,40.9,23.5,40.3,22.8,40.5,22.6,39.5,24,38.2,23.5,38,23,36.5,21.7,36.8,21.2,38,20.3,39.4,19.4,40.4,19.5,41.8,18.5,42.5,16.5,43.5,15,44.5,13.7,45.5,12.3,45.3,12.4,44.2,14,42.5,16,41.9,18.5,40.2,17,39,16.5,38.4,15.7,38,16.2,39.5,15.6,40.3,14,40.8,12.5,41.5,11,42.5,10.3,43.8,8.8,44.4,7.5,43.8,6,43.1,4.5,43.4,3.2,43.2,3.2,42,0.8,41,-0.3,39.5,0,38.7,-0.8,37.6,-2,36.8,-4.5,36.7],[-180,68.9,-175,67.5,-170,66.2,-172,64.6,-175,64.8,-180,65],[32.3,31.2,30,31.2,29,30.9,25,31.7,23,32.6,20,32.2,19,30.3,15.3,32.3,12,32.8,10.3,33.8,11,35.2,10.5,36.8,9.8,37.3,8.5,36.9,5,36.8,2,36.6,-1.5,35.3,-2.5,35.2,-5.3,35.9,-6.3,35,-8.5,33.2,-9.8,31,-9.7,29,-11.5,27.8,-13.2,27.7,-15,26,-16.5,23.5,-17,21,-16.3,19.3,-16.8,16,-17.5,14.7,-16.7,13.5,-15.5,11.8,-13.8,9.5,-12,7.5,-10,6,-7.5,4.4,-4,5.2,-2,4.7,1,5.8,3,6.4,5,5.5,6,4.3,8.5,4.5,9.5,3.5,9.8,2,9.3,0,9,-1,11,-3.7,12.3,-6,13.2,-8.8,13.5,-12,12.5,-15,11.8,-17.5,11.8,-19,13,-23,14.5,-27,16.5,-29,17.5,-32.5,18.5,-34.2,20,-34.8,22,-34,25.5,-34,27,-33.5,30,-31,31,-29.5,32.5,-26,32.8,-25,35.5,-24.2,35.3,-22,34.8,-19.8,36.5,-18.5,40,-16,40.7,-14.5,40.5,-11,39.3,-8,39,-6,38.8,-5,39.8,-3,41,-1.8,42,-0.8,44,1.5,47.5,5,49,8,51,10.5,51.2,11.8,48,11.2,44,10.5,43,11.6,43.3,12.5,42.5,13.5,41,14.5,39.5,15.5,38.5,18,37.2,21,35.8,23.5,35,25,34,27,32.7,29.6],[113.5,-22,114,-26,115,-30,115,-33.5,118,-35,123,-34,126,-32.5,131,-31.5,134,-32.5,135.5,-34.8,137.8,-33,138.5,-35.5,140,-37.8,144,-38.3,146,-39,147.5,-38,150,-37,151,-34,153,-31,153.5,-28,153,-25,150.7,-22.5,148.5,-20.3,146,-18.5,145.3,-15,143.5,-14,142.5,-10.7,141.5,-13,141.7,-16,139.5,-17.5,137,-16,135.5,-14.7,136.7,-12.2,133,-11.8,131,-12.2,129.5,-15,126,-14,123.5,-17,122,-18,121,-19.5,117,-20.7,114.5,-21.8],[144.7,-40.8,148.3,-40.9,148,-43.2,146.2,-43.6,145.2,-42.2],[-73,78,-68,80.5,-60,82,-45,82.8,-30,83.5,-20,82.2,-18,80,-20,77,-19,74.5,-22,72,-24,70,-27,68.5,-34,66.5,-40,65,-42,62.5,-44,60.2,-48,60.7,-51,63,-53,66,-54,68.5,-55.5,70.5,-60,72,-66,75.5],[-80,73.5,-72,71.5,-68,70,-62,67,-65,64.5,-68,62.5,-72,63,-76,65,-73.5,68,-78,69.5,-85,70,-90,72.5,-85,73.8],[-118,71,-113,72.5,-105,73,-101,71,-105,69,-112,69,-117,70],[-125,71.5,-120,74.3,-116,73.5,-118,71.8],[-90,76.5,-78,76.5,-68,80,-62,82.2,-75,83,-90,82,-92,80,-85,78.5],[-92,74.8,-82,74.5,-80,75.8,-90,76.4],[-59.3,47.6,-56,51.5,-55.5,49.5,-53,47.5,-53.5,46.7,-57,47.5],[-84.9,21.9,-82,23.1,-79,22.5,-77,21.5,-74.2,20.2,-77.5,19.8,-79.5,21.5,-82,22.2],[-74.4,18.5,-72,19.8,-69.5,19.2,-68.4,18.5,-70,18.2,-71.5,17.8,-73.5,18.2],[-78.3,18.4,-76.3,18.2,-77,17.8],[-24,65.5,-22,66.4,-16,66.5,-13.5,65,-18,63.4,-22.5,63.8],[-10,52,-6,52.2,-6,54,-8,55.3,-10,54],[-5.7,50,1.4,51.2,1.7,52.7,0,53.6,-1.5,55.3,-2,56.5,-1.8,57.6,-3.5,58.6,-5,58.6,-6,57,-5.5,55.5,-3,54.8,-3,53.3,-4.5,52.8,-5.2,51.7,-3.5,51.2],[130.9,34,132,35.5,135.5,35.7,136.7,37.3,139,38,140,40,141.5,41.4,142,39.5,141,37,140.5,35.5,139.8,35,138,34.6,136.9,34.5,135.2,33.5,133,34.2,131.5,34],[140,41.5,141.5,43,141.7,45.4,145.4,43.3,143.2,42,141,42],[129.7,33,131.5,33.8,132,32.5,131,31,130.2,31.3,129.8,32.7],[132.5,33.5,134.5,34.2,134.3,33.3,133,32.8],[142,46,143,49,143,53,142,54.2,141.8,51,142,47.5],[121,25.2,122,24.5,121,22,120.1,23.2],[108.7,19.5,111,20,110,18.3],[79.8,9.5,81.8,7.5,81,6,80,6.2,79.7,8],[95.3,5.6,98,4,100.5,2,103.5,-0.5,106,-3,105.8,-5.8,104.5,-5.7,102,-4,100.5,-1.5,98.5,1.5,96.5,3.5],[105.2,-6.8,108.5,-6.8,111,-6.5,114.5,-7.8,114.5,-8.7,110,-8.2,106.5,-7.5],[109,1.8,111,1.7,113.5,3.2,115.5,5,117.5,7,119,5.2,118,2,117.5,0.5,116.5,-2.5,115.5,-3.8,113,-3.2,110.5,-3,109.5,-1,109,0.5],[119.3,-5.5,119.5,-3,118.8,-2.8,119.8,0,120.8,1,124.8,1.7,125,1,123,0.5,121.5,0.8,120.5,-1,121.8,-1.8,122.5,-3.5,123,-4.5,122,-5,121,-3,120.5,-5.5],[131,-0.8,134,-0.9,135.5,-3.3,138,-1.7,141,-2.6,145,-4.5,147.5,-6,147.5,-8,150.5,-10.5,147,-10.2,143.5,-8.5,141,-9.2,139,-8.2,138,-8.4,137.5,-5.5,135,-4.2,133,-4,132.5,-2.8,131,-1.5],[120.5,18.5,122.2,18.5,122,16,124,13,121.5,13.5,120.7,14.5,119.8,16.5],[122,7,123.5,8.5,125.5,9.8,126.5,7,125.5,5.8,124,6.8,122.5,6.5],[172.7,-34.5,174.5,-36.5,176,-37.5,178.5,-37.7,177,-39.5,175.2,-41.5,174.8,-39.8,173.8,-39.2,174.8,-37.3,173.8,-35.7],[172.7,-40.5,174,-41.5,172.6,-43.5,171,-44.5,169,-46.6,166.5,-46,168,-44,170.5,-42.5,171.5,-41.5],[11,79,17,80.2,26,80.4,22,78.5,16,76.7,12,78],[52,71.5,55,73.2,58,75.5,68,77,62,75,57,72.5,55,70.8],[32.3,35,34.5,35.6,33.5,34.6],[23.5,35.3,26,35.2,24.5,35],[12.5,38,15.6,38.2,15.2,37,12.8,37.6],[8.2,41,9.7,41,9.5,39,8.5,39],[8.6,42.5,9.5,43,9.5,41.5],[-180,-78,-165,-77.6,-150,-76.5,-130,-74.5,-110,-73.5,-100,-72,-90,-73.5,-75,-72,-68,-68,-62,-65,-62,-67,-65,-70,-60,-72,-58,-75,-45,-77,-30,-78,-20,-74,-10,-71,10,-70,30,-69.5,45,-67.5,65,-68,70,-70,75,-69,90,-66,110,-66,125,-67,140,-66.5,150,-69,160,-70.5,170,-72,180,-77.5,180,-90,-180,-90]];
  const WATER = [[28,41.3,29,41.2,31.5,41.1,35,42,36.8,41.3,41,41.5,41.7,42.5,40,43.5,37.5,44.7,38,46,35,45.3,34.8,46.1,33,46,31,46.6,30,45.3,28.7,44,28,42.5],[47,45,49,46.5,53,46.5,53.5,44,51.5,42,52.8,40.5,53.9,37.3,51,36.7,49,37.5,49,40,47.5,42.5,47.3,43.5],[58.5,46.5,61,46.5,61.5,44.5,59.5,44,58.2,45],[-92,46.8,-89,48.3,-85,48.7,-84.5,47,-87.5,46.5],[-87.8,42.5,-87,45.7,-85.5,46,-86.3,43.5],[-84.5,45.8,-82,46,-80,44.8,-82,43.2,-83.5,44,-83.5,45.5],[31.7,-0.3,34,-0.2,34.5,-2.5,32.5,-2.7,31.7,-1.5],[103.8,51.7,105.8,52.6,109.5,55.7,109.8,55.2,107,51.5,105,51.3]];
  const realistic = () => {
  const cv = document.createElement('canvas');
  cv.className = 'globe'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return false;

  /* ---- land mask textures (hard coastline + blurred "distance to coast") ---- */
  function mask(W, H, polys, base) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const trace = p => { x.beginPath(); for (let i = 0; i < p.length; i += 2) { const X = (p[i] + 180) / 360 * W, Y = (90 - p[i + 1]) / 180 * H; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.closePath(); };
    x.fillStyle = '#fff'; polys.land.forEach(p => { trace(p); x.fill(); });
    x.fillStyle = '#000'; polys.water.forEach(p => { trace(p); x.fill(); });
    return c;
  }
  const hard = mask(2048, 1024, { land: LAND, water: WATER });
  const soft = document.createElement('canvas'); soft.width = 512; soft.height = 256;
  { // blur by repeated down/up scaling (works in every browser, unlike ctx.filter)
    const s = soft.getContext('2d'), t = document.createElement('canvas'); t.width = 96; t.height = 48;
    const tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high'; tc.drawImage(hard, 0, 0, 96, 48);
    s.imageSmoothingQuality = 'high'; s.drawImage(t, 0, 0, 512, 256);
  }
  const tex = (img, unit) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  tex(hard, 0); tex(soft, 1);

  /* ---- shaders ---- */
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uLon, uTilt, uTime; uniform vec3 uSun;
uniform sampler2D uHard, uSoft;
const float PI = 3.14159265;
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
void main(){
  float px = 2. / min(uRes.x, uRes.y);
  vec2 p = (gl_FragCoord.xy - .5 * uRes) * px;
  const float R = .68;
  float r = length(p);
  vec3 S = normalize(uSun);
  if (r >= R){
    float h = (r - R) / (R * .26);
    if (h >= 1.){ gl_FragColor = vec4(0.); return; }
    float g = pow(1. - h, 3.2);
    vec2 od = p / r;
    float lit = smoothstep(-.55, .7, dot(od, S.xy) + .3 * S.z);
    vec3 c = vec3(.22, .5, 1.) * g * (.1 + .75 * lit);
    gl_FragColor = vec4(c, g * (.08 + .45 * lit)); return;
  }
  vec2 q = p / R;
  vec3 n = vec3(q, sqrt(max(1. - dot(q, q), 0.)));
  vec3 o = rotX(n, -uTilt);
  float lon = atan(o.x, o.z) + uLon, lat = asin(clamp(o.y, -1., 1.));
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI);
  float lonDeg = mod(lon + PI, 2. * PI) / (2. * PI) * 360. - 180., al = abs(lat) * 180. / PI, latDeg = lat * 180. / PI;

  // coastline with fractal wobble
  float j = (noise(vec3(uv * vec2(110., 55.), 1.3)) - .5) * .0075 + (noise(vec3(uv * vec2(330., 165.), 7.)) - .5) * .0022;
  float m = texture2D(uHard, uv + vec2(j, j * .7)).r;
  float soft = texture2D(uSoft, uv).r;
  float land = smoothstep(.42, .58, m);

  vec3 od = o;
  float t1 = fbm(od * 4.), t2 = fbm(od * 15.), t3 = noise(od * 70.);
  float inland = smoothstep(.5, .95, soft);

  // land colours by climate
  float arid = smoothstep(14., 21., al) * (1. - smoothstep(33., 42., al));
  arid *= smoothstep(.5, .68, t1 + .28 * inland) * (.55 + .45 * t2);
  float tropic = 1. - smoothstep(6., 22., al);
  vec3 forest = vec3(.05, .24, .09), grass = vec3(.26, .45, .13), desert = vec3(.76, .62, .38), tundra = vec3(.46, .50, .36), rock = vec3(.42, .36, .29);
  vec3 g = mix(grass, forest, clamp(tropic * 1.1 + .35 * t2 - .1, 0., 1.));
  g = mix(g, desert, clamp(arid * 1.35, 0., 1.));
  g = mix(g, tundra, smoothstep(52., 64., al));
  g = mix(g, rock, smoothstep(.66, .85, t2) * .45);
  g *= .86 + .28 * t3;
  float ice = smoothstep(67., 75., al + (t1 - .5) * 9.);
  float gr = smoothstep(59., 63., latDeg) * smoothstep(-75., -68., lonDeg) * (1. - smoothstep(-24., -12., lonDeg));
  ice = max(ice, gr * .95);
  g = mix(g, vec3(.92, .95, 1.), ice * land);

  // ocean
  float shallow = smoothstep(.015, .5, soft) * (1. - land);
  vec3 deep = vec3(.012, .05, .15), mid = vec3(.02, .15, .33), shal = vec3(.07, .46, .56);
  vec3 sea = mix(deep, mid, smoothstep(.2, .85, t1) * .9);
  sea = mix(sea, shal, shallow * shallow * 1.2);
  sea = mix(sea, vec3(.85, .92, .98), smoothstep(74., 82., al + (t1 - .5) * 8.) * (1. - land));
  vec3 surf = mix(sea, g, land);

  // light
  float ndl = dot(n, S), diff = max(ndl, 0.);
  vec3 col = surf * (vec3(.035, .055, .115) + vec3(1.08, 1.02, .94) * diff);
  vec3 hv = normalize(S + vec3(0., 0., 1.));
  float oceanOnly = 1. - land;
  float spec = pow(max(dot(n, hv), 0.), 110.) * 1.1 + pow(max(dot(n, hv), 0.), 14.) * .12;
  col += vec3(1., .94, .82) * spec * oceanOnly * smoothstep(0., .15, ndl) * (1. - ice);

  // night lights
  float density = smoothstep(.5, .72, fbm(od * 7.)) * (1. - smoothstep(56., 70., al)) * (1. - arid * .85) * land * (1. - ice);
  float lights = smoothstep(.74, .84, noise(od * 170.)) * density + smoothstep(.8, .9, noise(od * 60.)) * density * .6;
  col += vec3(1., .72, .36) * lights * (1. - smoothstep(-.06, .16, ndl)) * 1.3;

  // clouds
  vec3 cd = rotY(od, uTime * .02);
  float cl = smoothstep(.5, .8, fbm(cd * 2.8 + 1.1 * fbm(cd * 5.5)));
  cl *= .92 - .25 * smoothstep(.1, .0, abs(latDeg) / 90.);
  vec3 cc = vec3(.96, .97, 1.) * (.035 + 1.12 * diff);
  col = mix(col, cc, cl * .88);

  // atmosphere on the visible face + terminator warmth
  float fr = pow(1. - n.z, 3.);
  float dayEdge = smoothstep(-.3, .6, ndl);
  col += vec3(.2, .48, 1.) * fr * (.1 + .75 * dayEdge);
  float tw = smoothstep(-.02, .1, ndl) * (1. - smoothstep(.1, .3, ndl));
  col += vec3(1., .42, .15) * tw * (.15 + fr) * .22;

  col = 1. - exp(-col * 1.5);
  col = pow(col, vec3(.88));
  col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.18);
  float edge = smoothstep(R, R - px * 1.4, r);
  vec2 od2 = p / r;
  float lit2 = smoothstep(-.55, .7, dot(od2, S.xy) + .3 * S.z);
  vec3 rim = vec3(.22, .5, 1.) * (.1 + .75 * lit2);
  gl_FragColor = vec4(mix(rim, col, edge), mix(.08 + .45 * lit2, 1., edge));
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try {
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn('Globe disabled:', e.message); return false; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uLon = U('uLon'), uTilt = U('uTilt'), uTime = U('uTime');
  const uSun = U('uSun'); gl.uniform1i(U('uHard'), 0); gl.uniform1i(U('uSoft'), 1);
  stage.prepend(cv); stage.classList.add('gl');

  /* ---- state, size, loop ---- */
  let lon = -new Date().getTimezoneOffset() / 60 * 15 * Math.PI / 180, tilt = .36, vel = 0, drag = false, lastX = 0, tx = 0, ty = 0, px = 0, py = 0, visible = true, t0 = performance.now(), last = t0;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uRes, cv.width, cv.height);
  };
  const draw = now => {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    if (!drag) { vel += (-.05 - vel) * Math.min(dt * 1.5, 1); }
    lon += vel * dt;
    px += (tx - px) * .06; py += (ty - py) * .06;
    const cl = lon + px * .25, ti = tilt + py * .12; gl.uniform1f(uLon, cl); gl.uniform1f(uTilt, ti);
    { // the real sun: where it is overhead right now (date + time), turned into the camera's view
      const d = new Date(), N = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, B = 2 * Math.PI * (N - 81) / 364;
      const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // equation of time, minutes
      const utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
      const sl = (12 - utc - eot / 60) * Math.PI / 12, dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (N + 10) / 365);
      const rho = sl - cl, x = Math.cos(dec) * Math.sin(rho), y = Math.sin(dec), z = Math.cos(dec) * Math.cos(rho);
      gl.uniform3f(uSun, x, Math.cos(ti) * y - Math.sin(ti) * z, Math.sin(ti) * y + Math.cos(ti) * z);
    } gl.uniform1f(uTime, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = now => { draw(now); if (!calm && visible && !document.hidden) requestAnimationFrame(loop); };
  size(); addEventListener('resize', () => { size(); draw(performance.now()); });
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) { last = performance.now(); requestAnimationFrame(loop); } }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(loop); } });
  draw(performance.now()); if (!calm) requestAnimationFrame(loop);

  if (!calm) {
    hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5; });
    stage.addEventListener('pointerdown', e => { if (e.target.closest('.float')) return; drag = true; lastX = e.clientX; vel = 0; stage.setPointerCapture(e.pointerId); stage.classList.add('grab'); });
    stage.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - lastX; lastX = e.clientX; lon -= dx * .006; vel = -dx * .006 * 50; });
    const end = () => { drag = false; stage.classList.remove('grab'); };
    stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  }
  return true;
  };
  const simple = () => {
  const W = 1024, H = 512, mc = document.createElement('canvas'); mc.width = W; mc.height = H;
  const m = mc.getContext('2d', { willReadFrequently: true });
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  const trace = p => { m.beginPath(); for (let i = 0; i < p.length; i += 2) { const X = (p[i] + 180) / 360 * W, Y = (90 - p[i + 1]) / 180 * H; i ? m.lineTo(X, Y) : m.moveTo(X, Y); } m.closePath(); };
  m.fillStyle = '#fff'; LAND.forEach(p => { trace(p); m.fill(); });
  m.fillStyle = '#000'; WATER.forEach(p => { trace(p); m.fill(); });
  const mask = m.getImageData(0, 0, W, H).data;

  const cv = document.createElement('canvas'); cv.className = 'globe'; cv.setAttribute('aria-hidden', 'true');
  const ctx = cv.getContext('2d'); if (!ctx) return;
  stage.prepend(cv); stage.classList.add('gl');
  const tilt = .38, st = Math.sin(tilt), ct = Math.cos(tilt), sun = [-.5, -.45, .74];
  let lon = .4, last = performance.now(), visible = true, size = 0, img;
  const fit = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    size = Math.round(Math.min(w, h) * .62 * d); img = ctx.createImageData(size, size);
  };
  const draw = () => {
    const d = img.data, R = size / 2;
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const x = (px + .5 - R) / R, y = (R - py - .5) / R, r2 = x * x + y * y, o = (py * size + px) * 4;
      if (r2 >= 1) { d[o + 3] = 0; continue; }
      const z = Math.sqrt(1 - r2), yy = ct * y + st * z, zz = -st * y + ct * z;
      let u = (Math.atan2(x, zz) + lon) / (2 * Math.PI) + .5; u -= Math.floor(u);
      const v = .5 - Math.asin(yy) / Math.PI, k = ((Math.min(H - 1, v * H | 0)) * W + (u * W | 0)) * 4;
      const land = mask[k] > 127, ice = false;
      let c = ice ? [240, 247, 255] : land ? [84, 178, 74] : [46, 134, 226];
      const lit = Math.max(0, x * sun[0] + -y * sun[1] * -1 * -1 + z * sun[2]) , sh = .55 + .6 * lit;
      const hl = Math.pow(Math.max(0, lit - .6) / .4, 2) * 70;
      const a = Math.min(1, (1 - Math.sqrt(r2)) * R);
      d[o] = Math.min(255, c[0] * sh + hl); d[o + 1] = Math.min(255, c[1] * sh + hl); d[o + 2] = Math.min(255, c[2] * sh + hl); d[o + 3] = 255 * a;
    }
    ctx.clearRect(0, 0, cv.width, cv.height);
    const X = (cv.width - size) / 2, Y = (cv.height - size) / 2;
    ctx.putImageData(img, X, Y);
  };
  const loop = now => { lon -= Math.min((now - last) / 1000, .05) * .22; last = now; draw(); if (!calm && visible && !document.hidden) requestAnimationFrame(loop); };
  fit(); draw(); addEventListener('resize', () => { fit(); draw(); });
  if (!calm) {
    new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) { last = performance.now(); requestAnimationFrame(loop); } }).observe(hero);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(loop); } });
    requestAnimationFrame(loop);
  }
  };
  let ok = false;
  try { ok = realistic(); } catch (e) { console.warn('WebGL globe failed', e); }
  if (!ok) { stage.querySelectorAll('canvas.globe').forEach(c => c.remove()); simple(); }
})();

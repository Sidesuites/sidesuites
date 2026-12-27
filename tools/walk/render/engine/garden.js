/* The garden outside. ../garden.py renders two pictures for each window, both seen from one point just inside it: what stands
   behind the plants (lawn, stoop, fence, trees, sky), and the plants in the beds on their own. Here the first is thrown from
   that point onto the ground, the stoop, the fence and a curtain beyond it, and the second onto a curtain where the beds are,
   so near and far move apart as one walks. */
import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector3, Vector4, CustomBlending, NoBlending, SrcAlphaFactor, OneMinusSrcAlphaFactor, ZeroFactor, OneFactor, ClampToEdgeWrapping, DoubleSide, Box3, Sphere } from 'three';
import { IN, xyz } from './util.js';

const F = { x0: -420, x1: 330, y0: -260, y1: 396, bottom: -12, top: 62.4 }, BED = 24, BEYOND = 130;   /* inches; x1 counts from the rear end of the unit */
const VIEW = { front: { eye: [20, 34.5, 64], out: -1, k: 1.15 }, rear: { eye: [-20, 68, 64], out: 1, k: 3.2 } };      /* k: how bright it is shown; the rear fence and beds face away from the sun */
const EL = [-0.866, 0.643], EL_FG = [-0.42, 0.60], AZ_FG = 0.985, FULL = 22;                          /* as in garden.py */

const VERT = /* glsl */`
uniform vec3 uEye; varying vec3 vD; varying float vH; uniform float uPull;
void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vD = w.xyz - uEye; vH = w.y; gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + ( w.xyz - cameraPosition ) * uPull, 1.0 ); }`;
const FRAG = /* glsl */`
#include <kfilm>
uniform sampler2D tPic; uniform vec4 uMap; uniform float uGain; uniform vec3 uDay; uniform float uFloor; uniform float uK; uniform vec3 uEye; uniform float uX; uniform vec4 uHole[ 2 ]; varying vec3 vD; varying float vH;
void main() {
  if ( uOut < 0.5 ) {                                       /* reflections see it through the openings only */
    vec3 w = vD + uEye, o = cameraPosition; float k = ( uX - o.x ) / ( w.x - o.x ); vec2 h = ( o + ( w - o ) * k ).zy; bool ok = false;
    for ( int i = 0; i < 2; i ++ ) if ( k > 0.0 && h.x > uHole[ i ].x && h.x < uHole[ i ].y && h.y > uHole[ i ].z && h.y < uHole[ i ].w ) ok = true;
    if ( ! ok ) discard;
  }
  float s = vD.y / length( vD ); vec2 p = vec2( 0.5 + uMap.x * vD.z / length( vD.xz ), ( s - uMap.y ) * uMap.z );
#ifdef PLANTS
  if ( p.x < 0.002 || p.x > 0.998 || p.y < 0.004 || p.y > 0.996 ) discard;
#endif
  vec4 t = texture2D( tPic, p ); vec3 c = t.rgb;
#ifdef PLANTS
  if ( t.a < 0.004 ) discard;
#else
  c = mix( c, vec3( 0.115, 0.235, 0.46 ), smoothstep( 0.90, 0.995, p.y ) );
#endif
  c = mix( c, vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 1.0 - uDay.x / uDay.z );      /* by moonlight the eye sees little colour; by day this is nought */
  c = mix( c, 0.7 - 0.3 * log( max( 1.0 - ( c - 0.7 ) / 0.3, vec3( 0.02 ) ) ), step( 0.7, c ) ) * ${FULL.toFixed(1)} * uDay * uGain * uK;
  if ( uOut < 0.5 ) c = mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 0.5 );      /* steel and glass should not turn green */
#ifdef PLANTS
  gl_FragColor = kDevelop( c, t.a );
#else
  gl_FragColor = kDevelop( c, uOut < -0.5 ? 0.0 : uOut < 0.5 ? 1.0 + clamp( ( vH - uFloor ) / 3.0, 0.0, 1.0 ) : 1.0 );
#endif
}`;

/* flat pieces, each by its four corners */
function sheet(q) { const g = new BufferGeometry(), p = [], i = [], v = new Vector3(); q.forEach((c, k) => { for (const [x, y, z] of c) { xyz(x, y, z, v); p.push(v.x, v.y, v.z); } i.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); g.boundingBox = new Box3().setFromBufferAttribute(g.attributes.position); g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere()); return g; }
const wall = (x0, y0, x1, y1, z0, z1) => [[x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]], top = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
const step = (x0, x1, y0, y1, z, out) => [top(x0, x1, y0, y1, z), wall(x0, y0, x1, y0, F.bottom, z), wall(x0, y1, x1, y1, F.bottom, z), wall(out < 0 ? x0 : x1, y0, out < 0 ? x0 : x1, y1, F.bottom, z)];

/* the openings each side has, from the floor plan: y0, y1, z0, z1 */
const HOLES = { front: [[4.5, 64.5, 34.8, 82.8], [68.85, 103.15, 0.75, 81.4]], rear: [[38.05, 98.05, 34.8, 82.8]] };

export function garden(world, pics) {
  const L = world.man.L, s = world.shared, made = [];
  for (const side of ['front', 'rear']) {
    const v = VIEW[side], o = v.out, base = o < 0 ? 0 : L, X = (x) => base + x, far = o < 0 ? F.x0 : F.x1, near = o < 0 ? -2.7 : 2.7, eye = xyz(X(v.eye[0]), v.eye[1], v.eye[2]);
    /* the far curtain runs on past the window, so that nothing shows beside it however close one stands */
    const back = [top(X(Math.min(far, near)), X(Math.max(far, near)), F.y0, F.y1, F.bottom), ...(o < 0 ? [...step(-55, -7, 56, 116, 0, o), ...step(-67, -55, 56, 116, -7, o)] : [...step(X(7), X(103), 14, 122, -1, o), ...step(X(103), X(115), 14, 122, -7, o)]),
      wall(X(far), F.y0, X(far), F.y1, F.bottom, F.top), wall(X(far), F.y0, X(near), F.y0, F.bottom, F.top), wall(X(far), F.y1, X(near), F.y1, F.bottom, F.top)], b = far + o * BEYOND, e = -o * 160, H = 2400;
    back.push(wall(X(b), F.y0 - BEYOND, X(b), F.y1 + BEYOND, 30, H), wall(X(b), F.y0 - BEYOND, X(e), F.y0 - BEYOND, 30, H), wall(X(b), F.y1 + BEYOND, X(e), F.y1 + BEYOND, 30, H));
    const c = far - o * BED, beds = [wall(X(c), F.y0 + BED, X(c), F.y1 - BED, -70, 330), wall(X(c), F.y0 + BED, X(near), F.y0 + BED, -70, 330), wall(X(c), F.y1 - BED, X(near), F.y1 - BED, -70, 330)];
    for (const [name, geo, el, az, plants] of [[side, back, EL, 1, false], [side + '-plants', beds, EL_FG, AZ_FG, true]]) {
      const t = pics[name]; if (!t) continue; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = Math.min(world.maxAniso, 8);
      /* the plants are drawn a little nearer than they stand, so that the ground at their feet does not cut them off */
      const m = new Mesh(sheet(geo), new ShaderMaterial({ defines: plants ? { PLANTS: 1 } : {}, uniforms: { uExp: s.uExp, uWB: s.uWB, uOut: s.uOut, uSeed: s.uSeed, uDay: s.uDay, uGain: world.gain.ext, uEye: { value: eye }, tPic: { value: t }, uMap: { value: new Vector4(0.5 * o / az, el[0], 1 / (el[1] - el[0]), 0) }, uPull: { value: plants ? 0.9 : 1 }, uK: { value: v.k }, uX: { value: X(o < 0 ? 0.4 : -0.3) * IN }, uHole: { value: [0, 1].map((k) => HOLES[side][k] || HOLES[side][0]).map(([a, b, c, d]) => new Vector4(-b * IN, -a * IN, c * IN, d * IN)) }, uFloor: { value: world.man.FF * IN } }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide, transparent: plants, depthWrite: !plants, blending: plants ? CustomBlending : NoBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }));
      m.matrixAutoUpdate = false; m.renderOrder = plants ? 1 : 2; m.userData = { noSun: true, mat: 'garden' }; world.scene.add(m); made.push(m);
    }
  }
  return made;
}

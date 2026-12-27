/* The one surface shader. Light that has already been worked out (sky, garden, lamps and everything they bounce off) comes
   from the light maps or from the points; the sun's own beam, the reflections and the highlights are drawn live. The
   picture is developed right here (exposure, white balance, film curve), so edges are smoothed as they are seen. */
export const VERT = /* glsl */`
varying vec3 vW; centroid varying vec3 vN; varying vec2 vUv; uniform float uUvK;
#ifdef LM
attribute vec2 aLm; centroid varying vec2 vLm;
#else
attribute vec4 aDay; attribute vec4 aElec; attribute vec4 aDd; attribute vec4 aDe;
centroid varying vec3 vDay; centroid varying vec3 vElec; centroid varying vec3 vDd; centroid varying vec3 vDe;
#ifdef DOOR
attribute vec4 bDay; attribute vec4 bElec; attribute vec4 bDd; attribute vec4 bDe; uniform float uDoorT;
#endif
vec3 kLit( vec4 c ) { return c.rgb * c.rgb * exp2( c.a * 20.0 - 14.0 ); }
#endif
void main() {
  vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vN = normalize( mat3( modelMatrix ) * normal ); vUv = uv * uUvK;
#ifdef LM
  vLm = aLm;
#else
  vDay = kLit( aDay ); vElec = kLit( aElec ); vDd = aDd.xyz; vDe = aDe.xyz;
#ifdef DOOR
  vDay = mix( vDay, kLit( bDay ), uDoorT ); vElec = mix( vElec, kLit( bElec ), uDoorT ); vDd = mix( vDd, bDd.xyz, uDoorT ); vDe = mix( vDe, bDe.xyz, uDoorT );
#endif
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/* exposure, white balance and the film curve; shared by surfaces, sky and garden. uOut: 0 leaves the light as it is (for
   reflections), -1 does the same and marks windows and lamps with no alpha, so that the light meter passes over them,
   1 develops it for the screen, 2 develops it but leaves it linear (for adding up still frames) */
export const FILM = /* glsl */`
uniform float uExp; uniform vec3 uWB; uniform float uOut; uniform float uSeed;
/* what turns the pattern of samples from one pixel to the next. uSeed is 0 while walking; the sixteen frames of a still picture take
   sixteen even steps round the circle, each at another place within its ring, so that together they leave no pattern */
float kNoise( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) + uSeed ); }
float kRing() { return fract( 0.5 + 7.0 * uSeed ); }
vec3 kFilm( vec3 c ) {
  /* AgX: colours lose their strength as they brighten, as on film, so a lamp or a sunlit wall runs to white without a hard edge */
  c = mat3( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 ) * max( c, vec3( 1e-6 ) );
  c = clamp( ( log2( c ) + 12.47393 ) / 16.5, 0.0, 1.0 );
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = pow( max( c, vec3( 0.0 ) ), vec3( LOOK_POWER ) ); l = pow( max( l, 0.0 ), LOOK_POWER );
  float hi = max( c.r, max( c.g, c.b ) ), strong = smoothstep( 0.25, 0.85, ( hi - min( c.r, min( c.g, c.b ) ) ) / max( hi, 1e-5 ) );
  c = l + mix( LOOK_SAT, LOOK_VIVID, strong ) * ( c - l );   /* quiet colours are lifted a little; strong ones already have theirs */
  c = mat3( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 ) * c;
  return clamp( c, 0.0, 1.0 );                              /* as the screen wants it (a 2.2 power) */
}
vec4 kDevelop( vec3 c, float a ) {
  if ( uOut < 0.5 ) return vec4( clamp( c, vec3( 0.0 ), vec3( 24.0 ) ), a );      /* a picture for reflections: one wild point would be smeared into a blot */
  c = kFilm( c * uExp * uWB );
  if ( uOut > 1.5 ) return vec4( pow( c, vec3( 2.2 ) ), a );
  return vec4( c + ( kNoise( gl_FragCoord.xy ) - 0.5 ) / 255.0, a );
}`;

export const FRAG = /* glsl */`
#define PI 3.14159265359
#ifdef NAP
float kHash( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1130 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x * 7.13 ); }
float kVal( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( kHash( i ), kHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( kHash( i + vec2( 0.0, 1.0 ) ), kHash( i + 1.0 ), f.x ), f.y ); }
#endif
/* centroid: where only the rim of a triangle touches a pixel, the light and the normal are read inside the triangle, not beside it */
varying vec3 vW; centroid varying vec3 vN; varying vec2 vUv;
#include <kfilm>
uniform vec3 uDay; uniform vec3 uElec; uniform vec3 uCol; uniform vec3 uRME; uniform vec4 uFx; uniform float uGain;
uniform sampler2D tFld; uniform vec4 uFld; uniform vec4 uLvl;
#ifdef LM
centroid varying vec2 vLm; uniform sampler2D tDay; uniform sampler2D tElec; uniform sampler2D tCeil; uniform sampler2D tDir;
#else
centroid varying vec3 vDay; centroid varying vec3 vElec; centroid varying vec3 vDd; centroid varying vec3 vDe;
#endif
#ifdef MAP
uniform sampler2D tMap; uniform mat3 uMapM;
#endif
#ifdef SURF
uniform sampler2D tSurf; uniform vec4 uSurf; uniform vec2 uSurf2;
#endif
#ifdef ENV
uniform samplerCube tEnv; uniform vec3 uBoxMin; uniform vec3 uBoxMax; uniform vec3 uProbe;
#ifdef NEXTA
uniform samplerCube tEnvA; uniform vec3 uBoxMinA; uniform vec3 uBoxMaxA; uniform vec3 uProbeA; uniform vec4 uFxA;
#endif
#ifdef NEXTB
uniform samplerCube tEnvB; uniform vec3 uBoxMinB; uniform vec3 uBoxMaxB; uniform vec3 uProbeB; uniform vec4 uFxB;
#endif
#endif
#ifdef SUN
uniform highp sampler2DShadow tSun; uniform sampler2D tLeaf; uniform mat4 uSunM; uniform vec3 uSunD; uniform vec3 uSunC; uniform vec2 uSunK;
#endif
#ifdef LAMPS
uniform vec4 uLampP[ LAMPS ]; uniform vec4 uLampC[ LAMPS ];
#endif
#ifdef MIRROR
uniform sampler2D tMirror; uniform vec4 uMir;
#endif
#ifdef GLOW
uniform vec3 uGlow;
#endif

vec2 kDFG( float r, float nv ) { vec4 c0 = vec4( -1.0, -0.0275, -0.572, 0.022 ), c1 = vec4( 1.0, 0.0425, 1.04, -0.04 ), q = r * c0 + c1; float a = min( q.x * q.x, exp2( -9.28 * nv ) ) * q.x + q.y; return vec2( -1.04, 1.04 ) * a + q.zw; }
#ifdef ENV
/* what a room's own picture of itself shows in direction d from p, straightened for its walls, and dimmed where little light comes */
vec3 kRoom( samplerCube t, vec3 lo, vec3 hi, vec3 c, vec4 fx, vec3 p, vec3 d, float lod, float light, float metal ) {
  p = clamp( p, lo, hi ); vec3 m = max( ( hi - p ) / d, ( lo - p ) / d ); float so = clamp( light / fx.y, 0.0, 1.0 );
  return textureLod( t, p + d * max( min( min( m.x, m.y ), m.z ), 0.0 ) - c, lod ).rgb * ( fx.x * mix( 0.10, 1.0, mix( so, min( 1.0, so * 2.0 ), metal ) ) );
}
#endif
float kBend( vec3 n, vec3 b, vec3 d ) { return clamp( ( 1.0 + dot( b, d ) ) / max( 1.0 + dot( n, d ), 0.15 ), 0.0, 2.2 ); }

void main() {
  vec3 V = normalize( cameraPosition - vW ), n0 = normalize( vN );
#ifdef TWO
  if ( dot( n0, V ) < 0.0 ) n0 = -n0;
#endif
  vec3 alb = uCol; float rough = uRME.x, alpha = 1.0;
#ifdef MAP
  vec4 kM = texture2D( tMap, ( uMapM * vec3( vUv, 1.0 ) ).xy ); alb *= kM.rgb; alpha *= kM.a;
#endif
  vec3 n = n0;
#ifdef SURF
  vec4 kS = texture2D( tSurf, vUv * uSurf.xy );
  vec3 dx = dFdx( vW ), dy = dFdy( vW ), cx = cross( n0, dx ), cy = cross( dy, n0 ); vec2 ux = dFdx( vUv ), uy = dFdy( vUv );
  vec3 kT = cy * ux.x + cx * uy.x, kB = cy * ux.y + cx * uy.y; float kI = max( dot( kT, kT ), dot( kB, kB ) );
  vec2 kN = ( kS.rg * 2.0 - 1.0 ) * uSurf.z; if ( kI > 1e-16 ) { kI = inversesqrt( kI ); n = normalize( n0 + ( kT * kN.x + kB * kN.y ) * kI ); }
  alb *= max( vec3( 0.0 ), 1.0 + ( kS.b * 2.0 - 1.0 ) * uSurf.w ); rough = clamp( rough + ( kS.b - 0.5 ) * uSurf2.x, 0.04, 1.0 );
#endif
  alb = min( alb, vec3( 0.92 ) );
#ifdef NAP
  /* the pile of a velvet leans this way and that, in patches a hand has left */
  vec2 kQ = vUv * vec2( 0.30, 0.44 ) + 1.5 * vec2( kVal( vUv * 0.21 + 7.0 ), kVal( vUv * 0.21 + 31.0 ) );
  float kNap = kVal( kQ ) * 0.56 + kVal( kQ * 2.3 + 11.0 ) * 0.29 + kVal( kQ * 5.3 + 3.0 ) * 0.15; kNap = smoothstep( 0.24, 0.76, kNap ) * 2.0 - 1.0;
  alb *= 1.0 + 0.09 * kNap;
#endif
  float nv = clamp( dot( n, V ), 0.02, 1.0 );

  /* the light that has been worked out */
#ifdef LM
  vec3 kC = texture2D( tCeil, vLm ).rgb * 20.0 - 14.0, kD = texture2D( tDay, vLm ).rgb, kE = texture2D( tElec, vLm ).rgb;
  kD *= kD * exp2( kC.r ); kE *= kE * exp2( kC.g ); vec3 dD = texture2D( tDir, vec2( vLm.x, vLm.y * 0.5 ) ).rgb * 2.0 - 1.0, dE = texture2D( tDir, vec2( vLm.x, vLm.y * 0.5 + 0.5 ) ).rgb * 2.0 - 1.0;
#else
  vec3 kD = vDay, kE = vElec, dD = vDd, dE = vDe;
#endif
  kD *= uDay; kE *= uElec;
  vec3 E = kD * kBend( n0, n, dD ) + kE * kBend( n0, n, dE ), spec = vec3( 0.0 );
  E = mix( vec3( dot( E, vec3( 0.2126, 0.7152, 0.0722 ) ) ), E, 0.86 );      /* a camera's eye for colour cast is weaker than the light's */
  { vec3 w = E * uWB; E.g -= max( w.g - 0.5 * ( w.r + w.b ), 0.0 ) * 0.5 / uWB.g; }      /* and the green of the garden is mostly corrected away */
  float lD = dot( kD, vec3( 0.2126, 0.7152, 0.0722 ) ), lE = dot( kE, vec3( 0.2126, 0.7152, 0.0722 ) ), l0 = lD + lE;

  float metal = uRME.y; vec3 f0 = mix( vec3( 0.04 ), alb, metal ), R = reflect( -V, n ); float a = max( rough * rough, 0.002 );
  if ( dot( R, n0 ) < 0.0 ) R = normalize( R - 2.0 * dot( R, n0 ) * n0 );
  vec2 dfg = kDFG( rough, nv ); vec3 ks = ( f0 * dfg.x + dfg.y ) * uRME.z;

  /* the sun through the window, with the edge of its shadow as soft as the sun is wide */
#ifdef SUN
  float ns = dot( n, uSunD );
  if ( ns > 0.0 && dot( n0, uSunD ) > 0.0 && uSunC.g > 0.0 ) {
    vec4 q = uSunM * vec4( vW + n0 * 0.004, 1.0 ); vec3 p = q.xyz * 0.5 + 0.5;
    if ( p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0 && p.z < 1.0 ) {
      float s = 0.0, w = kNoise( gl_FragCoord.xy ) * 6.2831853, u = kRing(), rr = max( uSunK.x * p.z, uSunK.y );
      for ( int i = 0; i < 12; i ++ ) { float t = float( i ) * 2.3999632 + w, r = sqrt( ( float( i ) + u ) / 12.0 ) * rr; s += texture( tSun, vec3( p.xy + vec2( cos( t ), sin( t ) ) * r, p.z ) ); }
      s *= texture2D( tLeaf, p.xy ).r / 12.0; vec3 sc = uSunC * s; E += sc * ns;
      vec3 h = normalize( uSunD + V ); float nh = max( dot( n, h ), 0.0 ), a2 = max( a * a, 1e-4 ), d = nh * nh * ( a2 - 1.0 ) + 1.0, k = a * 0.5;
      spec += sc * ns * a2 / ( PI * d * d ) * ( f0 + ( 1.0 - f0 ) * pow( 1.0 - max( dot( V, h ), 0.0 ), 5.0 ) ) * 0.25 / ( ( nv * ( 1.0 - k ) + k ) * ( ns * ( 1.0 - k ) + k ) );
    }
  }
#endif

  /* what the surface mirrors: the room as seen from its middle, straightened for the walls; dimmed in corners that see little */
#ifdef ENV
  vec3 rv = mix( R, n, a * a ), rd = rv + step( abs( rv ), vec3( 1e-5 ) ) * 1e-5; float lod = 5.0 * ( 1.0 - ( 1.0 - rough ) * ( 1.0 - rough ) );
  vec3 env = kRoom( tEnv, uBoxMin, uBoxMax, uProbe, uFx, vW, rd, lod, l0, metal );
  /* where one room runs on into the next, what they show passes over from one to the other */
#ifdef NEXTA
  { float k = 0.5 - 0.5 * smoothstep( 0.0, 0.9, vW.x - uBoxMin.x ); if ( k > 0.001 ) env = mix( env, kRoom( tEnvA, uBoxMinA, uBoxMaxA, uProbeA, uFxA, vW, rd, lod, l0, metal ), k ); }
#endif
#ifdef NEXTB
  { float k = 0.5 - 0.5 * smoothstep( 0.0, 0.9, uBoxMax.x - vW.x ); if ( k > 0.001 ) env = mix( env, kRoom( tEnvB, uBoxMinB, uBoxMaxB, uProbeB, uFxB, vW, rd, lod, l0, metal ), k ); }
#endif
#ifdef MIRROR
  if ( uMir.w > 0.5 ) {
    vec2 mu = gl_FragCoord.xy * uMir.xy; mu.x = 1.0 - mu.x; float dist = length( cameraPosition - vW ), h0 = textureLod( tMirror, mu, 0.0 ).a, h4 = textureLod( tMirror, mu, 4.0 ).a, hgt = 3.0 * mix( max( h0 - 1.0, 0.0 ), max( h4 - 1.0, 0.0 ), min( h4, 1.0 ) );
    float tr = hgt / max( R.y, 0.06 ), sp = min( a * 1.15 * tr / ( dist + tr ) * uMir.z, 0.12 ) + 0.0008, mw = 0.0; vec3 ms = vec3( 0.0 ); float w0 = kNoise( gl_FragCoord.xy + 17.0 ) * 6.2831853, u0 = kRing(), asp = uMir.x / uMir.y;
    float ml = max( 0.0, log2( sp / ( uMir.y * 2.0 ) * 0.55 ) );
    for ( int i = 0; i < 8; i ++ ) { float t = float( i ) * 2.3999632 + w0, r = sqrt( ( float( i ) + u0 ) / 8.0 ) * sp; vec4 q = textureLod( tMirror, mu + vec2( cos( t ) * asp * ( 0.3 + 0.7 * R.y ), sin( t ) ) * r, ml ); ms += q.rgb; mw += min( q.a, 1.0 ); }
    env = mix( env, ms / max( mw, 0.05 ), smoothstep( 0.3, 1.6, mw ) );      /* beyond the foot of a wall the picture is empty, and does not count */
  }
#endif
  spec += env * ks;
#endif

  /* the lamps' own glints, on what they can reach */
#ifdef LAMPS
  for ( int i = 0; i < LAMPS; i ++ ) {
    vec3 L = uLampP[ i ].xyz - vW; float d2 = dot( L, L ), dl = sqrt( d2 ); vec3 L0 = L / dl; float nl0 = dot( n0, L0 ); if ( nl0 <= 0.0 || uLampC[ i ].w <= 0.0 ) continue;
    float rad = uLampP[ i ].w, want = uLampC[ i ].w * nl0 * max( L0.y, 0.0 ) / d2, vis = smoothstep( 0.18, 0.6, lE / max( want, 1e-6 ) ); if ( vis <= 0.0 ) continue;
    vec3 cr = dot( L, R ) * R - L, l = normalize( L + cr * clamp( rad / max( length( cr ), 1e-5 ), 0.0, 1.0 ) ), h = normalize( l + V ); float nl = max( dot( n, l ), 0.0 ), nh = max( dot( n, h ), 0.0 );
    float a1 = clamp( a + rad / ( 2.0 * dl ), 0.0, 1.0 ), nrm = a / a1; nrm *= nrm; float a2 = max( a * a, 1e-5 ), d = nh * nh * ( a2 - 1.0 ) + 1.0, k = a * 0.5;
    spec += uLampC[ i ].rgb * ( max( L0.y, 0.0 ) / d2 * vis * nl * nrm * a2 / ( PI * d * d ) * 0.25 / ( ( nv * ( 1.0 - k ) + k ) * ( nl * ( 1.0 - k ) + k ) ) ) * ( f0 + ( 1.0 - f0 ) * pow( 1.0 - max( dot( V, h ), 0.0 ), 5.0 ) );
  }
#endif

  vec3 c = alb * ( 1.0 - metal * step( 1e-5, uFx.x ) ) * E / PI;      /* while the room is being taken for reflections, steel shows as grey rather than as black */
#ifdef SHEEN
  /* cloth: the nap catches light toward the edge of a form */
  c += E / PI * mix( alb, vec3( dot( alb, vec3( 0.333 ) ) ), 0.35 ) * ( uSurf2.y * pow( 1.0 - nv, 3.0 ) * 0.55 )
#ifdef NAP
    * ( 1.0 + 0.2 * kNap )
#endif
    ;
#endif
  c += spec;
#ifdef GLOW
  c += uGlow;
#endif
  c *= uGain;
#ifdef GLASS
  float kF = 0.04 + 0.96 * pow( 1.0 - nv, 5.0 ); kF = 2.0 * kF / ( 1.0 + kF );
  gl_FragColor = kDevelop( env * kF * 0.9, 1.0 ); gl_FragColor.a = clamp( kF * 1.1 + 0.03, 0.0, 1.0 );
#else
  if ( uOut > 0.5 ) c *= pow( uLvl.z / max( dot( texture2D( tFld, vec2( vW.x + n0.x * uFld.z, -vW.z - n0.z * uFld.z ) * uFld.xy ).rg, uLvl.xy ), 1e-6 ), uLvl.w * uFx.w );
#ifdef HEIGHT
  gl_FragColor = kDevelop( c, uOut < 0.5 ? 1.0 + min( max( vW.y - uFld.w, 0.0 ) / 3.0, 1.0 ) : alpha );
#ifdef GLOW
  if ( uOut < -0.5 ) gl_FragColor.a = 0.0;
#endif
#else
  gl_FragColor = kDevelop( c, alpha );
#endif
#endif
}`;

/* Light baker for the 3D walkthrough. Reads scene.txt + scene.bin (scene.mjs) and works out the light that reaches every
   texel of the shell's lightmap and every point of the furniture: sky and garden through the windows, the sun's bounces,
   the ceiling lights and the lamps, passed on from surface to surface until it settles. The sun's own direct light is
   left out of what is written (the page draws it live, with crisp shadows); its bounces are in.
     bake <dir> [--gather n] [--points n] [--bounce n] [--passes n]
   writes lm_day.f32, lm_elec.f32 (rgb), lm_dday.f32, lm_delec.f32 (xyz, the way the light comes), lm_mask.u8,
   v_day.f32, v_elec.f32, v_dday.f32, v_delec.f32 per point, and the same for the doors in their other position.
   Embree 4 for the rays; one cached light value per texel or point stands in for deeper bounces. */
#include <embree4/rtcore.h>
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <functional>
#include <map>
#include <sstream>
#include <string>
#include <thread>
#include <vector>
using std::vector; using std::string;

struct V3 { float x = 0, y = 0, z = 0; V3() {} V3(float a) : x(a), y(a), z(a) {} V3(float a, float b, float c) : x(a), y(b), z(c) {}
  V3 operator+(const V3& o) const { return {x + o.x, y + o.y, z + o.z}; } V3 operator-(const V3& o) const { return {x - o.x, y - o.y, z - o.z}; }
  V3 operator*(float k) const { return {x * k, y * k, z * k}; } V3 operator*(const V3& o) const { return {x * o.x, y * o.y, z * o.z}; } V3& operator+=(const V3& o) { x += o.x; y += o.y; z += o.z; return *this; } };
static inline float dot(const V3& a, const V3& b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(const V3& a, const V3& b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(const V3& a) { return std::sqrt(dot(a, a)); }
static inline V3 norm(const V3& a) { float l = len(a); return l > 1e-20f ? a * (1 / l) : V3(0, 1, 0); }
static inline float lum(const V3& c) { return c.x * 0.2126f + c.y * 0.7152f + c.z * 0.0722f; }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }

/* ---------------------------------------------------------------- numbers: Sobol pairs, scrambled per point */
static inline uint32_t hashu(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static inline uint32_t rev(uint32_t x) { x = (x >> 16) | (x << 16); x = ((x & 0xff00ff00u) >> 8) | ((x & 0x00ff00ffu) << 8); x = ((x & 0xf0f0f0f0u) >> 4) | ((x & 0x0f0f0f0fu) << 4); x = ((x & 0xccccccccu) >> 2) | ((x & 0x33333333u) << 2); x = ((x & 0xaaaaaaaau) >> 1) | ((x & 0x55555555u) << 1); return x; }
static inline uint32_t owen(uint32_t x, uint32_t s) { x = rev(x); x += s; x ^= x * 0x6c50b47cu; x ^= x * 0xb82f1e52u; x ^= x * 0xc7afe638u; x ^= x * 0x8d22f6e6u; return rev(x); }
static inline uint32_t sob1(uint32_t i) { uint32_t r = 0; for (uint32_t v = 1u << 31; i; i >>= 1, v ^= v >> 1) if (i & 1) r ^= v; return r; }
struct Seq { uint32_t s0, s1, sh; Seq(uint32_t seed) { s0 = hashu(seed); s1 = hashu(seed ^ 0x9e3779b9u); sh = hashu(seed ^ 0x51633e2du); }
  void get(uint32_t i, float& a, float& b) const { uint32_t j = owen(i, sh); a = owen(rev(j), s0) * 2.3283064e-10f; b = owen(sob1(j), s1) * 2.3283064e-10f; if (a > 0.9999999f) a = 0.9999999f; if (b > 0.9999999f) b = 0.9999999f; } };
struct Rng { uint32_t s; Rng(uint32_t x) : s(hashu(x) | 1) {} float f() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * (1.0f / 16777216.0f); } };

/* ---------------------------------------------------------------- the scene */
struct Mat { int kind = 0; V3 alb; float trans = 0, back = 0, care = 1; string key; };
struct Light { int type; V3 p, n; float r, lm; V3 c; int id = -1; vector<uint32_t> tri; vector<float> cdf; float area = 0; V3 L; };
struct Door { string name; bool hinge; V3 a; float ang; vector<std::pair<uint32_t, uint32_t>> parts; };
struct Zone { string name; float b[6]; };
struct Portal { float x, y0, y1, z0, z1, a; };                 /* a window: a rectangle square to x */
static uint32_t NV, NT; static int AW, AH; static vector<float> P, N, LM; static vector<uint8_t> FL; static vector<uint32_t> I; static vector<uint16_t> TM; static vector<int16_t> TE;
static vector<Mat> mats; static vector<Light> lights; static vector<Door> doors; static vector<Zone> zones; static vector<Portal> portals; static V3 sunD, sunE, skyZ, skyH; static float skyG; static int FNX, FNY; static float FC, FFz;
static RTCDevice dev; static RTCScene scene; static vector<float> VB;   /* the points as the rays see them (a door may be moved) */
static inline V3 v3(const vector<float>& a, uint32_t i) { return {a[i * 3], a[i * 3 + 1], a[i * 3 + 2]}; }

static void buildAccel() {
  if (scene) rtcReleaseScene(scene);
  scene = rtcNewScene(dev); rtcSetSceneBuildQuality(scene, RTC_BUILD_QUALITY_HIGH); rtcSetSceneFlags(scene, RTC_SCENE_FLAG_ROBUST);
  RTCGeometry g = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_TRIANGLE);
  rtcSetSharedGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, VB.data(), 0, 12, NV);
  rtcSetSharedGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, I.data(), 0, 12, NT);
  rtcCommitGeometry(g); rtcAttachGeometryByID(scene, g, 0); rtcReleaseGeometry(g); rtcCommitScene(scene);
}
struct Hit { bool ok = false; uint32_t tri = 0; float u = 0, v = 0, t = 0; bool back = false; };
static inline Hit cast(const V3& o, const V3& d, float tn = 0, float tf = 1e9f) {
  RTCRayHit r; r.ray.org_x = o.x; r.ray.org_y = o.y; r.ray.org_z = o.z; r.ray.dir_x = d.x; r.ray.dir_y = d.y; r.ray.dir_z = d.z; r.ray.tnear = tn; r.ray.tfar = tf; r.ray.mask = -1; r.ray.flags = 0; r.ray.time = 0;
  r.hit.geomID = RTC_INVALID_GEOMETRY_ID; r.hit.instID[0] = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(scene, &r); Hit h; if (r.hit.geomID == RTC_INVALID_GEOMETRY_ID) return h;
  h.ok = true; h.tri = r.hit.primID; h.u = r.hit.u; h.v = r.hit.v; h.t = r.ray.tfar; return h; }
static inline V3 triN(uint32_t t) { V3 a = v3(VB, I[t * 3]), b = v3(VB, I[t * 3 + 1]), c = v3(VB, I[t * 3 + 2]); return cross(b - a, c - a); }

/* the sky: deep blue overhead, pale at the horizon, brighter round the sun; below the horizon, far lawn */
static inline V3 sky(const V3& d) {
  if (d.y < 0) return V3(2.6f, 3.0f, 1.7f);
  float h = 1 - d.y, k = std::pow(h, 3.2f); V3 c = skyZ * (1 - k) + skyH * k; float cs = std::max(0.f, dot(d, sunD));
  return c + V3(1.0f, 0.95f, 0.84f) * (skyG * std::pow(cs, 12.f)); }
/* how much gets through toward `to` (glass lets most of it by); ignores the emitter `skip` */
static float open_(V3 o, const V3& d, float tf, int skip, V3* tint = nullptr) {
  float k = 1; for (int i = 0; i < 12; i++) { Hit h = cast(o, d, 0, tf); if (!h.ok) return k; int m = mats[TM[h.tri]].kind;
    if (m == 1) { k *= 0.9f; } else if ((m == 2 || m == 3)) { if (m == 3 && skip >= 0 && TE[h.tri] == skip) { } else if (m == 3) return 0; } else return 0;
    float a = h.t + 2e-4f; o = o + d * a; tf -= a; if (tf <= 1e-4f) return k; } return k; }

/* ---------------------------------------------------------------- cached light, per texel and per point */
struct Lit { V3 day, elec; };
static vector<Lit> cT, cV;                                 /* what each texel / point receives, sun included: what a bounce hands on */
static vector<int32_t> texTri; static vector<float> texU, texV; static vector<uint8_t> texOK;
static vector<V3> sT, sV;                                  /* the sun's own light on each texel / point */
/* sunlit spots, as lights to aim at: chosen in proportion to the light each sends back */
struct Spot { uint32_t id; bool tri; }; static vector<Spot> spots; static vector<float> spotC; static double spotP = 0; const float SPOT = 0.02f;
static inline V3 lay(uint32_t t) { return mats[TM[t]].alb * (1 / float(M_PI)); }
struct Seen { V3 day, elec, sun; float pa = 0; };           /* day without the sun's first bounce; that bounce; how likely spots() is to pick it (per area) */
static inline Seen hand(const Hit& h) {                     /* the light that leaves the surface at a hit, toward anywhere */
  Seen s; uint32_t a = I[h.tri * 3], b = I[h.tri * 3 + 1], c = I[h.tri * 3 + 2]; float w = 1 - h.u - h.v; V3 k = lay(h.tri), D, E, S;
  if (FL[a] == 1) { int x = clampf(LM[a * 2] * w + LM[b * 2] * h.u + LM[c * 2] * h.v, 0, AW - 1), y = clampf(LM[a * 2 + 1] * w + LM[b * 2 + 1] * h.u + LM[c * 2 + 1] * h.v, 0, AH - 1); uint32_t q = y * AW + x; const Lit& l = cT[q]; D = l.day; E = l.elec; S = sT[q]; if (texTri[q] >= 0 && lum(S * lay(texTri[q])) > SPOT) s.pa = lum(S * lay(texTri[q])) / spotP; }
  else { D = cV[a].day * w + cV[b].day * h.u + cV[c].day * h.v; E = cV[a].elec * w + cV[b].elec * h.u + cV[c].elec * h.v; S = sV[a] * w + sV[b] * h.u + sV[c] * h.v; if (FL[a] == 2) { float m = lum((sV[a] + sV[b] + sV[c]) * k) / 3; if (m > SPOT) s.pa = m / spotP; } }
  s.elec = E * k; if (s.pa > 0) { s.sun = S * k; s.day = (D - S) * k; } else s.day = D * k; return s; }

struct Got { V3 day, elec, dd, de; float back = 0; };
static bool buried(const V3& p, const V3& n, uint32_t seed);
static inline void basis(const V3& n, V3& t, V3& b) { float s = n.z >= 0 ? 1.f : -1.f, a = -1 / (s + n.z), c = n.x * n.y * a; t = V3(1 + s * n.x * n.x * a, s * c, -s * n.x); b = V3(c, s + n.y * n.y * a, -n.y); }

/* sky, garden and every surface in sight, gathered over the half-sphere above a point. Some rays are aimed at the windows,
   and the sunlit spots are looked at one by one as well; each way of finding light is weighed against the others. */
static void gather(const V3& p, const V3& n, const V3& ng, int cnt, uint32_t seed, Got& g, std::function<V3(float, float)>* jit = nullptr) {
  V3 t, b; basis(n, t, b); Seq q(seed), q2(hashu(seed) ^ 77u), q3(hashu(seed ^ 0x3c6ef372u)); int bk = 0, hemi = 0; V3 D, E, dd, de; const float PI = float(M_PI);
  float pw[4] = {0, 0, 0, 0}, sw = 0; size_t np = std::min<size_t>(4, portals.size());
  for (size_t k = 0; k < np; k++) { const Portal& w = portals[k]; V3 c(w.x, (w.y0 + w.y1) / 2, (w.z0 + w.z1) / 2), d = c - p; float r2 = std::max(0.05f, dot(d, d)); float r = std::sqrt(r2); bool front = false; for (int j = 0; j < 4 && !front; j++) front = dot(V3(w.x, j & 1 ? w.y0 : w.y1, j & 2 ? w.z0 : w.z1) - p, n) > 0; if (!front || r > 9) continue; pw[k] = std::min(1.f, std::fabs(d.x) / r * w.a / r2 * 1.5f + 0.02f); sw += pw[k]; }
  float al = sw > 0 ? clampf(0.12f + 0.6f * sw, 0, 0.45f) : 0; for (float& x : pw) x = sw > 0 ? x / sw * al : 0;
  int M = spots.empty() ? 0 : std::max(4, cnt / 4), Nr = cnt - M;
  auto pmix = [&](const V3& d, const V3& o) { float s = (1 - al) * std::max(0.f, dot(d, n)) / PI; for (size_t k = 0; k < np; k++) if (pw[k] > 0 && std::fabs(d.x) > 1e-5f) { const Portal& w = portals[k]; float r = (w.x - o.x) / d.x; if (r <= 0) continue; float y = o.y + d.y * r, z = o.z + d.z * r; if (y < w.y0 || y > w.y1 || z < w.z0 || z > w.z1) continue; s += pw[k] * r * r / (std::fabs(d.x) * w.a); } return s; };
  for (int i = 0; i < Nr; i++) {
    float u, v; q.get(i, u, v); V3 o = p; if (jit) { float ju, jv; q2.get(i, ju, jv); o = (*jit)(ju - 0.5f, jv - 0.5f); }
    V3 d; bool cosy = u >= al; if (cosy) { float uu = (u - al) / (1 - al), r = std::sqrt(uu), f = 6.2831853f * v; d = t * (r * std::cos(f)) + b * (r * std::sin(f)) + n * std::sqrt(std::max(0.f, 1 - uu)); }
    else { size_t k = 0; float x = u; while (k + 1 < np && x >= pw[k]) x -= pw[k++]; const Portal& w = portals[k]; V3 c(w.x, w.y0 + (w.y1 - w.y0) * v, w.z0 + (w.z1 - w.z0) * clampf(x / std::max(1e-9f, pw[k]), 0, 1)); d = norm(c - o); }
    float cs = dot(d, n); if (cs <= 1e-5f || dot(d, ng) <= 0.002f) continue; if (cosy) hemi++;
    float pd = pmix(d, o); if (pd <= 1e-9f) continue; float wt = cs / (pd * Nr), k = 1, far = 0; V3 day, elec, oo = o;
    for (int s = 0; s < 12; s++) {
      Hit h = cast(oo, d); if (!h.ok) { day = sky(d) * k; break; }
      const Mat& m = mats[TM[h.tri]]; if (m.kind == 1) { k *= 0.9f; oo = oo + d * (h.t + 2e-4f); far += h.t + 2e-4f; continue; }
      if (m.kind >= 2) { if (m.kind == 2) break; oo = oo + d * (h.t + 2e-4f); far += h.t + 2e-4f; continue; }          /* fixtures are counted by lamps() */
      V3 tn = triN(h.tri); bool back = dot(tn, d) > 0; if (back && m.trans <= 0) { if (cosy) bk++; break; }
      Seen sn = hand(h); day = sn.day; elec = sn.elec;
      if (sn.pa > 0) { float r = far + h.t, pn = sn.pa * r * r / std::max(1e-4f, std::fabs(dot(norm(tn), d))); day += sn.sun * (Nr * pd / (Nr * pd + M * pn)); }
      day = day * k; elec = elec * k; break; }
    D += day * wt; E += elec * wt; dd += d * (lum(day) * wt); de += d * (lum(elec) * wt); }
  for (int i = 0; i < M; i++) { float u, v; q3.get(i, u, v); float x = u * spotC.back(); size_t k = std::upper_bound(spotC.begin(), spotC.end(), x) - spotC.begin(); if (k >= spots.size()) k = spots.size() - 1; float lo = k ? spotC[k - 1] : 0, r1 = clampf((x - lo) / std::max(1e-12f, spotC[k] - lo), 0, 1); V3 s, sn, L; uint32_t T; float pa;
    if (spots[k].tri) { T = spots[k].id; float su = std::sqrt(r1), a = 1 - su, c = su * v, e = su * (1 - v); uint32_t A = I[T * 3], B = I[T * 3 + 1], C = I[T * 3 + 2]; s = v3(VB, A) * a + v3(VB, B) * e + v3(VB, C) * c; L = (sV[A] * a + sV[B] * e + sV[C] * c) * lay(T); pa = lum((sV[A] + sV[B] + sV[C]) * lay(T)) / 3 / spotP; }
    else { uint32_t q0 = spots[k].id; T = texTri[q0]; uint32_t A = I[T * 3], B = I[T * 3 + 1], C = I[T * 3 + 2]; float uu = texU[q0], vv = texV[q0]; s = v3(VB, A) * (1 - uu - vv) + v3(VB, B) * uu + v3(VB, C) * vv; L = sT[q0] * lay(T); pa = lum(L) / spotP; }
    sn = norm(triN(T)); V3 o = p; if (jit) { float ju, jv; q2.get(Nr + i, ju, jv); o = (*jit)(ju - 0.5f, jv - 0.5f); } V3 d = s - o; float r2 = dot(d, d), r = std::sqrt(r2); if (r < 1e-3f) continue; d = d * (1 / r); float cs = dot(n, d), ce = -dot(sn, d); if (cs <= 1e-5f || dot(d, ng) <= 0.002f || ce <= 1e-4f) continue;
    float pn = pa * r2 / ce, pd = pmix(d, o), w = M * pn / (Nr * pd + M * pn); if (w * cs / (pn * M) * lum(L) < 1e-7f) continue; float vis = open_(o, d, r - 0.004f, -1); if (vis <= 0) continue; V3 c = L * (vis * cs / (pn * M) * w); D += c; dd += d * lum(c); }
  g.day += D; g.elec += E; g.dd += dd; g.de += de; g.back = hemi ? float(bk) / hemi : 1; }

/* the lamps and ceiling lights, straight on */
static void lamps(const V3& p, const V3& n, int cnt, uint32_t seed, Got& g, bool sum = true) {
  for (size_t li = 0; li < lights.size(); li++) { const Light& L = lights[li]; Seq q(seed * 31u + 7919u * uint32_t(li + 1)); V3 e, de; 
    V3 c = L.type == 2 ? V3(VB[I[L.tri[0] * 3] * 3], VB[I[L.tri[0] * 3] * 3 + 1], VB[I[L.tri[0] * 3] * 3 + 2]) : L.p; float dc = len(c - p); if (dc > 14) continue;
    int m = cnt, seen = 0; if (dc < 0.8f) m *= 2; if (L.type == 2) m = std::max(8, m);
    for (int i = 0; i < m; i++) { if (i == 5 && !seen && dc > 0.9f) break; float u, v; q.get(i, u, v); V3 s, sn; float pdf; int skip = -1;
      if (L.type == 0) { V3 t, b; basis(L.n, t, b); float r = L.r * std::sqrt(u), f = 6.2831853f * v; s = L.p + t * (r * std::cos(f)) + b * (r * std::sin(f)) + L.n * 0.004f; sn = L.n; pdf = 1 / L.area; }
      else if (L.type == 1) { float z = 1 - 2 * u, r = std::sqrt(std::max(0.f, 1 - z * z)), f = 6.2831853f * v; sn = V3(r * std::cos(f), z, r * std::sin(f)); if (dot(sn, p - L.p) < 0) sn = sn * -1.f; s = L.p + sn * (L.r * 1.02f); pdf = 2 / L.area; }
      else { float x = u * L.area; size_t k = std::upper_bound(L.cdf.begin(), L.cdf.end(), x) - L.cdf.begin(); if (k >= L.tri.size()) k = L.tri.size() - 1; float lo = k ? L.cdf[k - 1] : 0, uu = clampf((x - lo) / std::max(1e-12f, L.cdf[k] - lo), 0, 1), su = std::sqrt(uu); uint32_t T = L.tri[k]; V3 a = v3(VB, I[T * 3]), b = v3(VB, I[T * 3 + 1]), c2 = v3(VB, I[T * 3 + 2]); s = a * (1 - su) + b * (su * (1 - v)) + c2 * (su * v); sn = norm(v3(N, I[T * 3])); if (dot(sn, triN(T)) < 0) {} sn = norm(triN(T)); if (dot(sn, v3(N, I[T * 3])) < 0) sn = sn * -1.f; pdf = 1 / L.area; skip = L.id; }
      V3 d = s - p; float r2 = dot(d, d), r = std::sqrt(r2); if (r < 1e-4f) continue; d = d * (1 / r); float cs = dot(n, d), cl = -dot(sn, d); if (cs <= 0 || cl <= 0) continue;
      float vis = open_(p, d, r - 0.003f, skip); if (vis <= 0) continue; seen++; float w = cs * cl / std::max(r2, 0.0009f) / pdf * vis; e += L.L * w; de += d * (lum(L.L) * w); }
    g.elec += e * (1.f / m); g.de += de * (1.f / m); } (void)sum; }

/* the sun, straight on: how much of its disc is in sight */
static float sunAt(const V3& p, const V3& n, int cnt, uint32_t seed) {
  float c = dot(n, sunD); if (c <= 0) return 0; Seq q(seed ^ 0xabcdefu); V3 t, b; basis(sunD, t, b); float s = 0;
  for (int i = 0; i < cnt; i++) { float u, v; q.get(i, u, v); float r = 0.00465f * std::sqrt(u), f = 6.2831853f * v; V3 d = norm(sunD + t * (r * std::cos(f)) + b * (r * std::sin(f))); s += open_(p, d, 1e8f, -1); }
  return c * s / cnt; }

/* a point that sees nothing but the insides of other pieces will never be looked at, and needs no light */
static bool buried(const V3& p, const V3& n, uint32_t seed) {
  V3 t, b; basis(n, t, b); Seq q(hashu(seed) ^ 0x51u); int bk = 0; const int M = 24;
  for (int i = 0; i < M; i++) { float u, v; q.get(i, u, v); float r = std::sqrt(u), f = 6.2831853f * v; V3 d = t * (r * std::cos(f)) + b * (r * std::sin(f)) + n * std::sqrt(std::max(0.f, 1 - u)); Hit h = cast(p, d); if (h.ok && mats[TM[h.tri]].trans <= 0 && mats[TM[h.tri]].kind == 0 && dot(triN(h.tri), d) > 0) bk++; else if (i + 1 - bk > 1) return false; }
  return true; }
template <class F> static void par(size_t n, size_t chunk, F f) { unsigned T = std::max(1u, std::thread::hardware_concurrency()); std::atomic<size_t> at{0}; vector<std::thread> th; for (unsigned k = 0; k < T; k++) th.emplace_back([&] { for (;;) { size_t a = at.fetch_add(chunk); if (a >= n) return; size_t e = std::min(n, a + chunk); for (size_t i = a; i < e; i++) f(i); } }); for (auto& t : th) t.join(); }
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
static void save(const string& f, const void* d, size_t n) { std::ofstream o(f, std::ios::binary); o.write((const char*)d, n); }

int main(int argc, char** argv) {
  string dir = argv[1]; int GATHER = 256, POINTS = 1024, BOUNCE = 64, PASSES = 5; for (int i = 2; i + 1 < argc; i += 2) { string a = argv[i]; int v = atoi(argv[i + 1]); if (a == "--gather") GATHER = v; else if (a == "--points") POINTS = v; else if (a == "--bounce") BOUNCE = v; else if (a == "--passes") PASSES = v; }
  { std::ifstream f(dir + "/scene.txt"); string ln; while (std::getline(f, ln)) { std::istringstream s(ln); string k; s >> k;
      if (k == "atlas") s >> AW >> AH; else if (k == "verts") s >> NV; else if (k == "tris") s >> NT; else if (k == "sun") { s >> sunD.x >> sunD.y >> sunD.z >> sunE.x >> sunE.y >> sunE.z; sunD = norm(sunD); }
      else if (k == "sky") s >> skyZ.x >> skyZ.y >> skyZ.z >> skyH.x >> skyH.y >> skyH.z >> skyG; else if (k == "mat") { int id; Mat m; s >> id >> m.kind >> m.alb.x >> m.alb.y >> m.alb.z >> m.trans >> m.back >> m.care >> m.key; if ((int)mats.size() <= id) mats.resize(id + 1); mats[id] = m; }
      else if (k == "ldisc" || k == "lball") { Light l; l.type = k == "ldisc" ? 0 : 1; s >> l.p.x >> l.p.y >> l.p.z >> l.n.x >> l.n.y >> l.n.z >> l.r >> l.lm >> l.c.x >> l.c.y >> l.c.z; lights.push_back(l); } else if (k == "lmesh") { Light l; l.type = 2; s >> l.id >> l.lm >> l.c.x >> l.c.y >> l.c.z; lights.push_back(l); }
      else if (k == "door") { Door d; string t; s >> d.name >> t; d.hinge = t == "hinge"; if (d.hinge) s >> d.a.x >> d.a.z >> d.ang; else s >> d.a.x >> d.a.y >> d.a.z; doors.push_back(d); } else if (k == "doorpart") { string n; uint32_t a, b; s >> n >> a >> b; for (auto& d : doors) if (d.name == n) d.parts.push_back({a, b}); }
      else if (k == "portal") { Portal w; s >> w.x >> w.y0 >> w.y1 >> w.z0 >> w.z1; w.a = (w.y1 - w.y0) * (w.z1 - w.z0); portals.push_back(w); } else if (k == "field") s >> FNX >> FNY >> FC >> FFz; else if (k == "zone") { Zone z; s >> z.name; for (float& b : z.b) s >> b; zones.push_back(z); } } }
  { std::ifstream f(dir + "/scene.bin", std::ios::binary); auto rd = [&](auto& v, size_t n) { v.resize(n); f.read((char*)v.data(), n * sizeof(v[0])); }; rd(P, NV * 3ull); rd(N, NV * 3ull); rd(LM, NV * 2ull); rd(FL, NV); f.ignore((4 - NV % 4) % 4); rd(I, NT * 3ull); rd(TM, NT); rd(TE, NT); if (!f) { fprintf(stderr, "scene.bin is short\n"); return 1; } }
  VB = P; VB.resize(NV * 3ull + 4); dev = rtcNewDevice(nullptr); double t0 = now(); buildAccel();
  /* triangles that face the way their points do */
  { uint32_t bad = 0; for (uint32_t t = 0; t < NT; t++) { V3 n = triN(t), m = v3(N, I[t * 3]) + v3(N, I[t * 3 + 1]) + v3(N, I[t * 3 + 2]); if (dot(n, m) < 0) { std::swap(I[t * 3 + 1], I[t * 3 + 2]); bad++; } } if (bad) { buildAccel(); printf("turned %u triangles to face outward\n", bad); } }
  for (auto& L : lights) { float klm = L.lm / 1000; if (L.type == 0) { L.n = norm(L.n); L.area = M_PI * L.r * L.r; } else if (L.type == 1) L.area = 4 * M_PI * L.r * L.r; else { for (uint32_t t = 0; t < NT; t++) if (TE[t] == L.id) { L.area += 0.5f * len(triN(t)); L.tri.push_back(t); L.cdf.push_back(L.area); } }
    float cl = lum(L.c); L.L = L.c * (klm / cl / (float(M_PI) * L.area)); }
  lights.erase(std::remove_if(lights.begin(), lights.end(), [](const Light& l) { return l.type == 2 && l.tri.empty(); }), lights.end());

  /* ---- which piece of which triangle each texel sits on */
  size_t NX = size_t(AW) * AH; texTri.assign(NX, -1); texU.resize(NX); texV.resize(NX); vector<float> best(NX, 1e9f);
  for (uint32_t t = 0; t < NT; t++) { uint32_t a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; if (FL[a] != 1) continue; float ax = LM[a * 2], ay = LM[a * 2 + 1], bx = LM[b * 2], by = LM[b * 2 + 1], cx = LM[c * 2], cy = LM[c * 2 + 1], den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (std::fabs(den) < 1e-9f) continue;
    int x0 = std::max(0.f, std::floor(std::min({ax, bx, cx}) - 1.5f)), x1 = std::min<float>(AW - 1, std::max({ax, bx, cx}) + 1.5f), y0 = std::max(0.f, std::floor(std::min({ay, by, cy}) - 1.5f)), y1 = std::min<float>(AH - 1, std::max({ay, by, cy}) + 1.5f);
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + 0.5f, py = y + 0.5f, w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1, d = 0;
        if (w0 < 0 || w1 < 0 || w2 < 0) { /* the nearest point of the triangle, for texels its edge only grazes */
          float bd = 1e9f, bu = 0, bv = 0; auto seg = [&](float ux, float uy, float vx, float vy, int e) { float dx = vx - ux, dy = vy - uy, s = clampf(((px - ux) * dx + (py - uy) * dy) / std::max(1e-12f, dx * dx + dy * dy), 0, 1), qx = ux + dx * s, qy = uy + dy * s, dd = std::hypot(px - qx, py - qy); if (dd < bd) { bd = dd; if (e == 0) { bu = s; bv = 0; } else if (e == 1) { bu = 1 - s; bv = s; } else { bu = 0; bv = 1 - s; } } };
          seg(ax, ay, bx, by, 0); seg(bx, by, cx, cy, 1); seg(cx, cy, ax, ay, 2); if (bd > 1.05f) continue; d = bd; w1 = bu; w2 = bv; }
        size_t k = size_t(y) * AW + x; if (d < best[k]) { best[k] = d; texTri[k] = t; texU[k] = w1; texV[k] = w2; } } }
  vector<uint32_t> tx; for (size_t k = 0; k < NX; k++) if (texTri[k] >= 0) tx.push_back(k);
  vector<uint32_t> vx; for (uint32_t i = 0; i < NV; i++) if (FL[i] >= 2) vx.push_back(i);
  vector<int32_t> vmat(NV, 0); for (uint32_t t = 0; t < NT; t++) for (int k = 0; k < 3; k++) vmat[I[t * 3 + k]] = TM[t];
  printf("%zu texels, %zu points, %u triangles, %zu lights; ready in %.1f s\n", tx.size(), vx.size(), NT, lights.size(), now() - t0);

  auto place = [&](uint32_t k, V3& p, V3& n, V3& ng, V3& du, V3& dv) { uint32_t t = texTri[k], a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; float u = texU[k], v = texV[k], w = 1 - u - v; V3 A = v3(VB, a), B = v3(VB, b), C = v3(VB, c); p = A * w + B * u + C * v; n = norm(v3(N, a) * w + v3(N, b) * u + v3(N, c) * v); ng = norm(cross(B - A, C - A));
    float ax = LM[a * 2], ay = LM[a * 2 + 1], x1 = LM[b * 2] - ax, y1 = LM[b * 2 + 1] - ay, x2 = LM[c * 2] - ax, y2 = LM[c * 2 + 1] - ay, det = x1 * y2 - x2 * y1; if (std::fabs(det) < 1e-9f) { du = dv = V3(); return; } du = ((B - A) * y2 - (C - A) * y1) * (1 / det); dv = ((C - A) * x1 - (B - A) * x2) * (1 / det); };
  const float EPS = 0.0012f;
  /* ---- direct light first; it never changes between passes */
  sT.assign(NX, V3()); sV.assign(NV, V3()); vector<Got> eT(NX), eV(NV); double t1 = now();
  par(tx.size(), 256, [&](size_t i) { uint32_t k = tx[i]; V3 p, n, ng, du, dv; place(k, p, n, ng, du, dv); V3 o = p + ng * EPS; float s = 0; for (int j = 0; j < 4; j++) s += sunAt(o + du * ((j & 1) * 0.5f - 0.25f) + dv * ((j >> 1) * 0.5f - 0.25f), n, 4, k * 4 + j); sT[k] = sunE * (s / 4); lamps(o, n, 12, k, eT[k]); });
  par(vx.size(), 64, [&](size_t i) { uint32_t k = vx[i]; V3 n = norm(v3(N, k)), p = v3(VB, k) + n * EPS * 1.5f; sV[k] = sunE * sunAt(p, n, 12, k); if (FL[k] == 2) lamps(p, n, 24, k, eV[k]); const Mat& m = mats[vmat[k]]; if (m.trans > 0) { V3 b = v3(VB, k) - n * (EPS * 1.5f + m.back); sV[k] += sunE * (m.trans * sunAt(b, n * -1.f, 8, k)); Got g; lamps(b, n * -1.f, 24, k, g); eV[k].elec += g.elec * m.trans; } });
  printf("direct light %.1f s\n", now() - t1);
  cT.assign(NX, Lit()); cV.assign(NV, Lit()); for (auto k : tx) { cT[k].day = sT[k]; cT[k].elec = eT[k].elec; } for (auto k : vx) { cV[k].day = sV[k]; cV[k].elec = eV[k].elec; }
  /* the sunlit spots */
  { double acc = 0; for (auto k : tx) { V3 p, n, ng, du, dv; float l = lum(sT[k] * lay(texTri[k])); if (l <= SPOT) continue; place(k, p, n, ng, du, dv); acc += double(l) * len(cross(du, dv)); spots.push_back({k, false}); spotC.push_back(acc); }
    for (uint32_t t = 0; t < NT; t++) { uint32_t a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; if (FL[a] != 2) continue; float l = lum((sV[a] + sV[b] + sV[c]) * lay(t)) / 3; if (l <= SPOT) continue; acc += double(l) * 0.5 * len(triN(t)); spots.push_back({t, true}); spotC.push_back(acc); }
    spotP = acc; if (acc <= 0) spots.clear(); printf("%zu sunlit spots\n", spots.size()); }
  /* ---- bounces: a quarter of the texels each time (a 2 x 2 block shares one), every point of the furniture sparsely */
  vector<uint32_t> co; for (auto k : tx) { uint32_t x = k % AW, y = k / AW; if (!((x | y) & 1)) co.push_back(k); }
  for (int ps = 0; ps < PASSES; ps++) { double t2 = now(); vector<Lit> nT(NX), nV(NV); vector<uint8_t> bad(NX, 0);
    par(co.size(), 128, [&](size_t i) { uint32_t k = co[i]; V3 p, n, ng, du, dv; place(k, p, n, ng, du, dv); Got g; gather(p + ng * EPS, n, ng, BOUNCE, k * 7u + ps * 131071u, g); nT[k].day = g.day; nT[k].elec = g.elec; bad[k] = g.back > 0.4f; });
    par(tx.size(), 1024, [&](size_t i) { uint32_t k = tx[i]; int x = k % AW, y = k / AW; V3 d, e; float w = 0; for (int r = 1; r <= 5 && w == 0; r += 2) for (int j = -r; j <= r; j++) for (int q = -r; q <= r; q++) { int a = (x & ~1) + q * 2, b = (y & ~1) + j * 2; if (a < 0 || b < 0 || a >= AW || b >= AH) continue; uint32_t m = b * AW + a; if (texTri[m] < 0 || bad[m]) continue; if (TM[texTri[m]] != TM[texTri[k]]) continue; float g = std::exp(-(q * q + j * j) * 0.7f); d += nT[m].day * g; e += nT[m].elec * g; w += g; } if (w > 0) { d = d * (1 / w); e = e * (1 / w); } cT[k].day = sT[k] + d; cT[k].elec = eT[k].elec + e; });
    par(vx.size(), 64, [&](size_t i) { uint32_t k = vx[i]; if (FL[k] == 2 && (hashu(k) & 3) != uint32_t(ps & 3) && ps) { nV[k] = cV[k]; return; } V3 n = norm(v3(N, k)), p = v3(VB, k) + n * EPS * 1.5f; Got g; gather(p, n, n, FL[k] == 3 ? 256 : BOUNCE, k * 13u + ps * 524287u, g); nV[k].day = sV[k] + g.day; nV[k].elec = eV[k].elec + g.elec; });
    cV.swap(nV); double s = 0; for (auto k : tx) s += lum(cT[k].day); printf("bounce %d %.1f s, mean %.4f\n", ps + 1, now() - t2, s / tx.size()); fflush(stdout); }
  /* ---- the last look round, at full care: this is what is written */
  double t3 = now(); vector<float> oD(NX * 3), oE(NX * 3), oDD(NX * 3), oDE(NX * 3); texOK.assign(NX, 0);
  par(tx.size(), 64, [&](size_t i) { uint32_t k = tx[i]; V3 p, n, ng, du, dv; place(k, p, n, ng, du, dv); V3 o = p + ng * EPS; std::function<V3(float, float)> jit = [&](float a, float b) { return o + du * (a * 0.9f) + dv * (b * 0.9f); }; Got g = eT[k]; gather(o, n, ng, GATHER, k * 3u + 99991u, g, &jit); texOK[k] = g.back > 0.35f ? 1 : 2; for (int c = 0; c < 3; c++) { oD[k * 3 + c] = (&g.day.x)[c]; oE[k * 3 + c] = (&g.elec.x)[c]; } float a = 1 / std::max(1e-9f, lum(g.day)), b = 1 / std::max(1e-9f, lum(g.elec)); for (int c = 0; c < 3; c++) { oDD[k * 3 + c] = (&g.dd.x)[c] * a; oDE[k * 3 + c] = (&g.de.x)[c] * b; } });
  printf("lightmap %.1f s\n", now() - t3); save(dir + "/lm_day.f32", oD.data(), oD.size() * 4); save(dir + "/lm_elec.f32", oE.data(), oE.size() * 4); save(dir + "/lm_dday.f32", oDD.data(), oDD.size() * 4); save(dir + "/lm_delec.f32", oDE.data(), oDE.size() * 4); save(dir + "/lm_mask.u8", texOK.data(), NX);
  { vector<float> s(NX * 3); for (auto k : tx) for (int c = 0; c < 3; c++) s[k * 3 + c] = (&sT[k].x)[c]; save(dir + "/lm_sun.f32", s.data(), s.size() * 4); }

  /* the points: each looks round from several places near it, so a hard corner does not fool it */
  vector<vector<uint32_t>> inc; auto points = [&](const vector<uint32_t>& set, vector<float>& vD, vector<float>& vE, vector<float>& vDD, vector<float>& vDE, vector<uint8_t>& vOK, bool sunIn, int cnt) {
    par(set.size(), 32, [&](size_t i) { uint32_t k = set[i]; V3 n = norm(v3(N, k)), p = v3(VB, k) + n * EPS * 1.5f; const Mat& m = mats[vmat[k]]; Got g;
      if (FL[k] == 2 && buried(p, n, k)) { vOK[k] = 255; for (int c = 0; c < 3; c++) vD[k * 3 + c] = vE[k * 3 + c] = vDD[k * 3 + c] = vDE[k * 3 + c] = 0; return; } if (FL[k] == 2) { lamps(p, n, 48, k ^ 0x55u, g); } gather(p, n, n, int(cnt * m.care), k * 17u + 31337u, g);
      if (m.trans > 0) { V3 b = v3(VB, k) - n * (EPS * 1.5f + m.back); Got h; lamps(b, n * -1.f, 32, k, h); gather(b, n * -1.f, n * -1.f, cnt / 2, k * 19u, h); g.day += h.day * m.trans; g.elec += h.elec * m.trans; if (h.back < g.back) g.back = h.back; }
      if (sunIn || FL[k] == 3) g.day += sunE * sunAt(p, n, 16, k);
      vOK[k] = (uint8_t)(g.back * 255); float a = 1 / std::max(1e-9f, lum(g.day)), b = 1 / std::max(1e-9f, lum(g.elec)); for (int c = 0; c < 3; c++) { vD[k * 3 + c] = (&g.day.x)[c]; vE[k * 3 + c] = (&g.elec.x)[c]; vDD[k * 3 + c] = (&g.dd.x)[c] * a; vDE[k * 3 + c] = (&g.de.x)[c] * b; } }); };
  double t4 = now(); vector<float> vD(NV * 3ull), vE(NV * 3ull), vDD(NV * 3ull), vDE(NV * 3ull); vector<uint8_t> vOK(NV, 0); points(vx, vD, vE, vDD, vDE, vOK, false, POINTS); printf("points %.1f s\n", now() - t4);
  save(dir + "/v_day.f32", vD.data(), vD.size() * 4); save(dir + "/v_elec.f32", vE.data(), vE.size() * 4); save(dir + "/v_dday.f32", vDD.data(), vDD.size() * 4); save(dir + "/v_delec.f32", vDE.data(), vDE.size() * 4); save(dir + "/v_back.u8", vOK.data(), NV);

  /* the light at standing height on a 4 in grid, for the page's exposure: day (with the sun's share), electric */
  { vector<float> F(FNX * FNY * 6ull); vector<uint8_t> ok(size_t(FNX) * FNY); par(size_t(FNX) * FNY, 16, [&](size_t i) { float bk = 0; V3 p((i % FNX + 0.5f) * FC, FFz + 1.2f, -(float(i / FNX) + 0.5f) * FC); V3 D, E; const V3 dirs[6] = {{1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -1, 0}, {0, 0, 1}, {0, 0, -1}}; for (int q = 0; q < 6; q++) { Got g; lamps(p, dirs[q], 8, i * 6 + q, g); gather(p, dirs[q], dirs[q], 96, i * 6 + q, g); D += g.day; E += g.elec; bk += g.back / 6; } ok[i] = uint8_t(bk * 255); for (int c = 0; c < 3; c++) { F[i * 6 + c] = (&D.x)[c] / 6; F[i * 6 + 3 + c] = (&E.x)[c] / 6; } }); save(dir + "/field.f32", F.data(), F.size() * 4); save(dir + "/field_back.u8", ok.data(), ok.size()); }
  /* ---- the doors in their other position */
  for (auto& d : doors) { double t5 = now(); vector<uint32_t> set; float c = std::cos(d.ang), s = std::sin(d.ang); for (auto& pr : d.parts) for (uint32_t k = pr.first; k < pr.first + pr.second; k++) { set.push_back(k); V3 p = v3(P, k), n = v3(N, k); if (d.hinge) { float x = p.x - d.a.x, z = p.z - d.a.z; p = V3(d.a.x + x * c + z * s, p.y, d.a.z - x * s + z * c); n = V3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); } else p = p + d.a; VB[k * 3] = p.x; VB[k * 3 + 1] = p.y; VB[k * 3 + 2] = p.z; N[k * 3] = n.x; N[k * 3 + 1] = n.y; N[k * 3 + 2] = n.z; }
    if (set.empty()) continue; buildAccel(); points(set, vD, vE, vDD, vDE, vOK, false, POINTS);
    vector<float> o; for (auto* v : {&vD, &vE, &vDD, &vDE}) for (uint32_t k : set) for (int q = 0; q < 3; q++) o.push_back((*v)[k * 3 + q]); for (uint32_t k : set) o.push_back(vOK[k]); save(dir + "/door_" + d.name + ".f32", o.data(), o.size() * 4);
    for (uint32_t k : set) { if (d.hinge) { V3 n = v3(N, k); N[k * 3] = n.x * c - n.z * s; N[k * 3 + 2] = n.x * s + n.z * c; } for (int q = 0; q < 3; q++) VB[k * 3 + q] = P[k * 3 + q]; } printf("%s %.1f s\n", d.name.c_str(), now() - t5); }
  printf("done in %.1f s\n", now() - t0); return 0; }

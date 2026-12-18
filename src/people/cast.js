import * as T from 'three'

import bytes from './cast.bin'
import features from './features.bin'
export const tailors = [
  ['court', 0x397779],
  ['', 0xf8deb1],
  ['woman', 0xa43224],
  ['', 0xb94228],
  ['', 0x235980],
  ['court', 0xe79c37],
  ['elder', 0xe9dcc2],
  ['emperor', 0xffe3a7],
  ['friar', 0x302b29],
  ['woman', 0x275452],
  ['', 0xbb8164],
  ['court', 0x9a3a21],
]
const count = features.length / (2 + 3 * tailors.length)
const featureIndices = new Uint16Array(features.buffer, features.byteOffset, count)
const morphs = new Int8Array(
  features.buffer,
  features.byteOffset + count * 2,
  count * 3 * tailors.length,
)

import edgePairs from './selvage.json'
import { Batch, grid, PI, TAU, dice, col, sin, cos, mix, v, clamp, smooth } from '../geometry.js'
import { bind } from './rig.js'

// Three poses share one topology, including the garment seams. All distances
// here are in metres. The portrait atlas and the dyed linen use separate UVs.
const data = new DataView(bytes.buffer, bytes.byteOffset)
const n = data.getUint32(0, true),
  f = data.getUint32(4, true)
const tex = new Uint16Array(bytes.buffer, bytes.byteOffset + 8 + 18 * n, n * 2)
const indices = new Uint16Array(bytes.buffer, bytes.byteOffset + 8 + 22 * n, 3 * f)
const bodies = [0, 1, 2].map((k) => {
  const g = new T.BufferGeometry()
  const points = new Int16Array(bytes.buffer, bytes.byteOffset + 8 + 6 * k * n, 3 * n)
  g.setAttribute(
    'position',
    new T.BufferAttribute(
      Float32Array.from(points, (x) => x / 16000),
      3,
    ),
  )
  g.setAttribute(
    'uv',
    new T.BufferAttribute(
      Float32Array.from(tex, (x) => x / 16000),
      2,
    ),
  )
  g.setIndex(new T.BufferAttribute(indices, 1))
  g.computeVertexNormals()
  return g
})
// Skin lets sunlight a little way in. At the edge of a shadow the red part
// carries furthest, which keeps a face from looking carved out of clay. Hair
// is lit along its strands in two bands of sheen, not across them.
const direct = T.ShaderChunk.lights_physical_pars_fragment,
  lambert = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );'
if (!direct.includes(lambert)) throw Error('Three.js direct lighting has changed')
const lighting = direct.replace(
  lambert,
  `
	if(fleshy>.5){
	  const vec3 reach=vec3(.42,.155,.068);
	  irradiance=directLight.color*clamp((dot(geometryNormal,directLight.direction)+reach)/(1.+reach),0.,1.);
	}
	${lambert}
	if(tressy>.5){
	  vec3 halfway=normalize(directLight.direction+geometryViewDir);
	  float a=dot(normalize(strandAlong+geometryNormal*(strandLean-.1)),halfway);
	  float b=dot(normalize(strandAlong+geometryNormal*(strandLean+.14)),halfway);
	  float facing=clamp(.3+.7*dot(geometryNormal,directLight.direction),0.,1.);
	  reflectedLight.directSpecular+=directLight.color*facing*(vec3(.06)*pow(max(0.,1.-a*a),70.)+vec3(.05,.033,.02)*pow(max(0.,1.-b*b),14.));
	}`,
)
// The first texture coordinate says what a vertex belongs to, in steps of 64:
// woven cloth, skin, an eye or hair. What is left over places it there.
export function portrait(s, m) {
  s.uniforms.brocade = { value: m.tex.indigo }
  s.uniforms.portraits = { value: m.tex.faces }
  s.uniforms.weave = { value: m.tex.linenN }
  s.uniforms.facePaint = { value: m.tex.facePaint }
  s.uniforms.faceNormals = { value: m.tex.faceN }
  s.fragmentShader =
    `varying float finery;varying float dye;uniform sampler2D portraits,weave,facePaint,faceNormals,brocade;
  float fleshy=0.,tressy=0.,strandLean=0.;vec3 strandAlong=vec3(0.,1.,0.);
  // The directions in which the two texture coordinates grow across a surface.
  mat3 surfaceFrame(vec3 at,vec3 n,vec2 uv){
    vec3 q0=dFdx(at),q1=dFdy(at);vec2 s0=dFdx(uv),s1=dFdy(uv);
    vec3 a=cross(q1,n),b=cross(n,q0);
    vec3 t=a*s0.x+b*s1.x,u=a*s0.y+b*s1.y;
    float size=max(dot(t,t),dot(u,u));
    float k=size==0.?0.:inversesqrt(size);
    return mat3(t*k,u*k,n);
  }
 ` +
    s.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', lighting)
      .replace(
        '#include <map_fragment>',
        `
    float part=max(0.,floor(vMapUv.x/64.+.008));
    bool exposed=part==1.,ocular=part==2.,tress=part==3.,metal=part==4.;
    vec2 st=vMapUv-vec2(64.*part,0.);
    // Material boundaries share one draw call. Compute the gradient before
    // branching, then only fetch the maps needed for this part of the body.
    vec2 sx=dFdx(st), sy=dFdy(st), span=abs(sx)+abs(sy);
    vec3 surface=vec3(1.), thread=vec3(.5), tint=vec3(0.);
    vec2 faceUV=(vec2(fract(st.x*2.),st.y)-vec2(.70,.31))/vec2(.28,.36);
    vec2 faceScale=vec2(2.,1.)/vec2(.28,.36);
    float facial=0., pores=0., seen=1.-smoothstep(.0006,.0038,length(span));
    if(part==0.){
      vec3 fibre=textureGrad(map,st*5.,sx*5.,sy*5.).rgb;
      vec3 cloth=mix(vec3(.87),fibre*vec3(1.94,2.32,2.58),.72);
      thread=textureGrad(weave,st*5.,sx*5.,sy*5.).rgb;
      thread.b=.5+(thread.x-thread.y)*.48;
      // Vary the woven slub along warp and weft.
      float warpSlub=.94+.12*sin(st.x*420.+thread.r*5.)*cos(st.y*380.+thread.g*5.);
      float loomBand=smoothstep(.88,.94,fract(st.y*3.2))*smoothstep(.3,.7,sin(st.x*160.));
      cloth*=mix(1.,warpSlub,.65*seen)*(1.+seen*(thread.b-.5)*.58);
      cloth*=mix(vec3(1.),vec3(1.09,1.02,.89),loomBand*.28*seen);
      if(finery<1.5) {
        // Each wearer has their own dye bath, woven stripe spacing and border.
        float key=fract(5.193*dye);
        float brightness=dot(vColor.rgb,vec3(.23,.65,.12));
        vec3 bath=key<.2?vec3(.085,.37,.44):key<.4?vec3(.56,.133,.051):key<.6?vec3(.26,.194,.382):key<.8?vec3(.953,.527,.138):vec3(.37,.469,.185);
        float amount=fract(dye*1.741);
        vec3 yarn=mix(vColor.rgb,bath*(.162+1.1*brightness),amount*.81);
        cloth*=yarn/max(vColor.rgb,vec3(.0001));
        float lines=18.+floor(key*7.);
        float rib=abs(fract((st.x+.13*st.y)*lines)-.5);
        float stripe=(1.-smoothstep(.018,.062,rib))*(1.-smoothstep(.08,.44,span.x*lines));
        cloth*=1.+.49*stripe*step(.44,fract(dye));
      }
      // Sprigs in repeat on the fitted court coats, fading to the ground at distance.
      if(finery>.5){
        // A real velvet repeat on the formal jama. Keep the original dye bath
        // visible between motifs. The needlework is lit by the underlying weave.
        vec2 pattern=vec2(2.76,2.21);
        vec3 figured=textureGrad(brocade,st*pattern+vec2(fract(dye),0.),sx*pattern,sy*pattern).rgb;
        float goldFiber=figured.r-.43*figured.b;
        float blur=min(.135,5.8*length(span));
        float embroidery=smoothstep(.046-blur,.278+blur,goldFiber);
        // The brocade pigment survives at distance in its mip chain. Fade
        // individual metallic threads instead of switching the whole dye.
        float stitch=1.-smoothstep(.0028,.016,length(span));
        float goldwork=embroidery*stitch*(finery>1.5?.748:.427);
        cloth*=mix(vec3(1.),vec3(.93,.797,.61)+.46*figured,.31*(1.-stitch));
        cloth*=1.-goldwork*.68;
        cloth+=goldwork*vec3(.93,.54,.166)*min(vec3(9.),1./max(vColor.rgb,vec3(.033)));
        vec2 repeatUV=st*vec2(13.,10.);
        repeatUV.x+=.5*mod(floor(repeatUV.y),2.);
        vec2 fl=fract(repeatUV)-.5;
        float d=length(fl),angle=atan(fl.y,fl.x);
        float width=min(.134,length(span*vec2(13.,10.))*.48);
        float sprig=1.-smoothstep(.108-width,.147+width,d-.071*cos(5.*angle));
        float rim=(1.-smoothstep(.009,.028+width,abs(d-.35+.044*cos(6.*angle))))*.037/(.037+width);
        // Use the UV footprint measured before the material branch. The half
        // repeat on alternate rows is a translation, never a larger footprint.
        float coverage=1.-smoothstep(.08,.41,length(span*vec2(13.,10.)));
        vec3 threadHue=finery>1.5?vec3(.82,.36,.093):vec3(1.,.71,.26);
        cloth+=coverage*(.53*sprig+.31*rim)*threadHue*min(vec3(6.),1./max(vColor.rgb,vec3(.05)))*.32;
      }
      surface=cloth;
    }
    if(exposed){
      fleshy=1.;
      tint=textureGrad(portraits,st,sx,sy).rgb;
      facial=smoothstep(0.,.08,min(min(faceUV.x,faceUV.y),min(1.-faceUV.x,1.-faceUV.y)));
      if(st.x>=1.)tint=mix(tint,textureGrad(facePaint,faceUV,sx*faceScale,sy*faceScale).rgb*vec3(.94,1.085,1.16),facial*.60);
      vec2 p=st*vec2(8192.,4096.);
      pores=fract(52.982*fract(dot(floor(p),vec2(.06711,.00584))));
      float close=1.-smoothstep(.72,2.2,length(span*vec2(8192.,4096.)));
      tint*=vec3(.96,.995,1.04)*(1.+close*(pores-.5)*.28);
      surface=tint*vec3(.984,1.14,1.21);
      // Brows, hair by hair, along the ridge above each eye. They are placed
      // on the skin's own map: across the face from its centre line, then down it.
      vec2 q=vec2(fract(st.x*2.),st.y);
      float t=(abs(q.y-.4831)-.0163)/.0387;
      if(t>-.2&&t<1.15&&abs(q.x-.8225)<.012){
        float f=clamp(t,0.,1.);
        float ridge=.821-.0034*sin(3.1416*f)*(1.-f)+.0063*f*f*f;
        float across=(q.x-ridge)/mix(.0041,.0015,smoothstep(.15,1.,f));
        float hairs=fract(sin(floor((q.y*sign(q.y-.4831)*.8+q.x*1.9)*2300.)*37.13)*9631.7);
        float brow=(1.-smoothstep(.45,1.,abs(across)))*smoothstep(-.14,.1,t)*(1.-smoothstep(.88,1.1,t));
        vec3 dark=mix(vec3(.03,.022,.017),vec3(.21,.19,.17),step(.5,st.x)*(1.-step(1.,st.x)));
        surface=mix(surface,dark*(.7+.6*hairs),brow*(.5+.5*hairs));
      }
    }
    if(ocular){
      // The front of the eyeball, from -1 to 1 across it and in true proportion.
      vec2 e=(st-.5)/.49*vec2(1.,.876);
      e.y+=.084;
      float r=length(e)*.878,turn=atan(e.y,e.x);
      float ray=.5+.5*sin(turn*41.+2.6*sin(turn*9.)+r*23.);
      float fleck=fract(sin(floor(turn*31.83+6.)*12.9898)*43758.5453);
      vec3 iris=mix(vec3(.039,.017,.008),vec3(.215,.104,.037),smoothstep(.12,.33,r)*(.3+.7*ray)*(.55+.45*fleck));
      iris*=1.-.72*smoothstep(.26,.345,r);
      iris=mix(vec3(.006),iris,smoothstep(.095,.118,r));
      vec3 white=mix(vec3(.245,.225,.2),vec3(.08,.052,.04),smoothstep(.36,.9,r));
      white*=1.-.1*(1.-smoothstep(.2,.8,abs(sin(turn*5.+r*9.))))*smoothstep(.45,.9,r);
      surface=mix(iris,white,smoothstep(.335,.36,r));
      // The upper lid and its lashes keep the top of the eye in shade.
      surface*=mix(.91,.28,smoothstep(-.19,.53,e.y));
      surface+=vec3(.93,.89,.8)*(1.-smoothstep(.017,.055,length(e-vec2(.108,.087))));
      surface+=vec3(.26,.29,.32)*(1.-smoothstep(.01,.037,length(e+vec2(.122,.11))));
    }
    if(tress){
      // One tone and one tilt for each lock, and a finer one for each strand.
      float lock=fract(sin(floor(st.x*230.)*91.7)*43758.5453),fine=fract(sin(floor(st.x*900.)*17.31)*24634.63);
      strandLean=(lock-.5)*.3+(fine-.5)*.22;
      surface=vec3(.6+.75*lock*fine);
      if(st.x<1.){
        // Along the brow the strands begin at different heights.
        float front=clamp(-1.7*sin(6.2832*(st.x-.01)/.98),0.,1.);
        if(front>.02&&smoothstep(.505,.553,st.y)<mix(lock,fine,.6)*front)discard;
      }
    }
    diffuseColor.rgb*=surface;
  `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
    // Natural matte-satin human skin (no plastic vinyl shine), crisp wet cornea, fibrous handloom cloth
    roughnessFactor=exposed?clamp(.58+.14*tint.g+(pores-.5)*.08,.50,.78):ocular?.085:metal?.23:tress?.79:clamp(.86-(thread.b-.5)*.14,.74,.96);
  `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
    if(exposed){
     vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
     vec3 a=cross(dy,normal),b=cross(normal,dx);
     float det=dot(dx,a);
     vec2 diff=vec2(dFdx(tint.g),dFdy(tint.g));
     normal=normalize(normal-.00059*sign(det)*(diff.x*a+diff.y*b)/max(abs(det),1.e-11));
     if(facial>0.){
       vec2 slopes=textureGrad(faceNormals,faceUV,sx*faceScale,sy*faceScale).rg*2.-1.;
       mat3 skinFrame=surfaceFrame(-vViewPosition,normal,faceUV);
       normal=normalize(skinFrame*vec3(slopes*.82*facial,1.));
     }
    }else if(tress){
     mat3 lay=surfaceFrame(-vViewPosition,normal,vec2(fract(st.x),st.y));
     strandAlong=lay[1];tressy=1.;
     normal=normalize(normal+lay[0]*strandLean*.5);
    }else if(!ocular&&!metal){
     // The scanned weave, until its threads fall below a pixel.
     mat3 lay=surfaceFrame(-vViewPosition,normal,st);
     normal=normalize(lay*vec3((thread.xy*2.-1.)*(1.35*seen),1.));
    }
  `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
    vec3 worldP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 worldN=(vec4(normal,0.)*viewMatrix).xyz;
    float ndvC=max(0.,dot(normal,normalize(vViewPosition)));
    float rim=pow(1.-ndvC,2.2);
    // Warm human skin translucency & shadow lift; crisp wet-cornea catchlight on eyes;
    // soft grazing microfiber fuzz (Charlie sheen) on handloom silk-cotton folds.
    if(exposed){
      // Open sky above the arcade, red sandstone bounce below the canopy.
      float fill=.5+.5*worldN.y;
      outgoingLight+=diffuseColor.rgb*(vec3(.109,.042,.021)*rim+mix(vec3(.081,.042,.021),vec3(.136,.145,.168),fill));
      outgoingLight+=vec3(.014,.011,.009)*pow(max(dot(reflect(-normalize(vViewPosition),normal),normalize(vec3(.46,.79,.39))),0.),16.)*facial;
    }
    else if(ocular){
      vec3 eyeR=reflect(-normalize(vViewPosition),normal);
      float catchlight=pow(max(0.,dot(eyeR,normalize(vec3(.35,.68,.62)))),96.)*.95;
      outgoingLight+=vec3(1.,.96,.90)*catchlight+vec3(.12,.16,.22)*pow(1.-ndvC,3.);
    }
    else if(metal)outgoingLight+=diffuseColor.rgb*(.14+.48*rim);
    else if(part<1.)outgoingLight*=1.+.42*pow(1.-ndvC,2.8);
    #if NUM_HEMI_LIGHTS > 0
    if(tress){
      float c=dot(normalize(strandAlong+normal*strandLean),normalize(hemisphereLights[0].direction+normalize(vViewPosition)));
      outgoingLight+=hemisphereLights[0].skyColor*(.016*pow(max(0.,1.-c*c),9.));
    }
    #endif
    #include <opaque_fragment>
   `,
      )
}
export function actorMaterial(m) {
  const mat = new T.MeshStandardMaterial({
    map: m.tex.linen,
    roughness: 0.77,
    vertexColors: true,
    side: T.DoubleSide,
  })
  // Skin is lit a little past the edge of the sun, so it asks for its shadow there as well.
  mat.defines = { ...mat.defines, THIN_SHEET: 1 }
  mat.onBeforeCompile = (s) => portrait(s, m)
  return mat
}
const balls = {}
// Tell the shader what the ball just added is: 2 an eye, 3 hair. `at` gives
// the two numbers it needs at each vertex, from the unit ball's place and its
// own coordinates round and down.
function label(b, from, segs, code, at) {
  const { position: p, uv } = (balls[segs] ??= new T.SphereGeometry(
    1,
    segs,
    Math.max(4, Math.floor(segs * 0.64)),
  )).attributes
  for (let i = from; i < b.size; i++) {
    const j = i - from,
      [u, w] = at(p.getX(j), p.getY(j), uv.getX(j), uv.getY(j))
    b.buf[i * 11 + 9] = code * 64 + u
    b.buf[i * 11 + 10] = w
  }
}
const tuft = (b, from, segs) => label(b, from, segs, 3, (x, y, u, w) => [1.01 + 0.98 * u, w])
export function citizen(b, x, y, z, yaw, scale, cloth, skin, role = '', variant = 0) {
  const sister = role === 'woman',
    elder = role === 'elder',
    load = role === 'porter',
    pose = elder ? 2 : load ? 1 : 0
  const phase = x * 75.13 + z * 26.21 + yaw * 6.006
  const trim =
    role === 'emperor' ? 0xc29633 : sister ? 0xf4bd6c : sin(phase * 5) > 0.12 ? 0x972a1b : 0xe9b960
  const sash =
    role === 'emperor'
      ? 0x932218
      : role === 'friar'
        ? 0x2c2520
        : sister
          ? 0xb32730
          : elder
            ? 0xe6752a
            : cos(phase * 1.85) > 0.34
              ? 0x973728
              : 0xf0d69a
  const coat = cloth
  const sleeved = role === 'emperor' || role === 'court' || role === 'friar'
  const pigment = col(coat, 0.98),
    tone = col(
      0xffffff,
      sister ? 1.08 : elder ? 1.01 : 0.81 + 0.216 * sin(phase) + 0.07 * cos(phase * 13),
    )
  const first = b.size
  // Record which part of the body each run of vertices belongs to, for the skeleton.
  let mark = b.size
  const tag = (kind, i, j) => {
    if (b.size > mark) (b.rig ??= []).push([kind, mark, b.size, i, j, first])
    mark = b.size
  }
  b.frame(x, y, z, yaw, scale)
  const model = bodies[pose].clone()
  const { position: p } = model.attributes
  for (let j = 0; j < count; j++) {
    const i = featureIndices[j],
      off = (variant * count + j) * 3
    for (let d = 0; d < 3; d++) p.array[3 * i + d] += morphs[off + d] * 0.0001
  }
  model.computeVertexNormals()
  b.add(model, 0, 0, 0, 1, 1, 1, 0xffffff, null, false)
  tag('body')

  for (let i = 0; i < n; i++) {
    const k = (i + first) * 11
    const Y = p.getY(i),
      X = p.getX(i),
      Z = p.getZ(i)
    const forearm = sleeved && Math.abs(X) > 0.173 && Y > 0.942 && Y < 1.34
    const skin = b.buf[k + 9] < 1.5 && !forearm
    if (skin) {
      b.buf[k + 9] = 64 + (sister ? 1 : elder ? 0.5 : 0) + b.buf[k + 9] * 0.5
      const occ = Y < 0.2 ? 0.64 + Y * 1.8 : Y > 1.44 && Y < 1.491 ? 0.72 : 1
      b.buf[k + 6] = tone.r * occ
      b.buf[k + 7] = tone.g * occ
      b.buf[k + 8] = tone.b * occ
    } else {
      const crease = sin(Y * 62 + sin(X * 16 + Y) + Z * 16) + 0.46 * sin(Y * 142 + Z * 19 - X * 34)
      const bias = (crease * 0.0026 + 0.008) * smooth(0.004, 0.042, 1.447 - Y)
      const norm = model.attributes.normal
      const dx = norm.getX(i),
        dz = norm.getZ(i)
      b.buf[k] += bias * scale * (cos(yaw) * dx + sin(yaw) * dz)
      b.buf[k + 2] += bias * scale * (cos(yaw) * dz - sin(yaw) * dx)
      b.buf[k + 9] = X + 0.47 * Z
      b.buf[k + 10] = Y
      if (forearm && Y < 0.968) {
        b.buf[k + 6] = 0.77
        b.buf[k + 7] = 0.39
        b.buf[k + 8] = 0.083
        continue
      }
      const light = (0.91 + 0.078 * crease) * (0.81 + 0.19 * smooth(0.94, 1.1, Y))
      b.buf[k + 6] = pigment.r * light
      b.buf[k + 7] = pigment.g * light
      b.buf[k + 8] = pigment.b * light
    }
  }
  // Bind the short sleeves to the exact arm contours of all three poses.
  // Join the two layers so a raised arm never exposes the inside of the shirt.
  const seam = model.attributes.normal
  const point = (i) => v().fromBufferAttribute(p, i)
  const rolled = (i) => {
    const n = v().fromBufferAttribute(seam, i)
    return point(i).addScaledVector(n, 0.0086)
  }
  for (const [i, j] of edgePairs) {
    const A = rolled(i),
      B = rolled(j)
    b.face(point(i), point(j), B, A, col(coat, 0.64))
    if (p.getY(i) < 1.41 || Math.abs(p.getX(i)) > 0.138) b.beam(A, B, 0.0041, trim, 0.0041, 5)
    tag('pair', i, j)
  }
  // Lay the weave on in metres, by the width and the drop of each piece
  // measured along its middle.
  const along = (f, n) => {
    let d = 0,
      a = f(0)
    for (let i = 1; i <= n; i++) {
      const q = f(i / n)
      d += Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2])
      a = q
    }
    return d
  }
  function surface(nx, ny, at, c) {
    const wide = along((u) => at(u, 0.5), nx),
      drop = along((t) => at(0.5, t), Math.max(2, ny))
    const g = grid(nx, ny, (u, t) => {
      const q = at(u, t)
      return [q[0], q[1], q[2], undefined, u * wide, t * drop]
    })
    b.add(g, 0, 0, 0, 1, 1, 1, c, null, false)
    g.dispose()
  }
  // Wound lower garment. A second panel crosses the waistband and creates
  // a real overlapping edge running down into the accordion pleats.
  const hem = sister ? 0.081 : elder ? 0.105 : 0.123 + 0.052 * sin(phase * 5.21)
  function fold(u, t, extra = 0) {
    const a = TAU * u,
      swirl = a + 0.166 * sin(t * 2 + a * 3) + 0.183 * sin(phase) * t
    const crease =
      0.011 * sin(13 * swirl) +
      0.005 * sin(23 * swirl) +
      0.008 * cos(6 * swirl) +
      0.0024 * sin(38 * swirl + t * 4 + phase)
    const r = extra + crease * (1.1 - 0.54 * t)
    const h = hem + 0.039 * sin(a * 2 + phase) + 0.018 * cos(a + 2)
    return [
      (mix(0.222, 0.179, t) + r + 0.006 * sin(PI * t)) * sin(a),
      mix(h, 0.974 + 0.015 * sin(a + 4), t),
      (0.139 + 0.031 * (1 - t) + r + 0.024 * sin(PI * t)) * cos(a) + 0.01,
    ]
  }
  // Adjacent woven stripes share the exact hem boundary. This avoids
  // z-fighting between a short trim strip and a curved base panel.
  const bands = [0, 0.029, 0.056, 0.083, 0.094, 0.91, 0.921, 1]
  for (let i = 1; i < bands.length; i++) {
    const a = bands[i - 1],
      z = bands[i]
    surface(
      96,
      Math.max(1, Math.round((z - a) * 22)),
      (u, t) => fold(u, mix(a, z, t)),
      i % 2 ? cloth : trim,
    )
  }
  surface(
    27,
    23,
    (u, t) => {
      const a = 0.426 + 0.162 * u - 0.042 * t
      const p = fold(a, t, 0.012 + 0.009 * cos(30 * u + t * 3))
      p[1] += 0.057 * u * (1 - t)
      return p
    },
    col(cloth, 0.87),
  )
  surface(
    52,
    8,
    (u, t) => {
      const a = TAU * u,
        r = 0.004 * cos(16 * t + sin(a * 5))
      return [(0.203 + r) * sin(a), 0.896 + 0.085 * t + 0.016 * sin(a + 2), (0.166 + r) * cos(a) + 0.01]
    },
    sash,
  )
  tag('skirt')
  // A rolled neckline, double piping and a yoke tucked under the shoulder sash.
  const yoke = (u, t, rise = 0) => {
    const a = TAU * u,
      w = 1 - t
    const dart = 0.0034 * sin(11 * a + 0.5 * cos(3 * t)) + 0.002 * sin(19 * a + 2 * t)
    const turn = 0.012 * sin(t * PI) + dart
    return [
      (mix(0.065, 0.199, w) + turn) * sin(a),
      1.479 - w * 0.061 - 0.06 * w * w + 0.013 * cos(a) + 0.008 * cos(a * 2) + rise,
      (mix(0.076, 0.136, w) + turn) * cos(a) - 0.012,
    ]
  }
  surface(68, 11, yoke, col(coat, 0.91))
  for (const d of [0.753, 0.847])
    surface(68, 3, (u, t) => yoke(u, d + 0.05 * t, 0.002 + 0.0015 * sin(PI * t)), trim)
  // Draped uttariya crosses one shoulder and passes round the back.
  surface(
    38,
    8,
    (u, t) => {
      const a = TAU * u,
        r = 0.004 * cos(t * 17 + a * 0.42)
      return [
        (0.121 - 0.053 * t + r) * sin(a),
        1.398 + 0.064 * t + 0.014 * cos(a),
        -0.007 + (0.105 - 0.04 * t + r) * cos(a),
      ]
    },
    col(coat, 0.764),
  )
  tag('chest')
  const side = cos(phase * 4) > -0.25 ? 1 : -1
  const drape = (u, t, lift = 0) => {
    const a = TAU * u,
      dy = cos(a)
    const w = (sister ? 0.106 : 0.068) * (2 * t - 1),
      x = side * (0.014 + 0.137 * dy + w)
    const r = 0.177 + 0.009 * sin(22 * t + sin(a * 3)) + 0.006 * cos(8 * a + 2 * t) + lift
    return [
      x,
      1.169 + 0.262 * dy - w * 0.33,
      0.006 +
        (r - Math.pow(Math.abs(x), 2) * 0.68) * Math.sign(sin(a)) * Math.pow(Math.abs(sin(a)), 0.55),
    ]
  }
  surface(44, 9, (u, t) => drape(u, t), sash)
  for (const i of [0.045, 0.87]) surface(44, 1, (u, t) => drape(u, i + 0.059 * t, 0.0025), trim)
  tag('torso')
  const hair = elder ? 0x443833 : 0x1d1512
  // Eyes and ear ornaments. The shader draws the brows on the skin.
  const eyes = elder ? 1.595 : 1.601,
    depth = elder ? -0.09527 : -0.09928
  for (const sign of [-1, 1]) {
    const cx = sign * 0.029
    // The shader draws the iris, the pupil and the wet shine on one ball.
    const ball = b.size
    b.egg(cx, eyes, depth, 0.0177, 0.0155, 0.01755, 0xffffff, null, 28)
    label(b, ball, 28, 2, (x, y) => [0.5 + 0.49 * x, 0.5 + 0.49 * y])
    if (elder || sister || sin(phase) > 0.3) {
      const loop = new T.TorusGeometry(0.013, 0.0017, 8, 28)
      const ring = b.size
      b.add(loop, 0.072 * sign, 1.543, -0.011, 1, 1.22, 1, 0xd79a43, [0, 0.64 * sign, 0], false)
      for (let k = ring; k < b.size; k++) b.buf[11 * k + 9] += 256
      loop.dispose()
    }
  }
  function stone(...args) {
    const from = b.size
    b.egg(...args, null, 18)
    for (let k = from; k < b.size; k++) b.buf[11 * k + 9] += 256
  }
  const wrapped = !sister && role !== 'friar'
  const turban =
    role === 'emperor' ? 0xffe8bd : elder ? 0xefe1c0 : cos(phase * 4) > 0.15 ? cloth : 0xe9c691
  // The cap of hair thins to single strands along the brow.
  let lock = b.size
  b.egg(0, 1.66, -0.012, 0.079, 0.063, 0.104, hair, null, 44)
  label(b, lock, 44, 3, (x, y, u, w) => [0.01 + 0.98 * u, w])
  lock = b.size
  b.egg(0, 1.609, 0.035, 0.076, 0.082, 0.051, hair, null, 14)
  tuft(b, lock, 14)
  if (role === 'emperor' || role === 'court') {
    const jewel = role === 'emperor'
    // Curled moustache and a fine taper at the ends, bound with the head.
    for (const sign of [-1, 1]) {
      const from = b.size
      surface(
        34,
        10,
        (u, t) => {
          const a = t * TAU,
            r = 0.0049 * (1 - 0.82 * u * u) * (0.63 + 0.37 * smooth(0, 0.18, u))
          return [
            sign * (0.0005 + u * 0.038),
            1.542 -
              0.0135 * u +
              0.0017 * sin(u * TAU) +
              (0.002 + variant * 0.00042) * u * u +
              r * cos(a),
            -0.1267 + 0.017 * u * u + sin(a) * r * 0.8,
          ]
        },
        hair,
      )
      for (let i = from; i < b.size; i++) {
        const k = i * 11
        b.buf[k + 9] = 193 + ((i - from) % 35) / 35
        b.buf[k + 10] = Math.floor((i - from) / 35) / 10
      }
    }
    const strands = dice(variant * 74 + 57)
    for (const sign of [-1, 1])
      for (let i = 0; i < 68; i++) {
        const q = strands() * 0.79,
          h = strands() * 0.008 - 0.004,
          w = 0.00018 + strands() * 0.00017
        const root = (f) =>
          v(
            sign * (0.0006 + 0.038 * f),
            1.542 -
              0.0135 * f +
              0.002 * sin(6.28 * f) +
              (0.002 + variant * 0.00042) * f * f +
              h * (1 - f * f),
            -0.131 + 0.017 * f * f,
          )
        const a = root(q),
          d = root(q + 0.11 + 0.09 * strands()),
          width = v(0, w, 0)
        b.face(
          a.clone().sub(width),
          a.clone().add(width),
          d.clone().add(width),
          d.clone().sub(width),
          col(0x36211b, 0.3 + strands()),
          [193, 0, 193.01, 0, 193.01, 1, 193, 1],
        )
      }
    if (jewel) {
      stone(0, 1.681, -0.137, 0.015, 0.023, 0.009, 0xe9aa3e)
      stone(0, 1.682, -0.147, 0.011, 0.015, 0.005, 0x236c67)
      for (let i = -1; i < 2; i++)
        b.egg(0.013 * i, 1.777, -0.091, 0.009, 0.092, 0.008, 0xfff7da, [0.39, 0, 0.27 * i], 10)
    }
  }
  if (wrapped) {
    b.egg(0, 1.684, -0.019, 0.097, 0.059, 0.116, turban, null, 36)
    for (let i = 0; i < 5; i++) {
      const a = i * 0.76 + phase
      surface(
        72,
        10,
        (u, t) => {
          const f = TAU * u,
            w =
              0.009 * sin(PI * t) +
              0.0016 * sin(t * PI * 5 + cos(f * 3)) +
              0.001 * cos(f * 12 + a) +
              0.002 * cos(f * 7) +
              0.007 * sin(i * 0.93)
          return [
            (0.091 + w) * sin(f),
            1.624 + 0.014 * i + 0.037 * t + 0.014 * cos(f + a) + 0.014 * (i % 2 ? 1 : -1) * sin(f),
            (0.112 + w) * cos(f) - 0.02,
          ]
        },
        col(turban, 0.71 + 0.092 * i),
      )
    }
  } else {
    // Oiled hair drawn back into a knot.
    lock = b.size
    b.egg(0, 1.637, 0.093, 0.057, 0.048, 0.05, hair, null, 24)
    tuft(b, lock, 24)
  }
  if (role === 'emperor' || role === 'court') {
    tag('head')
    for (let j = 0; j < 3; j++)
      for (let i = 0; i <= 35; i++) {
        const a = (i * PI) / 35
        b.egg(
          0.141 * cos(a),
          1.414 - (0.14 + 0.04 * j) * sin(a),
          -0.022 - (0.18 - 0.006 * j) * sin(a),
          0.006,
          0.007,
          0.006,
          i % 6 === 0 ? 0xc2883e : 0xffebce,
        )
      }
    stone(0, 1.182, -0.193, 0.024, 0.028, 0.01, 0xeaa542)
    stone(0, 1.182, -0.203, 0.014, 0.018, 0.008, 0x008a71)
    tag('chest')
  }
  if (sister) {
    // Centre part, curved locks over the temples and a jasmine-covered
    // braid drawn forward over the left shoulder.
    for (const side of [-1, 1]) {
      lock = b.size
      b.egg(side * 0.045, 1.657, -0.018, 0.051, 0.078, 0.112, hair, [0.173, 0, side * 0.472], 40)
      tuft(b, lock, 40)
      for (let i = 0; i < 10; i++) {
        const a = i * 0.156
        b.egg(
          side * (0.078 + 0.013 * sin(a)),
          1.546 + 0.052 * cos(a),
          0.018 - 0.106 * sin(a),
          0.009,
          0.011,
          0.009,
          i % 4 ? 0xfff1d9 : 0xfaac53,
          null,
          12,
        )
      }
    }
    for (let i = 0; i < 35; i++) {
      const t = i / 34,
        a = t * 23,
        dist = 0.029 - 0.012 * t
      const x = -0.13 - 0.028 * sin(PI * t) + 0.102 * (1 - smooth(0, 0.19, t))
      const z = 0.068 - 0.229 * smooth(0, 0.346, t)
      lock = b.size
      b.egg(
        x + 0.008 * cos(a),
        1.638 - 0.54 * t,
        z + 0.006 * sin(a),
        dist,
        0.035,
        dist,
        hair,
        [0.37, -a, 0.337 * cos(a)],
        11,
      )
      tuft(b, lock, 11)
      if (i % 4 === 0)
        for (let k = -1; k <= 1; k++)
          b.egg(x + k * 0.018, 1.641 - 0.54 * t, z - 0.022, 0.012, 0.01, 0.011, k ? 0xffe3c1 : 0xfff8db)
    }
    tag('head')
    // A pleated wrap continues the shoulder sash past the waist.
    const wrap = (u, t) => {
      const w = (u - 0.5) * (0.205 + 0.176 * t),
        rise = 0.017 * cos(47 * u + 1.37 * t) + 0.006 * sin(t * 12 + u * 17)
      return [
        w - 0.072 + 0.082 * t,
        1.425 - 0.591 * t + 0.047 * u,
        -0.162 - 0.03 * sin(t * PI) + rise + 0.14 * w * w,
      ]
    }
    surface(46, 18, wrap, sash)
    for (const j of [0, 0.04, 0.92, 0.965]) surface(2, 24, (u, t) => wrap(j + 0.021 * u, t), trim)
    tag('torso')
    stone(0, 1.633, -0.118, 0.004, 0.005, 0.003, 0x972026)
    for (let i = 0; i < 17; i++) {
      const a = (TAU * i) / 17
      b.egg(
        0.06 * cos(a),
        1.644 + 0.046 * sin(a),
        0.105,
        0.012,
        0.011,
        0.014,
        i % 5 === 0 ? 0xe34a59 : 0xffedcc,
        null,
        8,
      )
    }
    for (const d of [-1, 1]) {
      stone(0.082 * d, 1.531, -0.012, 0.009, 0.012, 0.009, 0xe9aa47)
      for (let k = 0; k < 4; k++)
        b.egg((0.074 + k * 0.005) * d, 1.519, -0.012, 0.003, 0.004, 0.004, 0xffe7aa)
    }
    tag('head')
    for (let i = 0; i <= 34; i++) {
      const a = (i * PI) / 34
      b.egg(
        0.121 * cos(a),
        1.424 - 0.113 * sin(a),
        -0.005 - 0.179 * sin(a),
        0.007,
        0.008,
        0.007,
        i % 4 ? 0xe3af61 : 0xf9dfad,
      )
    }
    b.egg(0, 1.29, -0.184, 0.014, 0.022, 0.005, 0xe9b95c, null, 12)
    tag('chest')
  }
  if (elder) {
    b.egg(0, 1.626, -0.123, 0.0048, 0.011, 0.002, 0xd66d1b, null, 10)
    const rng = dice(2741)
    // Brush individual curved whiskers along the jaw and upper lip.
    // Each root is set into the skin. The tips curl freely away from it.
    function strand(root, end, h, c, bow) {
      let p = root,
        d = v(h, 0, 0)
      const angle = rng() * 6,
        width = 0.0005 + rng() * 0.0016
      for (let k = 1; k <= 4; k++) {
        const t = k * 0.25,
          u = root.clone().lerp(end, t)
        u.z -= sin(PI * t) * bow + sin(5 * t + angle) * width
        u.x += sin(6 * t + angle) * 0.002
        const w = v(h * (1 - t * 0.92), 0.00008 * sin(angle), 0.00026 * cos(angle) * (1 - t))
        b.face(p.clone().sub(d), p.clone().add(d), u.clone().add(w), u.clone().sub(w), c, undefined, [
          0.53 + 0.45 * t,
          0.53 + 0.45 * t,
          0.66 + 0.39 * t,
          0.66 + 0.39 * t,
        ])
        d = w
        p = u
      }
    }
    for (let i = 0; i < 800; i++) {
      const a = (rng() - 0.5) * 2.51,
        q = rng(),
        x = 0.061 * sin(a)
      const y = 1.511 + 0.039 * Math.pow(Math.abs(a) * 0.8, 1.36) - 0.021 * q + 0.003 * (rng() - 0.5)
      const z = -0.116 + 0.019 * a * a + 0.006 * q + 0.004 * rng()
      const root = v(x, y, z),
        end = v(
          x * (0.7 + 0.23 * rng()) + 0.007 * (rng() - 0.5),
          y - (0.024 + rng() * 0.034) * (1.15 - 0.56 * a * a),
          z - 0.011 + 0.013 * rng(),
        )
      const grey = rng()
      strand(
        root,
        end,
        0.00048 + 0.00083 * rng(),
        col(0xc9b89e, 0.058 + 0.86 * grey ** 2.6),
        0.004 + 0.008 * rng(),
      )
    }
    for (const sign of [-1, 1])
      for (let j = 0; j < 150; j++) {
        const a = rng(),
          q = rng(),
          x = 0.023 * a,
          y = 1.541 + 0.002 * rng() - 0.011 * a - 0.005 * q
        const root = v(x * sign, y, -0.124 + 0.009 * a * a)
        strand(
          root,
          v(
            (x + 0.004 + 0.011 * rng()) * sign,
            y - 0.009 - 0.02 * a * rng(),
            -0.128 + 0.011 * a + 0.005 * rng(),
          ),
          0.00049 + rng() * 0.00062,
          col(0xab9d84, 0.086 + 0.9 * rng() ** 2.2),
          0.003 + rng() * 0.002,
        )
      }
    tag('head')
    for (let i = 0; i <= 37; i++) {
      const a = (PI * i) / 37
      b.egg(
        0.135 * cos(a),
        1.398 - 0.184 * sin(a),
        -0.037 - 0.125 * sin(a),
        0.0086,
        0.0087,
        0.0086,
        i % 5 === 0 ? 0xc48842 : 0x552d19,
      )
    }
    tag('chest')
  }
  tag('head')
  b.frame()
}
// Build a modelled villager and bind it to the skeleton.
export function rigged(b, yaw = 0) {
  const tags = b.rig
  b.rig = null
  const g = b.build()
  if (yaw) g.rotateY(-yaw)
  return bind(g, tags)
}

export function costume(k) {
  const b = new Batch(),
    seed = 0.62 * k + 0.35
  citizen(b, 0, 0, 0, seed, 1, tailors[k][1], null, tailors[k][0], k)
  return rigged(b, seed)
}

import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { v, clamp, mix, smooth, dice } from './geometry.js'

// The mirror texture also contains the sky and streets outside the water.
// Project just the water's corners through Reflector's texture matrix. Crop
// the clip volume and viewport together, leaving all texels in their original
// positions. When the eye straddles the plane's extents, expand any edge
// crossed behind the eye rather than dividing by a non-positive w.
function reflectionWindow(water, w, h, lake) {
  const matrix = water.material.uniforms.textureMatrix.value
  const target = water.getRenderTarget()
  const corners = Array.from({ length: 4 }, () => new T.Vector4())
  const viewport = new T.Vector4()
  const crop = new T.Matrix4()
  // Maximum slope displacement in waterShader, plus bilinear filter support.
  const padX = lake ? 0.071 : 0.027,
    padY = lake ? 0.18 : 0.067
  return (renderer, scene, camera) => {
    let l = 1,
      b = 1,
      r = 0,
      t = 0
    for (let i = 0; i < 4; i++) {
      const p = corners[i]
        .set((i & 1 ? 0.5 : -0.5) * w, (i & 2 ? 0.5 : -0.5) * h, 0, 1)
        .applyMatrix4(matrix)
      if (p.w > 0) {
        l = Math.min(l, p.x / p.w)
        b = Math.min(b, p.y / p.w)
        r = Math.max(r, p.x / p.w)
        t = Math.max(t, p.y / p.w)
      }
    }
    for (const p of corners)
      if (p.w <= 0) {
        if (p.x < l * p.w) l = 0
        if (p.x > r * p.w) r = 1
        if (p.y < b * p.w) b = 0
        if (p.y > t * p.w) t = 1
      }
    const x = Math.floor(clamp(l - padX) * target.width)
    const y = Math.floor(clamp(b - padY) * target.height)
    const dx = Math.ceil(clamp(r + padX) * target.width) - x
    const dy = Math.ceil(clamp(t + padY) * target.height) - y
    if (dx <= 0 || dy <= 0 || (dx === target.width && dy === target.height)) return
    crop.set(
      target.width / dx,
      0,
      0,
      (target.width - 2 * x - dx) / dx,
      0,
      target.height / dy,
      0,
      (target.height - 2 * y - dy) / dy,
      0,
      0,
      1,
      0,
      0,
      0,
      0,
      1,
    )
    camera.projectionMatrix.premultiply(crop)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    renderer.state.viewport(viewport.set(x, y, dx, dy))
  }
}

export function heavens(scene, tex, renderer, clock, world) {
  const sun = new T.DirectionalLight(),
    hemi = new T.HemisphereLight(),
    fog = (scene.fog = new T.FogExp2(0xffdfbf, 0.009))
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -63, right: 63, bottom: -58, top: 58, near: 12, far: 208 })
  const shadowSide = () => Math.min(world.maximum ? 6144 : 4096, renderer.capabilities.maxTextureSize)
  const res = shadowSide()
  sun.shadow.mapSize.set(res, res)
  // Keep the packed colour attachment for ordinary three.js materials. The
  // city's PBR shaders also sample the same pass with hardware depth compares.
  const depth = new T.DepthTexture(res, res, T.UnsignedIntType)
  depth.magFilter = depth.minFilter = T.LinearFilter
  depth.compareFunction = T.LessEqualCompare
  sun.shadow.map = new T.WebGLRenderTarget(res, res, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthTexture: depth,
  })
  sun.shadow.camera.updateProjectionMatrix()
  tex.sunDepth = depth
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.000086
  sun.target.position.set(-4, 1, 9)
  scene.add(sun, sun.target, hemi)
  const dir = v(),
    tone = new T.Color(),
    fogColor = new T.Color(),
    night = { value: 0 }
  tex.airLight = { sun: { value: dir }, tint: { value: tone } }
  const glass = {
    sunRay: { value: dir },
    sunTint: { value: tone },
    skyTone: { value: fogColor },
    dusk: night,
    seconds: clock,
    vessel: { value: new T.Vector3() },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(400, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...glass, clouds: { value: tex.sky } },
      vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.99998;}`,
      fragmentShader: `uniform sampler2D clouds;
 uniform float seconds,dusk;uniform vec3 sunRay,sunTint,skyTone;varying vec3 ray;
 void main(){
 vec3 p=normalize(ray);
 float ang=atan(p.z,p.x)-atan(sunRay.z,sunRay.x);
 vec2 st=vec2(ang*.159155+.6+.00004*seconds,.5+asin(max(0.,p.y))*.3183);
 vec3 c=texture2D(clouds,st).rgb;
 float h=clamp(p.y,0.,1.),dotSun=max(dot(p,sunRay),0.);
 float f=smoothstep(.0,.3,h);
 c=mix(skyTone,c*vec3(.92,1.09,1.27)*1.18*(1.-.95*dusk)+.012,f);
 c=mix(c,skyTone*(.28+.58*dotSun)+c*.48,3.3*dusk*(1.-dusk)*(1.-smoothstep(.2,.7,h)));
 c+=sunTint*(pow(dotSun,6.)*.42+pow(dotSun,98.)*.68+pow(dotSun,1400.)*2.+18.*smoothstep(.99991,.99997,dotSun));
 vec2 star=vec2(atan(p.z,p.x)*312.,asin(p.y)*312.);
 float lum=fract(sin(dot(floor(star),vec2(127.,311.)))*437.61);
 c+=dusk*smoothstep(.15,.5,h)*step(.991,lum)*max(0.,1.-length(fract(star)-.5)*7.);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 9
  scene.add(sky)
  const vertex = Reflector.ReflectorShader.vertexShader.replace(
    'void main() {',
    'varying vec3 at; void main(){ at=(modelMatrix*vec4(position,1.)).xyz;',
  )
  const waterShader = {
    uniforms: Reflector.ReflectorShader.uniforms,
    vertexShader: vertex,
    fragmentShader: `uniform sampler2D tDiffuse,slope;uniform vec3 sunRay,sunTint,skyTone,vessel;uniform float seconds,dusk;
 varying vec4 vUv;varying vec3 at;
 void main(){
 vec3 eye=normalize(cameraPosition-at);float d=length(cameraPosition-at);
 vec2 p=at.xz*vec2(.20,.57);float t=seconds*.018;
 vec2 n=texture2D(slope,p*.42+t).xy+texture2D(slope,p.yx*.77-t*.8).yx-1.;
 n+=vec2(sin(p.y*14.+2.2*sin(p.x*3.4+p.y*6.3+seconds*.47)-seconds*1.8),cos(p.y*11.3+p.x*1.91+seconds*1.33+2.1*sin(p.x*4.6-seconds*1.1)))*.154;
 n+=.46*(texture2D(slope,p.yx*vec2(.37,.24)-t).xy-.5);
 n+=.23*(texture2D(slope,p*.12-vec2(t,.1*t)).xy-.5);
 n+=vec2(sin(p.x*5.3+t*32.+3.*p.y),cos(p.y*4.1+t*20.+p.x))*.09;
 n*=mix(.31,.055,smoothstep(2.,49.,d))*(at.z>50.?1.72:.58);
 // Short capillary waves cross the wind swell. Keep their highlights
 // confined to the near field where the screen can resolve them.
 float nearby=1.-smoothstep(4.,23.,d);
 n+=nearby*.074*(texture2D(slope,at.xz*vec2(1.27,1.69)-t*vec2(.7,1.85)).xy-.5);
 if(at.z>50.) {
   vec2 delta=at.xz-vessel.xy;
   vec2 bow=delta+vec2(0.,3.51);
   float dist=length(bow);
   float crest=sin(dist*11.9-seconds*4.35+sin(delta.x*2.1));
   float ring=(1.-smoothstep(.26,4.95,dist))*(.018+.045*vessel.z);
   n+=bow/max(.01,dist)*ring*crest;
 }
 vec3 normal=normalize(vec3(n.x,1.,n.y));
 float fr=pow(clamp(1.-dot(eye,normal),0.,1.),3.);
 vec2 coord=vUv.xy/vUv.w; vec2 dx=n*vec2(.064,.18);
 vec3 reflection=texture2D(tDiffuse,clamp(coord+dx,.002,.998)).rgb;
 vec3 base=vec3(.028,.155,.15)*(1.-.87*dusk)*(.72+n.x*1.7);
 vec3 c=mix(base,reflection*vec3(.81,.95,.91),.29+.56*fr);
 float spec=pow(max(0.,dot(reflect(-eye,normal),sunRay)),650.);
 c+=spec*sunTint*7.;
 c+=vec3(.077,.067,.046)*max(0.,n.y)*max(0.,n.y*6.)*(1.-dusk);
 c+=sunTint*pow(max(0.,dot(reflect(-eye,normal),sunRay)),76.)*.22;
 c=mix(c,skyTone,smoothstep(55.,210.,d));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  }
  const waters = [],
    bounds = [],
    frustum = new T.Frustum(),
    clipBox = new T.Box3(v(-1, -1, -1), v(1, 1, 1)),
    viewBox = new T.Box3(),
    vp = new T.Matrix4()
  function cull(camera) {
    frustum.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    // The lake is wide enough to straddle both side planes from behind
    // the player. Test the frustum against the water's axes as well.
    viewBox
      .copy(clipBox)
      .applyMatrix4(vp.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse))
    const { x, y, z } = camera.position
    const enclosed = x < -38 && z > 17 && z < 39 && y < 7.2
    for (let i = 0; i < waters.length; i++) {
      const visible = waters[i].userData.court ? enclosed || y >= 7.2 : !enclosed
      const show = visible && viewBox.intersectsBox(bounds[i]) && frustum.intersectsBox(bounds[i])
      if (show && !waters[i].visible) waters[i].forceUpdate = true
      waters[i].visible = show
    }
  }
  for (const [z, w, h, x = 0, y = -0.49] of [
    [0, 29.26, 29.26],
    [137, 390, 172],
    [28, 2.643, 2.643, -50, 0.167],
  ]) {
    const court = w < 3
    const water = new Reflector(new T.PlaneGeometry(w, h), {
      textureWidth: court ? 512 : 1280,
      textureHeight: court ? 512 : 768,
      shader: waterShader,
      multisample: 0,
    })
    Object.assign(water.material.uniforms, glass, { slope: { value: tex.weave } })
    water.rotation.x = -Math.PI / 2
    water.position.set(x, y, z)
    water.userData.court = court
    const visibility = []
    const render = water.onBeforeRender
    const crop = reflectionWindow(water, w, h, z > 50)
    let last = -100,
      previous = new T.Matrix4()
    water.onBeforeRender = function (r, s, c) {
      if (c.userData.mirror) return
      const dt = clock.value - last
      const target = water.getRenderTarget()
      const scale = world.maximum ? 2 : 1
      const width = (court ? 512 : 1280) * scale
      if (target.width !== width) {
        target.setSize(width, (court ? 512 : 768) * scale)
        water.forceUpdate = true
      }
      if (!world.maximum && !water.forceUpdate && dt > 0) {
        // The pool only occupies a thin strip beyond the market gate at street level.
        // Keep its ripple shader live and reuse the projected reflection between updates.
        if (z === 0 && c.position.z > 31 && c.position.y < 2.9 && dt < 0.115) return
        if (court && dt < 0.05) return
        if (dt < 0.06 && c.matrixWorld.equals(previous)) return
        if (dt < 0.027 && (z === 0 ? Math.abs(c.position.z) > 25 : Math.abs(c.position.z - 51) > 12))
          return
      }
      water.forceUpdate = false
      previous.copy(c.matrixWorld)
      last = clock.value
      for (let i = 0; i < waters.length; ++i) {
        visibility[i] = waters[i].visible
        if (waters[i] !== water) waters[i].visible = false
      }
      water.camera.userData.mirror = true
      const prepare = s.onBeforeRender
      s.onBeforeRender = crop
      try {
        render.call(this, r, s, c)
      } finally {
        s.onBeforeRender = prepare
        for (let i = 0; i < waters.length; ++i) waters[i].visible = visibility[i]
      }
    }
    bounds.push(new T.Box3(v(x - w / 2, y - 0.05, z - h / 2), v(x + w / 2, y + 0.05, z + h / 2)))
    scene.add(water)
    waters.push(water)
  }
  const colors = [
    [0, 0xffba71, 3.68, 0xffecd5, 0xffbd84, 1.61, 0xffce91, 0.0115],
    [0.31, 0xffe3b2, 3.9, 0xe4efff, 0xffbb91, 1.51, 0xffe9d2, 0.0078],
    [0.56, 0xffdeb0, 4.4, 0xe1ebfa, 0xffbd91, 1.44, 0xffe4c8, 0.0085],
    [0.79, 0xffab59, 2.95, 0xfbd5cd, 0xf59c7a, 1.11, 0xffaf6a, 0.0103],
    [0.87, 0xff8144, 1.25, 0x99acfa, 0xaa6559, 1.21, 0x99749b, 0.0103],
    [1, 0x95b6ff, 0.64, 0x95afff, 0xa37a6b, 0.52, 0x333e5e, 0.0115],
  ]
  let prev = -100
  const tempColor = new T.Color()
  function light(hour, force = false) {
    const boat = world.boats[0].position
    glass.vessel.value.set(
      boat.x,
      boat.z,
      world.journey >= 1 || world.preview ? 0 : clamp(world.pull || 0),
    )
    let i = 1
    while (hour > colors[i][0] && i < colors.length - 1) i++
    const a = colors[i - 1],
      b = colors[i],
      f = smooth(a[0], b[0], hour)
    const color = (c, k) => c.set(a[k]).lerp(tempColor.set(b[k]), f)
    const dark = (night.value = smooth(0.724, 0.955, hour))
    const angle = hour * 3.6 + 0.42
    const setting = smooth(0.585, 0.78, hour)
    dir
      .set(
        mix(Math.cos(angle) * (0.147 + 0.853 * smooth(0.03, 0.23, hour)), -0.587, setting),
        0.072 +
          0.223 * smooth(0.06, 0.24, hour) +
          0.91 * Math.sin(Math.min(1, hour / 0.86) * Math.PI) -
          0.234 * setting +
          0.39 * smooth(0.85, 0.97, hour),
        -0.48 - 0.2 * Math.sin(angle) - 0.54 * setting,
      )
      .normalize()
    sun.position.copy(dir).multiplyScalar(106).add(sun.target.position)
    color(sun.color, 1)
    sun.intensity = mix(a[2], b[2], f)
    color(hemi.color, 3)
    color(hemi.groundColor, 4)
    hemi.intensity = mix(a[5], b[5], f)
    color(fogColor, 6)
    fogColor.multiplyScalar(1.17)
    fog.color.copy(fogColor)
    fog.density = mix(a[7], b[7], f)
    tone.copy(sun.color).multiplyScalar((1 - dark) * 2)
    renderer.toneMappingExposure = 1.12 + 0.19 * dark
    const side = shadowSide()
    if (sun.shadow.map.width !== side) {
      sun.shadow.mapSize.setScalar(side)
      sun.shadow.map.setSize(side, side)
      force = true
    }
    if (world.maximum || force || clock.value - prev > 0.11) {
      renderer.shadowMap.needsUpdate = true
      prev = clock.value
    }
    for (const w of waters) if (force) w.forceUpdate = true
  }
  return { light, night, waters, sun, cull }
}

export function air(scene, clock, night) {
  const r = dice(328),
    p = new Float32Array(3 * 2300)
  for (let i = 0; i < p.length; i += 3) {
    p[i] = r() * 93 - 46
    p[i + 1] = r() * 12
    p[i + 2] = r() * 110 - 48
  }
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.BufferAttribute(p, 3))
  const motes = new T.Points(
    dust,
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: { time: clock, dark: night, scale: { value: 1 } },
      vertexShader: `uniform float time,scale;varying float a;
 void main(){vec3 q=position;q.x+=2.*sin(time*.38+q.y);q.z+=sin(time*.4+q.x);q.y+=.47*cos(time*.93+q.z);
 vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;a=(1.-smoothstep(1.,12.,-v.z))*.68;
 gl_PointSize=clamp(11.*scale/max(.002,-v.z),1.,9.*scale);}`,
      fragmentShader: `uniform float dark; varying float a;void main(){gl_FragColor=vec4(1.,.82,.53,a*(1.-.76*dark)*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`,
    }),
  )
  scene.add(motes)
  const wings = new Float32Array(18 * 42),
    geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(wings, 3))
  const swifts = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x493528, side: T.DoubleSide }))
  swifts.frustumCulled = false
  scene.add(swifts)
  return (t, height) => {
    motes.material.uniforms.scale.value = height / 1100
    for (let j = 0; j < 42; j++) {
      const u = j * 27 + 0.21 * t,
        a = j % 3,
        r = 12 + (j % 12),
        x = (a - 1) * 21 + Math.sin(u) * r,
        y = 10 + Math.cos(u) * 1.8 + (j % 11),
        z = -15 + Math.cos(u) * r + a * 29
      const dx = Math.cos(u) * 0.12,
        dz = -Math.sin(u) * 0.12
      for (let k = 0; k < 2; k++) {
        const d = k ? 1 : -1
        wings.set(
          [
            x + dx,
            y,
            z + dz,
            x + dz * 2.1 * d,
            y + 0.103 * Math.sin(t * 14 + j),
            z - dx * 2.1 * d,
            x - dx,
            y - 0.05,
            z - dz,
          ],
          j * 18 + k * 9,
        )
      }
    }
    geo.attributes.position.needsUpdate = true
  }
}

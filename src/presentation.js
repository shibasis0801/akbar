import * as T from 'three'

// The browser may sample just four of sixteen native pixels on a 1080p
// display. Resolve the footprint of the screen pixel before compositing.
// Keep the city's existing ACES and sRGB passes, including unlit materials.
export function presentation(renderer) {
  const post = new T.Scene()
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  let frame = null
  const source = { value: null }
  const pitch = { value: 1 }
  const display = new T.ShaderMaterial({
    uniforms: { source, pitch },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D source;
      uniform float pitch;
      vec3 radiance(vec2 offset){
        vec3 rgb=texture2D(source,st+offset).rgb;
        return rgb*rgb;
      }
      void main(){
        vec2 u=vec2(.25)*min(pitch,6.)/vec2(textureSize(source,0));
        vec2 v=vec2(-u.x,u.y);
        vec3 mean=.25*(radiance(u)+radiance(-u)+radiance(v)+radiance(-v));
        float coverage=.89*smoothstep(1.2,3.6,pitch);
        gl_FragColor=vec4(sqrt(mix(radiance(vec2(0.)),mean,coverage)),1.);
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), display)
  quad.frustumCulled = false
  post.add(quad)
  function resize(active, w, h) {
    pitch.value = active ? w / Math.max(1, innerWidth * devicePixelRatio) : 1
    if (frame && (pitch.value <= 1.2 || frame.width !== w || frame.height !== h)) {
      frame.dispose()
      frame = source.value = null
    }
    if (pitch.value > 1.2 && !frame) {
      // This is a display surface. Three r180 uses its XR output flag to
      // retain the canvas ACES curve and sRGB conversion on an FBO. RGBA8
      // avoids a second sRGB encode. No XR session or extra view is used.
      frame = new T.WebGLRenderTarget(w, h, {
        internalFormat: 'RGBA8',
        colorSpace: renderer.outputColorSpace,
        depthBuffer: true,
        stencilBuffer: false,
      })
      frame.isXRRenderTarget = true
      source.value = frame.texture
    }
  }
  function draw(scene, camera) {
    if (!frame) return renderer.render(scene, camera)
    // Render straight into the sampled surface. A framebuffer copy at
    // 7680 x 4320 moved another 126.6 MiB through memory every frame.
    renderer.setRenderTarget(frame)
    try {
      renderer.render(scene, camera)
      const gl = renderer.getContext()
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT])
    } finally {
      renderer.setRenderTarget(null)
    }
    const reset = renderer.info.autoReset
    const clear = renderer.autoClear
    renderer.autoClear = renderer.info.autoReset = false
    try {
      renderer.render(post, lens)
    } finally {
      renderer.autoClear = clear
      renderer.info.autoReset = reset
    }
  }
  return { resize, draw, warm: () => renderer.compileAsync(post, lens) }
}

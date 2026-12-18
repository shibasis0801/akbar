import * as T from 'three'

// The browser may sample just four of sixteen native pixels on a 1080p
// display. Resolve the footprint of the screen pixel before compositing.
// Keep the city's existing ACES and sRGB passes, including unlit materials.
export function presentation(renderer) {
  const post = new T.Scene()
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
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
        vec2 u=vec2(.28,.28)*min(pitch,6.)/vec2(textureSize(source,0));
        vec2 v=vec2(-u.x,u.y);
        vec3 mean=.25*(radiance(u)+radiance(-u)+radiance(v)+radiance(-v));
        float coverage=.83*smoothstep(1.2,3.6,pitch);
        gl_FragColor=vec4(sqrt(mix(radiance(vec2(0.)),mean,coverage)),1.);
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), display)
  quad.frustumCulled = false
  post.add(quad)
  function resize(active, w, h) {
    pitch.value = active ? w / Math.max(1, innerWidth * devicePixelRatio) : 1
    const image = source.value?.image
    if (image && (pitch.value <= 1.2 || image.width !== w || image.height !== h)) {
      source.value.dispose()
      source.value = null
    }
    if (pitch.value > 1.2 && !source.value) {
      const frame = new T.FramebufferTexture(w, h)
      frame.minFilter = frame.magFilter = T.LinearFilter
      source.value = frame
    }
  }
  function resolve() {
    if (!source.value) return
    renderer.copyFramebufferToTexture(source.value)
    const reset = renderer.info.autoReset
    renderer.info.autoReset = false
    try {
      renderer.render(post, lens)
    } finally {
      renderer.info.autoReset = reset
    }
  }
  return { resize, resolve, warm: () => renderer.compileAsync(post, lens) }
}

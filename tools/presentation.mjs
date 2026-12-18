// Verify Three's display-target semantics against a direct canvas render.
// The interiors of the swatches are constant, so the resolve must preserve
// both the ACES curve and sRGB conversion through resizes and photo mode.
import { strict as assert } from 'node:assert'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const program = await build({
  write: false,
  bundle: true,
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import * as T from 'three'
      import { presentation } from './src/presentation.js'
      const renderer = new T.WebGLRenderer()
      const camera = new T.OrthographicCamera(-1,1,1,-1,0,1)
      const scene = new T.Scene()
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.17
      const display = presentation(renderer)
      const material = new T.ShaderMaterial({
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: [
          'void main(){',
          'vec2 tile=floor(gl_FragCoord.xy/8.);',
          'vec3 rgb=fract(vec3(.022,.078,.04)*tile.y+vec3(.77,.232,.01)*tile.x);',
          'gl_FragColor=vec4(rgb*exp2(mod(tile.y,12.)-6.),1.);',
          '#include <tonemapping_fragment>',
          '#include <colorspace_fragment>',
          '}'
        ].join('\\n')
      })
      scene.add(new T.Mesh(new T.PlaneGeometry(2,2), material))
      const gl = renderer.getContext()
      const sample = (active, width) => {
        const height=width/2
        renderer.setSize(width,height,false)
        display.resize(active,width,height)
        display.draw(scene,camera)
        const data=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
        if (gl.getError() || gl.isContextLost() || renderer.getRenderTarget() || !renderer.autoClear)
          throw Error('Display state or readback failed')
        const result=[]
        for(let y=4;y<height;y+=8) for(let x=4;x<width;x+=8){
          const i=4*(y*width+x)
          result.push(...data.subarray(i,i+3))
        }
        return result
      }
      window.check = toneMapped => {
        material.toneMapped=toneMapped
        material.needsUpdate=true
        let max=0, count=0, peak=0
        for(const width of [512,256,512]){
          const direct=sample(false,width)
          const resolved=sample(true,width)
          const photo=sample(false,width)
          for(let i=0;i<direct.length;i++){
            max=Math.max(max,Math.abs(direct[i]-resolved[i]),Math.abs(direct[i]-photo[i]))
            peak=Math.max(peak,direct[i])
            count++
          }
        }
        return { count, max, peak, textures:renderer.info.memory.textures }
      }
    `,
  },
})
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 128, height: 64 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  await page.addScriptTag({ content: program.outputFiles[0].text })
  for (const mapped of [true, false]) {
    const result = await page.evaluate((flag) => window.check(flag), mapped)
    assert.deepEqual(errors, [])
    console.log(mapped ? 'ACES' : 'Unlit', result)
    assert.ok(result.peak > 230 && result.max <= 1 && result.textures === 0)
  }
} finally {
  await browser.close()
}

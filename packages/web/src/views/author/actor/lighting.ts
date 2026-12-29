import * as T from 'three'

// Sample the linear orthographic depth in opposing pairs. A sloping panel has
// opposite depth differences, a fold has two positive ones. Limit the pass to
// the character's part of the frame, even on ultrawide displays.
export function lighting(renderer: T.WebGLRenderer) {
  const rt = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const amount = new T.Vector2()
  const head = new T.Vector3()
  const material = new T.ShaderMaterial({
    uniforms: {
      beauty: { value: rt.texture },
      depthImage: { value: rt.depthTexture },
      size: { value: amount },
      head: { value: head },
    },
    vertexShader: `
   varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
    fragmentShader: `
   uniform sampler2D beauty, depthImage;
   uniform vec2 size;
   uniform vec3 head;
   varying vec2 st;
   float tap(vec2 v,float z,float dist){
    float d=z-57.9*texture2D(depthImage,v).x;
    return d*inversesqrt(dist*dist+d*d+.0001)*(1.-smoothstep(.34,1.2,abs(d)));
   }
   void main(){
     vec4 color=texture2D(beauty,st);
     if(color.a<.01)discard;
     float z=57.9*texture2D(depthImage,st).x;
     vec2 p=(st-head.xy)/size;
     float mask=smoothstep(.81,1.03,length(vec2(p.x*.76,(p.y-.228)*.84)));
     if(mask<.001){gl_FragColor=color;return;}
     float shadow=0.;
     vec2 ray=vec2(.866,.5);
     for(int i=0;i<12;i++){
      float radius=.022+float(i*i)*.00225;
      vec2 uvStep=radius*ray*size;
      float blocked=tap(st+uvStep,z,radius)+tap(st-uvStep,z,radius);
      shadow+=max(0.,blocked-.09);
      ray=mat2(.362,.932,-.932,.362)*ray;
     }
     color.rgb*=1.-vec3(.93,1.02,1.09)*min(.33,shadow*.047)*mask;
     gl_FragColor=color;
   }`,
    depthTest: false,
    depthWrite: false,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  screen.frustumCulled = false
  const post = new T.Scene()
  post.add(screen)
  return {
    render(
      scene: T.Scene,
      camera: T.OrthographicCamera,
      scale: number,
      x: number,
      w: number,
      h: number,
      skull: T.Object3D,
    ) {
      // Rendering offscreen also lets the lens rims, hair and laces share MSAA.
      const dpr = renderer.getPixelRatio()
      rt.setSize(Math.floor(w * dpr), Math.floor(h * dpr))
      amount.set(scale / w, scale / h)
      skull.getWorldPosition(head).project(camera).multiplyScalar(0.5).addScalar(0.5)
      const left = Math.max(0, Math.floor(x - scale * 3.32)),
        right = Math.min(w, Math.ceil(x + scale * 3.32))
      rt.scissor.set(left * dpr, 0, (right - left) * dpr, h * dpr)
      rt.scissorTest = true
      renderer.setRenderTarget(rt)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.clear()
      renderer.setScissor(left, 0, right - left, h)
      renderer.setScissorTest(true)
      renderer.render(post, camera)
      renderer.setScissorTest(false)
    },
    dispose() {
      rt.dispose()
      screen.geometry.dispose()
      material.dispose()
    },
  }
}

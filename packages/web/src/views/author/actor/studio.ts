import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type P = [number, number, number]
export const V = (p: P) => new T.Vector3(...p)
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function mesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new T.Mesh(geometry, material)
  parent.add(m)
  m.position.set(x, y, z)
  return m
}
export function curve(p: T.Object3D, paint: T.Material, r: number, path: P[], closed = false) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(path.map(V), closed),
      Math.max(16, path.length * 2),
      r,
      8,
      closed,
    ),
    paint,
  )
}

// The softbox rig stays in camera space. Cloth repeats along the tailored panels,
// independently of the pose. The four nearby occluders move with the skeleton.
export function workshop() {
  const sphere = new T.SphereGeometry(1, 28, 20)
  const shadows = Array.from({ length: 4 }, () => new T.Vector4())
  const paints = new Map<string, T.ShaderMaterial>()
  function paint(color: string, kind = 0) {
    const id = color + kind
    if (!paints.has(id)) {
      const mat = new T.ShaderMaterial({
        uniforms: {
          base: { value: new T.Color(color).convertLinearToSRGB() },
          shade: { value: shadows },
        },
        defines: { MODE: kind },
        vertexShader: `
     varying vec3 n, point;
     varying vec2 st;
     void main(){
      st=uv;
      n=normalMatrix*normal;
      point=(modelViewMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*vec4(point,1.);
     }`,
        fragmentShader: `
     uniform vec3 base;
     uniform vec4 shade[4];
     varying vec3 n,point;
     varying vec2 st;
     float band(float q,float w,float blur){
      return 1.-smoothstep(w-blur,w+blur,abs(fract(q+.5)-.5));
     }
     float check(float t){
      float aa=min(.1,fwidth(t)*.5+.001);
      return .29*band(t,.214,aa)+.25*band(t-.31,.017,aa)+.16*band(t+.31,.014,aa)
       -.11*band(t-.09,.023,aa)-.10*band(t+.09,.023,aa);
     }
     void main(){
      vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
      float key=dot(N,normalize(vec3(-.56,.77,.69)));
      float light=.759+.289*key+.094*N.y;
      float rim=pow(1.-abs(N.z),3.)*(.52+.48*N.y);
      float ao=1.;
      for(int i=0;i<4;i++){
       vec3 d=shade[i].xyz-point;
       float l=max(.01,length(d));
       float s=clamp(dot(N,d/l)*.72+.28,0.,1.);
       ao*=1.-.57*s*min(1.,pow(shade[i].w/l,2.8));
      }
      vec3 c=base;
      float spec=pow(max(0.,dot(N,normalize(vec3(-.28,.53,.92)))),20.);
      vec3 highlight=vec3(1.,.86,.75)*rim*.31+vec3(.10,.082,.07)*spec;
      #if MODE==1 || MODE==2
       vec2 grid=st;
       float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5;
       #if MODE==1
        c=mix(c,vec3(.12,.1,.15),clamp(check(grid.x)+check(grid.y),0.,.82));
       #else
        c+=.049*band(st.x,.005,.003);
       #endif
       c+=grain*.029;
       highlight*=.39;
      #elif MODE==3
       light=.853+.221*key+.072*N.y;
       c=mix(vec3(1.,.45,.30),c,clamp(.80+.28*key,0.,1.));
       highlight*=.79;
      #elif MODE==4
       float stripe=smoothstep(.79,.93,cos(N.y*11.+N.x*3.5));
       light=.74+.32*N.y+.162*key;
       highlight+=vec3(.4)*stripe+vec3(.18)*rim;
      #endif
      vec3 lit=c*vec3(light+.042, light,light-.018)*mix(vec3(.13,0.,0.),vec3(1.),ao)+highlight;
      gl_FragColor=vec4(clamp(lit,0.,1.),1.);
     }`,
      })
      paints.set(id, mat)
    }
    return paints.get(id)!
  }
  function oval(
    parent: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
  ) {
    const a = mesh(parent, sphere, m, x, y, z)
    a.scale.set(w, h, d)
    return a
  }
  function block(
    parent: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
  ) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z)
  }
  const skin = paint('#ffd6b9', 3),
    cloth = paint('#f7e9d6', 1),
    denim = paint('#49404a', 2)
  const ink = paint('#25202a'),
    ivory = paint('#fff1df'),
    silver = paint('#b8adb0', 4)
  return { paint, oval, block, skin, cloth, denim, ink, ivory, silver, shadows }
}
export type Shop = ReturnType<typeof workshop>

// Parametric patches, with a duplicated seam for the garment UVs.
export function patch(width: number, height: number) {
  const g = new T.BufferGeometry()
  const count = (width + 1) * (height + 1)
  const pos = new T.BufferAttribute(new Float32Array(3 * count), 3)
  const uv = new T.BufferAttribute(new Float32Array(2 * count), 2)
  const index: number[] = []
  for (let row = 0; row <= height; row++) {
    for (let col = 0; col <= width; col++) {
      const i = row * (width + 1) + col
      uv.setXY(i, col / width, row / height)
      if (row < height && col < width)
        index.push(i, i + 1, i + width + 1, i + 1, i + width + 2, i + width + 1)
    }
  }
  g.setAttribute('position', pos)
  g.setAttribute('uv', uv)
  g.setIndex(index)
  return { g, pos, uv }
}

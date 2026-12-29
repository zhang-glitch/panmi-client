import * as T from 'three'
import { curve, group, mesh, patch, type P, type Shop } from './studio'

// Landmarks are in the 1254px portrait atlas. Shape the cheek, brow, orbital
// sockets, nose and separate hair mass before projecting the baked albedo.
const unit = 0.00206
const bell = (x: number, y: number) => Math.exp(-x * x - y * y)
function depth(x: number, y: number) {
  const a = Math.abs(x)
  const socket = bell((a - 165) / 88, (y - 832) / 82)
  const nose = 56 * bell(x / 46, (y - 925) / 51) + 25 * bell(x / 26, (y - 852) / 80)
  const z = 353 * Math.sqrt(Math.max(0.018, 1 - (x / 365) ** 2 - ((y - 749) / 448) ** 2))
  const cheeks = 42 * bell((a - 192) / 105, (y - 924) / 90)
  const jaw = 31 * bell(x / 185, (y - 1040) / 145)
  const ear = 32 * bell((a - 351) / 51, (y - 946) / 98)
  const face = z + nose + cheeks + jaw + ear + 33 * socket
  const crown = 460 * Math.sqrt(Math.max(0.01, 1 - (x / 600) ** 2 - ((y - 568) / 541) ** 2))
  const bangs = 1 / (1 + Math.exp((y - 663 - Math.pow(a / 19, 2) * 1.55) / 32))
  const ends = 1 / (1 + Math.exp((y - 844) / 18))
  const weight = bangs * ends
  return face + weight * (Math.max(face, crown) - face + 10 * Math.sin((a - 0.35 * y) / 33))
}
export function portrait(shop: Shop, parent: T.Group, atlas: T.Texture) {
  const skull = group(parent)
  skull.scale.setScalar(1.235)
  const { g, pos } = patch(148, 148)
  for (let row = 0; row <= 148; row++) {
    for (let col = 0; col <= 148; col++) {
      const x = (1254 * col) / 148 - 635,
        y = 1254 * (1 - row / 148)
      pos.setXYZ(row * 149 + col, x * unit, (828 - y) * unit, depth(x, y) * unit)
    }
  }
  g.computeVertexNormals()
  const gaze = new T.Vector2()
  const blink = new T.Vector2()
  const smile = { value: 0 }
  const surface = new T.ShaderMaterial({
    uniforms: { atlas: { value: atlas }, smile, gaze: { value: gaze }, blink: { value: blink } },
    side: T.DoubleSide,
    vertexShader: `
   varying vec2 pixel;
   varying vec3 n;
   void main(){
    pixel=vec2(uv.x,1.-uv.y)*1254.;
    n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `
   uniform sampler2D atlas;
   uniform vec2 gaze,blink;
   uniform float smile;
   varying vec2 pixel;
   varying vec3 n;
   vec4 texel(vec2 p){return texture2D(atlas,vec2(p.x,1254.-p.y)/1254.);}
   void main(){
    // The smile and both irises come from the same painting. Keep the corners
    // of the mouth, eye sockets and lashes fixed while the gaze moves.
    vec2 sampleAt=pixel;
    vec2 lip=(pixel-vec2(636.,1004.))/vec2(81.,38.);
    sampleAt.y-=smile*5.*exp(-dot(lip,lip)*1.8);
    bool left=pixel.x<635.;
    float lid=left?blink.x:blink.y;
    float x=(left?456.-pixel.x:pixel.x-813.)/110.;
    float y=pixel.y;
    float upper=759.+56.*x*x;
    float lower=895.+3.*x-49.*pow(abs(x),4.);
    float inside=(1.-smoothstep(.72,1.,abs(x)))*smoothstep(upper+18.,upper+35.,y)
                 *(1.-smoothstep(lower-14.,lower,y));
    sampleAt-=vec2(12.,-6.)*gaze*inside;
    vec4 tint=texel(sampleAt);
    if(tint.a<.43) discard;
    vec3 c=tint.rgb;
    if(lid>.001 && abs(x)<1.28 && y>746. && y<913.){
      // The upper lash travels farther than the lower lid. Blend into the
      // existing blush at the edges, leaving brows and fringe untouched.
      float seam=861.-30.*x*x;
      float edge=mix(upper,seam,lid);
      float bottom=mix(lower+4.,seam,lid);
      float extent=1.-smoothstep(1.03,1.22,abs(x));
      float mask=extent*smoothstep(upper-10.,upper,y)*(1.-smoothstep(899.,911.,y));
      vec3 skin=mix(vec3(1.,.868,.78),vec3(.93,.684,.575),clamp(.25*abs(x)+(855.-y)/410.,0.,1.));
      skin-=vec3(.041,.08,.07)*exp(-pow(abs((y-edge+9.)/15.),2.));
      float cover=max(1.-smoothstep(edge-2.,edge+2.,y),smoothstep(bottom-2.,bottom+2.,y));
      c=mix(c,skin,mask*cover*smoothstep(0.,.14,lid));
      float width=mix(11.,6.,lid)*(1.-.49*x*x);
      float lash=1.-smoothstep(width-2.,width+2.,abs(y-edge-width));
      c=mix(c,vec3(.202,.102,.073),extent*lash*smoothstep(0.,.15,lid));
    }
    c*=.985+.043*dot(normalize(n),vec3(-.6,.6,.15));
    gl_FragColor=vec4(c,1.);
   }`,
  })
  mesh(skull, g, surface)
  // Back of the skull remains behind the ears at the full tracking angle.
  shop.oval(skull, shop.paint('#40231e'), 0, 0.302, -0.177, 0.715, 0.671, 0.597)
  shop.oval(skull, shop.skin, 0, -0.12, -0.084, 0.483, 0.535, 0.432)
  const lens = new T.MeshBasicMaterial({
    color: 0xc3cfff,
    transparent: true,
    opacity: 0.064,
    depthWrite: false,
    side: T.DoubleSide,
  })
  for (const side of [-1, 1]) {
    const rim = group(skull, side * 0.381, -0.003, 0.845)
    rim.rotation.y = 0.241 * side
    const pts: P[] = []
    const corner = (x: number) => Math.sign(x) * Math.abs(x) ** 0.648
    for (let i = 0; i < 52; i++) {
      const t = (i * Math.PI) / 26
      const y = corner(Math.sin(t))
      pts.push([0.337 * corner(Math.cos(t)) * (1 + 0.061 * y), 0.222 * y, 0])
    }
    curve(rim, shop.paint('#716771'), 0.017, pts, true)
    mesh(rim, new T.ShapeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)))), lens)
    shop.oval(rim, shop.silver, side * 0.339, 0.051, 0, 0.026, 0.033, 0.016)
    curve(skull, shop.silver, 0.014, [
      [side * 0.705, 0.022, 0.763],
      [side * 0.752, 0.027, 0.712],
      [side * 0.789, 0.004, 0.439],
      [side * 0.81, -0.102, 0.04],
    ])
    shop.oval(rim, shop.silver, -side * 0.334, -0.016, -0.038, 0.012, 0.033, 0.021)
  }
  curve(skull, shop.paint('#756973'), 0.015, [
    [-0.06, 0.024, 0.923],
    [0, 0.05, 0.928],
    [0.06, 0.024, 0.923],
  ])
  return { skull, gaze, blink, smile }
}

/**
 * Give the orc's breeches matte leather and clear the skin above the boot.
 * Run node scripts/orc/leather.mjs INPUT.glb OUTPUT.glb [proof-folder]
 *
 * The original atlas has 44 neighbouring props. Crop the two trouser islands
 * into a separate material and sample with KHR_texture_transform so no other
 * mesh, UV, texture or material ever needs re-encoding.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const [, , input, output, proof] = process.argv
if (!input || !output || resolve(input) === resolve(output)) {
  throw Error('Provide separate input and output GLB paths')
}
const source = await readFile(input)
assert.equal(source.toString('ascii', 0, 4), 'glTF')
const offset = 28 + source.readUInt32LE(12)
const model = JSON.parse(source.toString('utf8', 20, offset - 8))
const pants = model.nodes.find(n => n.name === '오크바지완_low')
const primitive = model.meshes[pants.mesh].primitives[0]
const materialName = 'Worn walnut leather'
const original = model.materials[primitive.material]
assert.ok(['equipment', materialName].includes(original.name))

function attribute(index) {
  const a = model.accessors[index]
  const view = model.bufferViews[a.bufferView]
  assert.ok(!view.byteStride && !a.sparse)
  const Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType]
  const components = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type]
  return new Type(source.buffer, source.byteOffset + offset + view.byteOffset + (a.byteOffset || 0), a.count * components)
}

const atlas = 2048
// Both original islands fit with space for a mip-safe gutter, even at v=1.
const left = 512, top = 656, width = 896, height = 1408
const scale = 23 / 16, w = width * scale, h = height * scale, size = w * h
const mask = new Uint8Array(size)
const position = new Float32Array(3 * size)

// Skin pokes through exactly two triangles between the cuff and boot. Ease
// just their shared edge 0.026 forward, including all coincident UV splits.
// Keep the original coordinates as the dye pattern's frame of reference
// so the operation is repeatable on the generated GLB.
function fitHem() {
  const points = attribute(primitive.attributes.POSITION)
  const dyeFrame = points.slice()
  for (const [x,y,z] of [[1.79904842,.37114537,9.12944508],[1.46038675,.63380164,8.85559177]]) {
    let found = 0
    for (let i=0; i<points.length; i+=3) {
      if (Math.abs(points[i]-x)>1e-6 || Math.abs(points[i+2]-z)>1e-6) continue
      const dy = points[i+1]-y
      assert.ok(Math.abs(dy)<1e-6 || Math.abs(dy-.026)<1e-6)
      dyeFrame[i+1]=y
      points[i+1]=dyeFrame[i+1]+.026
      found++
    }
    assert.equal(found,4,'Unexpected orc knee topology')
  }
  return dyeFrame
}
function rasterize(p) {
  const uv = attribute(primitive.attributes.TEXCOORD_0)
  const indices = attribute(primitive.indices)
  const u = i => (uv[2 * i] * atlas - left) * scale - .5
  const v = i => (uv[2 * i + 1] * atlas - top) * scale - .5
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k], b = indices[k + 1], c = indices[k + 2]
    const x0 = u(a), x1 = u(b), x2 = u(c), y0 = v(a), y1 = v(b), y2 = v(c)
    const xMin = Math.ceil(Math.min(x0,x1,x2)), xMax = Math.floor(Math.max(x0,x1,x2))
    const yMin = Math.ceil(Math.min(y0,y1,y2)), yMax = Math.floor(Math.max(y0,y1,y2))
    assert.ok(xMin > 1 && yMin > 1 && xMax < w - 2 && yMax < h - 2)
    const det = (x1-x0)*(y2-y0) - (y1-y0)*(x2-x0)
    if (Math.abs(det) < 1e-7) continue
    for (let y = yMin; y <= yMax; y++) for (let x = xMin; x <= xMax; x++) {
      const r = ((x-x0)*(y2-y0) - (y-y0)*(x2-x0))/det
      const s = ((y-y0)*(x1-x0) - (x-x0)*(y1-y0))/det
      if (r < 0 || s < 0 || r+s > 1) continue
      const i = y*w+x
      mask[i] = 1
      for (let j = 0; j < 3; j++) position[3*i+j] = p[3*a+j]*(1-r-s) + p[3*b+j]*r + p[3*c+j]*s
    }
  }
}
rasterize(fitHem())

// The shipped BGR TGA files use a bottom-left origin, DirectX normal Y.
async function tga(channel) {
  const file = new URL('../../public/models/orc/orc_texture/orc_02 - Default_'+channel+'.1001.tga',import.meta.url)
  const data = await readFile(file)
  assert.equal(data[2],2)
  assert.equal(data[16],24)
  assert.equal(data[17],0)
  assert.equal(data.readUInt16LE(12),atlas)
  assert.equal(data.readUInt16LE(14),atlas)
  const view = data.subarray(18+data[0],18+data[0]+atlas*atlas*3)
  return sharp(view,{raw:{width:atlas,height:atlas,channels:3}})
    .extract({left,top:0,width,height:atlas-top})
    .extend({top:height-atlas+top,extendWith:'copy'})
    .raw().toBuffer()
}
const dye = await tga('BaseColor')
const sculpt = await tga('Normal')

function hash(x,y,z) {
  let h = Math.imul(x,0x9e3779b1) ^ Math.imul(y,0x85ebca6b) ^ Math.imul(z,0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 16),0x7feb352d)
  h = Math.imul(h ^ (h >>> 15),0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const mix = (a,b,t) => a+(b-a)*t
const clamp = t => Math.min(1,Math.max(0,t))
const smooth = t => t*t*(3-2*t)
const fade = t => smooth(clamp(t))
const bell = t => Math.exp(-t*t)
function noise(x,y,z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const a = smooth(x-i), b = smooth(y-j)
  function plane(p) {
    return mix(mix(hash(i,j,p),hash(i+1,j,p),a),mix(hash(i,j+1,p),hash(i+1,j+1,p),a),b)
  }
  return mix(plane(k),plane(k+1),smooth(z-k))*2-1
}
// The valleys of an irregular cellular field model the fine, branching
// break in the grain. Avoid straight grid lines and uniform-sized pores.
function pebble(x,y) {
  const u = Math.floor(x), v = Math.floor(y)
  let a = 9, b = 9
  for (let i=u-1; i<=u+1; i++) for (let j=v-1; j<=v+1; j++) {
    const dx = x-i-.09-.82*hash(i,j,13), dy = y-j-.09-.82*hash(i,j,29)
    const d = dx*dx+dy*dy
    if (d<a) { b=a; a=d } else if(d<b) b=d
  }
  return fade((Math.sqrt(b)-Math.sqrt(a))/.38)-.52
}

const relief = new Float32Array(size)
const base = Buffer.alloc(size*3), normal = Buffer.alloc(size*3), packed = Buffer.alloc(size*3)
const byte = t => Math.round(Math.min(255, Math.max(0,t)))
// Intermittent scrapes in the nap. Endpoints are in the mesh's local frame,
// which keeps each scuff attached across the original chart boundaries.
function scrape(t, distance, width) {
  const d = distance / width
  return bell(t*t) * (bell(d) - .46*bell((d-.98)*1.53))
}
function paint(i) {
  const u = i%w, v = Math.floor(i/w)
  const x = position[3*i], y = position[3*i+1], z = position[3*i+2]
  const outer = Math.abs(x)
  const px = (u+.5)/scale-.5, py = height-.5-(v+.5)/scale
  const a = Math.floor(px), b = Math.floor(py)
  const j = (a+b*width)*3
  function read(map,c) {
    const p = j+c
    return mix(mix(map[p],map[p+3],px-a),mix(map[p+width*3],map[p+width*3+3],px-a),py-b)
  }
  // Convex edges of the existing folds pick up scuffs and a little polish.
  function bend(r) {
    if (!mask[i+r] || !mask[i-r] || !mask[i+w*r] || !mask[i-w*r]) return 0
    const d = Math.round(r/scale)*3
    return sculpt[j+d+2]-sculpt[j-d+2]+sculpt[j+width*d+1]-sculpt[j-width*d+1]
  }
  const curve = Math.tanh((bend(6)+.68*bend(16))/64)
  const ox = noise(4*x,4*y,4*z), oy = noise(5*x,5*y,5*z+16)
  const mottling = noise(2*x,2*y,2*z)*.8 + ox*.61 + noise(8*x,8*y,8*z)*.53
  const rubbed = noise(x*11+.83*ox,y*11+.83*oy,z*11) + .53*noise(x*23,y*23,z*23)
  const tiny = hash(u,v,93)-.5
  const fibers = noise(.48*u,.46*v,10)
  const wobble = noise(u*.11,v*.11,12)
  const grain = pebble(u*.226+.23*wobble,v*.274+.29*ox)
  const crepe = pebble(u*.089+.35*oy+.13*fibers,v*.132+.26*ox+.11*wobble)
  const pores = Math.max(0, tiny-.397)*8
  const hide = .74*grain + .47*crepe + .28*fibers + .2*tiny - .39*pores

  // The outseam winds forward from the belt then bends back at the knee.
  // Use positions instead of UVs so mirrored legs and island edges agree.
  const side = fade((outer-1.42)*1.7)
  const s = y - (.36+.27*bell((z-7.45)/1.27)-.22*fade(z-7.92)+.022*ox)
  const outseam = outer > 1.42
  const seam = outseam ? s : outer+.005*oy
  const join = outseam ? side : fade((-y-.54)*2.85)
  const groove = join*bell(seam/.024)
  const welt = join*bell((Math.abs(seam)-.047)/.033)
  const threadDistance = Math.abs(seam)-.096
  const phase = (z+.006*oy)*9.15 + (seam<0?.29:0)
  const step = phase-Math.floor(phase)-.5
  const hole = join*bell(threadDistance/.023)*bell((Math.abs(step)-.466)/.136)
  const stitch = join*bell((threadDistance+.012*step)/.012)*fade((.444-Math.abs(step))*7)
  const channel = join*bell(threadDistance/.027)
  const abrasion = join*bell(seam/.198)*(.9+.53*rubbed)
  const seamHeight = -1.9*groove+.89*welt-.32*channel+.89*stitch-.66*hole

  // Fine compression ridges above the bindings and below the waist, plus
  // irregular secondary folds following the underlying sculpted creases.
  const strain = z + .031*ox + .024*oy
  const gathers = 1.09*bell((z-8.37)/.63)+.56*bell((z-5.9)/.53)
  const tension = Math.sin(18*strain+2.3*x+1.8*y+1.26*noise(x,y,z))
  const undulation = (gathers+.077)*(.8*tension-.52*bell((tension+.89)/.25))
  const detail = .51*hide + .19*Math.tanh(1.56*rubbed) + .13*wobble
  const dx = x-1.96
  const dz = z+.006*ox+.003*hide
  const scratch = (.72+.36*hide+.4*wobble) * (
    fade(y-.27) * (scrape(dx/.32,dz-7.16+.42*dx+.57*dx*dx,.014)
      + .61*scrape((dx+.1)/.19,dz-7.22+.4*dx+.23*dx*dx,.008)
      + .47*scrape((x+1.38)/.31,dz-6.71-.48*(x+1.38),.011))
    + fade(-.18-y) * (.73*scrape((x+2.16)/.18,dz-7.4+.62*(x+2.16),.013)
      + .62*scrape((x-.84)/.31,dz-5.55-.22*(x-.84),.009)))
  relief[i] = detail + undulation + seamHeight - .57*scratch
  const wear = .54*curve+.23*mottling+.29*rubbed+.13*wobble+.31*hide+.17*undulation
  const scuff = fade((wear-.24)*1.4)
  const recess = fade((-wear-.32)*1.39)
  const value = 21*wear+11*scuff-7*recess+4*tiny+6*abrasion-24*groove+10*welt-13*channel+53*stitch-23*hole+56*scratch
  const red = read(dye,2), green = read(dye,1), blue = read(dye,0)
  base[3*i] = byte(.74*red+23+value)
  base[3*i+1] = byte(.72*green+.19*red+15+.83*value)
  base[3*i+2] = byte(.6*blue+.32*red+12+.67*value)
  const roughness = .764-.058*wear-.068*scuff+.041*recess+.043*fibers+.051*grain-.023*welt+.07*scratch
  packed[3*i] = 255
  packed[3*i+1] = byte(255*Math.min(.92,Math.max(.62,roughness)))
  normal[3*i] = byte(read(sculpt,2))
  normal[3*i+1] = byte(255-read(sculpt,1))
  normal[3*i+2] = byte(read(sculpt,0))
}
for (let i=0;i<size;i++) if (mask[i]) paint(i)

// Preserve the baked broad form and add the leather slopes in tangent space.
// glTF V increases down the atlas while the tangent's Y axis points up.
for (let i=0;i<size;i++) if (mask[i]) {
  const j = 3*i
  const z = Math.max(24,normal[j+2]-127.5)
  const get = k => mask[k] ? relief[k] : relief[i]
  const x = 1.08*(normal[j]-127.5)/z + (get(i-1)-get(i+1))*.5
  const y = 1.08*(normal[j+1]-127.5)/z + (get(i+w)-get(i-w))*.5
  const length = 127.5/Math.hypot(x,y,1)
  normal[j] = byte(127.5+x*length)
  normal[j+1] = byte(127.5+y*length)
  normal[j+2] = byte(127.5+length)
}

// Propagate island edge texels before filtering the normal and roughness.
// No neighbouring prop from the original atlas is included in the new maps.
const count = mask.reduce((n,t)=>n+t,0)
assert.ok(count > .43*size && count < .89*size)
const queue = new Uint32Array(size)
let head=0, tail=0
for (let i=0;i<size;i++) if(mask[i]) {
  if (!mask[i-1] || !mask[i+1] || !mask[i-w] || !mask[i+w]) queue[tail++]=i
}
while(head<tail) {
  const i=queue[head++]
  if (mask[i] > 32) continue
  for (let j of [i-1,i+1,i-w,i+w]) {
    if (j<0 || j>=size || mask[j] || (i%w===0 && j===i-1) || (i%w===w-1 && j===i+1)) continue
    mask[j]=mask[i]+1
    for (const map of [normal,base,packed]) for(let c=0;c<3;c++) map[j*3+c]=map[i*3+c]
    queue[tail++]=j
  }
}
// Constant values beyond the padding save space in JPEG blocks and
// provide a neutral fallback for distant mip levels.
for (let i=0;i<size;i++) if(!mask[i]) {
  base.set([69,52,43],i*3)
  normal.set([128,128,255],i*3)
  packed.set([255,195,0],i*3)
}
const image = map => sharp(map,{raw:{width:w,height:h,channels:3}})
if (proof) {
  await mkdir(proof,{recursive:true})
  await Promise.all(['base','normal','roughness'].map((name,i)=>
    image([base,normal,packed][i]).png().toFile(resolve(proof,name+'.png'))))
  await sharp(mask.map(v=>v===1?255:0),{raw:{width:w,height:h,channels:1}}).png().toFile(resolve(proof,'islands.png'))
}
const maps = [
  ['Albedo', await image(base).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer()],
  ['Normal', await image(normal).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()],
  ['Roughness', await image(packed).resize(width,height).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer()],
]

// Re-running on an already upgraded preview replaces only our own suffix.
const transform = {offset:[-left/width,-top/height],scale:[atlas/width,atlas/height]}
if (original.name === materialName) {
  assert.equal(primitive.material,model.materials.length-1)
  const first = model.bufferViews.at(-3)
  assert.equal(model.images.at(-3).name,materialName+' Albedo')
  model.buffers[0].byteLength=first.byteOffset
  model.images.splice(-3)
  model.textures.splice(-3)
  model.bufferViews.splice(-3)
  model.materials.pop()
}
const blocks=[source.subarray(offset,offset+model.buffers[0].byteLength)]
const slots = maps.map(([name,bytes])=>{
  const view = model.bufferViews.push({buffer:0,byteOffset:model.buffers[0].byteLength,byteLength:bytes.length})-1
  const pad=Buffer.alloc((-bytes.length)&3)
  blocks.push(bytes,pad)
  model.buffers[0].byteLength+=bytes.length+pad.length
  const source=model.images.push({bufferView:view,name:materialName+' '+name,mimeType:'image/jpeg'})-1
  const index=model.textures.push({sampler:0,source})-1
  return {index,extensions:{KHR_texture_transform:transform}}
})
model.extensionsUsed=[...new Set([...(model.extensionsUsed||[]),'KHR_texture_transform'])]
model.extensionsRequired=[...new Set([...(model.extensionsRequired||[]),'KHR_texture_transform'])]
primitive.material=model.materials.push({
  name:materialName, doubleSided:original.doubleSided,
  normalTexture:{...slots[1],scale:1},
  pbrMetallicRoughness:{baseColorTexture:slots[0],metallicRoughnessTexture:slots[2],metallicFactor:0}
})-1
const meta=Buffer.from(JSON.stringify(model))
const json=Buffer.concat([meta,Buffer.alloc((-meta.length)&3,32)])
const header = Buffer.alloc(20), bin=Buffer.alloc(8)
header.write('glTF')
header.writeUInt32LE(2,4)
header.writeUInt32LE(28+json.length+model.buffers[0].byteLength,8)
header.writeUInt32LE(json.length,12)
header.write('JSON',16)
bin.writeUInt32LE(model.buffers[0].byteLength)
bin.write('BIN\0',4)
const result=Buffer.concat([header,json,bin,...blocks])
assert.equal(result.length,header.readUInt32LE(8))
await mkdir(dirname(output),{recursive:true})
await writeFile(output,result)
console.log({output,bytes:result.length,coverage:count/size})

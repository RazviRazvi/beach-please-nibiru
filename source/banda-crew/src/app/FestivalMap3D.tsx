import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import type { CatId, Poi } from '../data/festivalMap'
import { assetUrl } from '../lib/offlineFiles'
import { badgeHtml, colorOf, meetPinHtml, type MeetPin } from './mapBadges'

/**
 * Night festival in full 3D with a free camera (one-finger drag = pan, two-finger pinch = zoom toward midpoint + pan + twist).
 * Built for ordinary phones: one baked night ground texture, one Draco .glb (~100 k triangles), cheap Lambert
 * shading, live stage beams / lasers as additive meshes, DOM logo pins (dots that open where you look).
 * Coordinates: map metres (x east, y north) -> three (x, height, -y).
 */
export type Tier = 'low' | 'mid' | 'high'
export interface Map3DHandle {
  focus: (p: Poi) => void
  home: () => void
  flyToMe: () => void
  zoomIn: () => void
  zoomOut: () => void
  /** draws the way from one place to another and frames both; null clears it */
  route: (r: { from: [number, number]; to: [number, number] } | null) => void
  lookAt: (m: [number, number]) => void
}
interface Manifest {
  near: { size: number; cx: number; cy: number }
  far: { size: number; cx: number; cy: number }
  ground: { near: Record<string, string>; far: string }
  models: Record<string, string>
  stages: Record<string, { c: [number, number]; axis: [number, number]; front: [number, number]; w: number; d: number; roof: number }>
  hype: [number, number][]
  /** optional opening view target (map metres); default: between the west and the south stage */
  home?: [number, number]
}
interface Props {
  /** folder under public/ with manifest.json, the .glb models, the ground textures and oameni.bin */
  dir?: string
  /** colours of the live show and the night: Beach, Please! (green / magenta) or NIBIRU (pink / violet) */
  theme?: 'bp' | 'nb'
  pois: Poi[]
  cats: Set<CatId>
  lang: 'en' | 'ro'
  me: { m: [number, number]; heading: number | null } | null
  onSelect: (p: Poi) => void
  onFail: () => void
  onHeading?: (deg: number) => void
  /** meeting points agreed in the chats, each in its own colour */
  meets?: MeetPin[]
  onMeet?: (id: string) => void
}
const ROOT = import.meta.env.BASE_URL
const THEMES = {
  bp: { sky: 0x070a1f, hemiSky: 0x7d8cff, hemiGround: 0x1b2410, moon: 0xaabfff, stars: 0xdfe6ff,
    beams: [0x3dff5a, 0xff3df0, 0xdde8ff], laser: 0x00ff3c, laser2: 0xff00e6, hype: [0xff2de6, 0x3dff5a, 0x4d7bff, 0xffd400], me: 0x00ff00,
    shirts: [0xffffff, 0x222222, 0x00ff00, 0xff2de6, 0xffd400, 0x2e86de, 0xe74c3c, 0xf39c12, 0x9b59b6, 0x1abc9c, 0xf5f5dc, 0xff6f91] },
  nb: { sky: 0x140a24, hemiSky: 0xc69bff, hemiGround: 0x24102a, moon: 0xffc6e6, stars: 0xffe6f4,
    beams: [0xffa0d1, 0x8a5cff, 0xfff0f8], laser: 0xff4fa3, laser2: 0xc79bff, hype: [0xffa0d1, 0x8a5cff, 0xff2ec4, 0x9fe8ff], me: 0xffa0d1,
    shirts: [0xffffff, 0x222222, 0xffa0d1, 0xff4fa3, 0xc79bff, 0x7b3cff, 0x9fe8ff, 0xf5f5dc, 0x111111, 0xff6fd8, 0xffd36b, 0xffc6e0] },
} as const

export function detectTier(): Tier | null {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return null
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4
    const cores = navigator.hardwareConcurrency ?? 4
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    if (mem <= 2 || maxTex < 4096 || cores <= 2) return 'low'
    if (mem >= 6 && cores >= 6) return 'high'
    return 'mid'
  } catch {
    return null
  }
}

const toV = (m: [number, number], h = 0) => new THREE.Vector3(m[0], h, -m[1])

const FestivalMap3D = forwardRef<Map3DHandle, Props>(function FestivalMap3D({ dir = 'map3d', theme = 'bp', pois, cats, lang, me, onSelect, onFail, onHeading, meets, onMeet }, ref) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const pinsHost = useRef<HTMLDivElement>(null)
  const api = useRef<(Map3DHandle & { setCats: (c: Set<CatId>) => void; setMe: (m: Props['me']) => void; setMeets: (l: MeetPin[]) => void }) | null>(null)
  const cb = useRef({ onSelect, onFail, onHeading, onMeet })
  cb.current = { onSelect, onFail, onHeading, onMeet }
  useImperativeHandle(ref, () => ({
    focus: (p) => api.current?.focus(p),
    home: () => api.current?.home(),
    flyToMe: () => api.current?.flyToMe(),
    zoomIn: () => api.current?.zoomIn(),
    zoomOut: () => api.current?.zoomOut(),
    route: (r) => api.current?.route(r),
    lookAt: (m) => api.current?.lookAt(m),
  }))

  useEffect(() => {
    const viewport = viewportRef.current, el = host.current, pinsEl = pinsHost.current
    if (!viewport || !el || !pinsEl) return
    const tier = detectTier()
    if (!tier) { cb.current.onFail(); return }
    let disposed = false
    const BASE = ROOT + dir + '/'
    const TH = THEMES[theme]

    // ---------------------------------------------------------------- renderer / scene
    const renderer = new THREE.WebGLRenderer({ antialias: tier !== 'low', powerPreference: 'high-performance' })
    let pixelRatio = Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : tier === 'mid' ? 1.5 : 1)
    renderer.setPixelRatio(pixelRatio)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)
    renderer.domElement.style.touchAction = 'none'
    renderer.domElement.style.userSelect = 'none'
    renderer.domElement.style.webkitUserSelect = 'none'
    const scene = new THREE.Scene()
    const sky = new THREE.Color(TH.sky)
    scene.background = sky
    scene.fog = new THREE.Fog(sky, 700, 2300)
    const camera = new THREE.PerspectiveCamera(48, 1, 1, 6000)
    scene.add(new THREE.HemisphereLight(TH.hemiSky, TH.hemiGround, 0.55))
    const moon = new THREE.DirectionalLight(TH.moon, 0.35); moon.position.set(300, 500, -200); scene.add(moon)

    // stars
    {
      const n = tier === 'low' ? 400 : 900, pos = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 0.9, r = 2600
        pos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3)
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: TH.stars, size: 2.2, sizeAttenuation: false, fog: false }))
      scene.add(stars)
    }

    // ---------------------------------------------------------------- ground + models (from the manifest)
    const loader = new THREE.TextureLoader()
    const tex = (f: string) => { const t = loader.load(assetUrl(BASE + f)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t }
    const draco = new DRACOLoader(); draco.setDecoderPath(ROOT + 'map3d/draco/') // one decoder for every festival
    const gltf = new GLTFLoader(); gltf.setDRACOLoader(draco)
    const emissive: THREE.MeshLambertMaterial[] = []
    const toLambert = (root: THREE.Object3D) => root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material as THREE.MeshStandardMaterial
      const m = new THREE.MeshLambertMaterial({ color: src.color, emissive: src.emissive, emissiveIntensity: (src.emissiveIntensity ?? 1) * 2.5, transparent: src.transparent, opacity: src.opacity })
      if (m.emissive.getHex() !== 0) emissive.push(m)
      mesh.material = m; src.dispose()
    })
    const models: Record<string, THREE.Object3D> = {}
    const anim: ((t: number) => void)[] = []
    let homeTarget = new THREE.Vector3(0, 0, -20)

    fetch(BASE + 'manifest.json').then((r) => r.json()).then((mf: Manifest) => {
      if (disposed) return
      const near = new THREE.Mesh(new THREE.PlaneGeometry(mf.near.size, mf.near.size), new THREE.MeshBasicMaterial({ map: tex(mf.ground.near[tier === 'low' ? '2048' : '4096']) }))
      near.rotation.x = -Math.PI / 2; near.position.copy(toV([mf.near.cx, mf.near.cy]))
      const far = new THREE.Mesh(new THREE.PlaneGeometry(mf.far.size, mf.far.size), new THREE.MeshBasicMaterial({ map: tex(mf.ground.far) }))
      far.rotation.x = -Math.PI / 2; far.position.copy(toV([mf.far.cx, mf.far.cy], -0.2))
      scene.add(far, near)
      const load = (name: string) => gltf.loadAsync(BASE + mf.models[name]).then((g) => { if (disposed) return; toLambert(g.scene); models[name] = g.scene; scene.add(g.scene) })
      load('core').catch(() => cb.current.onFail())
      load('trees').catch(() => {})
      if (tier === 'high') load('surround').catch(() => {})
      buildShow(mf)
      loadCrowd()
    }).catch(() => cb.current.onFail())

    // ---------------------------------------------------------------- crowd: 2 instanced meshes, jumping on the GPU
    const crowdTime = { value: 0 }
    function crowdMaterial() {
      const m = new THREE.MeshLambertMaterial()
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = crowdTime
        sh.vertexShader = 'attribute float aJump;\nuniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n  if (aJump > 0.5) transformed.y += max(0.0, sin(uTime * 7.0 + aJump * 13.0)) * 0.45;')
        // shirts stay readable at night: a little self-light from the instance colour
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n  #ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += vColor.rgb * 0.22;\n  #endif')
      }
      return m
    }
    function loadCrowd() {
      const SHIRTS = TH.shirts
      const SKINS = [0xf1c9a5, 0xd9a27b, 0x8d5a3b]
      fetch(BASE + 'oameni.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((buf) => {
        if (disposed) return
        const dv = new DataView(buf), n = buf.byteLength / 8
        const step = tier === 'low' ? 4 : tier === 'mid' ? 2 : 1
        const count = Math.floor(n / step)
        const bodyG = new THREE.BoxGeometry(0.45, 1.45, 0.3); bodyG.translate(0, 0.725, 0)
        const headG = new THREE.IcosahedronGeometry(0.15, 0); headG.translate(0, 1.6, 0)
        const jump = new Float32Array(count)
        const bodies = new THREE.InstancedMesh(bodyG, crowdMaterial(), count)
        const heads = new THREE.InstancedMesh(headG, crowdMaterial(), count)
        const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0)
        for (let k = 0; k < count; k++) {
          const o = k * step * 8
          const x = dv.getInt16(o, true) / 10, y = dv.getInt16(o + 2, true) / 10
          const yaw = (dv.getUint8(o + 4) / 255) * Math.PI * 2, kind = dv.getUint8(o + 5)
          q.setFromAxisAngle(up, yaw); sc.set(1, kind === 2 ? 0.62 : 1, 1); pos.copy(toV([x, y]))
          mtx.compose(pos, q, sc)
          bodies.setMatrixAt(k, mtx); heads.setMatrixAt(k, mtx)
          bodies.setColorAt(k, c.setHex(SHIRTS[dv.getUint8(o + 6) % SHIRTS.length]))
          heads.setColorAt(k, c.setHex(SKINS[dv.getUint8(o + 7) % SKINS.length]))
          jump[k] = kind === 1 ? 1 + Math.random() : 0 // the crowd in front of the stages jumps
        }
        bodyG.setAttribute('aJump', new THREE.InstancedBufferAttribute(jump, 1))
        headG.setAttribute('aJump', new THREE.InstancedBufferAttribute(jump, 1))
        bodies.frustumCulled = heads.frustumCulled = false
        scene.add(bodies, heads)
        anim.push((t) => { crowdTime.value = t })
      }).catch(() => {})
    }

    // ---------------------------------------------------------------- live show: stage beams, lasers, hype lights
    function beamMat(color: number, opacity: number) {
      return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    }
    function buildShow(mf: Manifest) {
      const COLS = TH.beams
      const beamGeo = new THREE.ConeGeometry(4, 120, 12, 1, true); beamGeo.translate(0, -60, 0); beamGeo.rotateX(Math.PI) // apex at origin, opens upward
      for (const [key, s] of Object.entries(mf.stages)) {
        const n = key === 'A' ? 10 : key === 'C' ? 8 : key === 'S' ? 4 : 6
        const ax = new THREE.Vector3(s.axis[0], 0, -s.axis[1]), fr = new THREE.Vector3(s.front[0], 0, -s.front[1])
        const origin = toV(s.c, s.roof).addScaledVector(fr, s.d / 2 - 1)
        const group = new THREE.Group(); scene.add(group)
        const beams: { m: THREE.Mesh; base: number; phase: number }[] = []
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1) - 0.5
          const m = new THREE.Mesh(beamGeo, beamMat(COLS[i % 3], key === 'A' ? 0.16 : 0.13))
          m.position.copy(origin).addScaledVector(ax, t * s.w * 0.75)
          m.scale.setScalar(key === 'A' ? 1.25 : 1)
          group.add(m); beams.push({ m, base: t, phase: i * 0.7 })
        }
        // lasers: thin additive lines fanning over the crowd
        const laserMat = new THREE.LineBasicMaterial({ color: TH.laser, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
        const laserMat2 = new THREE.LineBasicMaterial({ color: TH.laser2, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
        const L = key === 'A' ? 130 : key === 'S' ? 35 : 90, nl = key === 'A' ? 12 : key === 'S' ? 5 : 8
        const lp = new Float32Array(nl * 6)
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3))
        const lasers = new THREE.LineSegments(lg, key === 'B' ? laserMat2 : laserMat); scene.add(lasers)
        const src = toV(s.c, Math.min(14, s.roof - 2)).addScaledVector(fr, s.d / 2)
        const tmp = new THREE.Vector3()
        anim.push((time) => {
          for (const b of beams) {
            const sweep = Math.sin(time * 0.6 + b.phase) * 0.45
            const dir = new THREE.Vector3().addScaledVector(ax, b.base * 1.1 + sweep * 0.6).addScaledVector(fr, 0.35 + Math.cos(time * 0.4 + b.phase) * 0.15)
            dir.y = 1; dir.normalize()
            b.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
          }
          const fan = Math.sin(time * 0.9) * 0.35
          for (let i = 0; i < nl; i++) {
            const t = i / (nl - 1) - 0.5
            tmp.copy(src).addScaledVector(fr, L).addScaledVector(ax, (t + fan) * L * 1.3); tmp.y = 8 + 5 * Math.abs(t)
            lp.set([src.x, src.y, src.z, tmp.x, tmp.y, tmp.z], i * 6)
          }
          lg.attributes.position.needsUpdate = true
          ;(lasers.material as THREE.LineBasicMaterial).opacity = 0.55 + 0.4 * Math.max(0, Math.sin(time * 3.1 + key.charCodeAt(0)))
        })
      }
      // hype zone: colour washes
      const hc = !mf.hype.length ? [0, 0] as [number, number] : mf.hype.reduce((a, p) => [a[0] + p[0] / mf.hype.length, a[1] + p[1] / mf.hype.length], [0, 0]) as [number, number]
      const hype: THREE.Mesh[] = []
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(beamGeo, beamMat(TH.hype[i], 0.14))
        m.position.copy(toV(hc, 8)).add(new THREE.Vector3((i - 1.5) * 6, 0, 0)); m.scale.set(0.8, 0.9, 0.8)
        scene.add(m); hype.push(m)
      }
      anim.push((time) => hype.forEach((m, i) => m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(time * 0.8 + i) * 0.5, 1, Math.cos(time * 0.7 + i * 2) * 0.5).normalize())))
      // same opening view for both festivals (same venue): between the west and the south stage, over the centre
      const a = mf.stages.A?.c ?? [-151.3, -172.4], c = mf.stages.C?.c ?? [22.0, -182.9]
      homeTarget = toV(mf.home ?? [(a[0] + c[0]) / 2 + 30, (a[1] + c[1]) / 2 + 150])
      setHome(false)
    }

    // ---------------------------------------------------------------- camera & unified multi-touch / pointer controls
    // Attached to `viewport` (parent of both WebGL canvas AND DOM pins layer), so swipes & pinches starting
    // directly over ANY marker button bubble cleanly to the gesture engine without ever being blocked!
    const MIN_DIST = 25, MAX_DIST = 950
    const MIN_POLAR = 0.22, MAX_POLAR = 1.32 // never vertical gimbal-lock or under the ground
    const LIM = { x0: -420, x1: 440, z0: -380, z1: 340 } // keep the camera over the festival
    const DRAG_THRESHOLD = 8
    const CLICK_SUPPRESS_MS = 450

    const target = new THREE.Vector3(0, 0, -20)
    const spherical = new THREE.Spherical(290, 0.88, Math.PI)
    const panVelocity = new THREE.Vector3()
    let lastPanTime = 0
    const _camOff = new THREE.Vector3()
    const _right = new THREE.Vector3()
    const _fwd = new THREE.Vector3()
    const _g0 = new THREE.Vector3()
    const _g1 = new THREE.Vector3()
    const _delta = new THREE.Vector3()
    const _ndc = new THREE.Vector2()
    const raycaster = new THREE.Raycaster()
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

    const wrapAngle = (a: number) => {
      let r = (a + Math.PI) % (Math.PI * 2)
      if (r < 0) r += Math.PI * 2
      return r - Math.PI
    }
    const clampTarget = () => {
      target.x = Math.min(LIM.x1, Math.max(LIM.x0, target.x))
      target.z = Math.min(LIM.z1, Math.max(LIM.z0, target.z))
      target.y = 0
    }
    const applyCamera = () => {
      clampTarget()
      spherical.radius = Math.min(MAX_DIST, Math.max(MIN_DIST, spherical.radius))
      spherical.phi = Math.min(MAX_POLAR, Math.max(MIN_POLAR, spherical.phi))
      _camOff.setFromSpherical(spherical)
      camera.position.copy(target).add(_camOff)
      camera.lookAt(target)
      camera.updateMatrixWorld()
    }
    const intersectGround = (clientX: number, clientY: number, out: THREE.Vector3): boolean => {
      const rect = viewport.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return false
      _ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(_ndc, camera)
      if (raycaster.ray.direction.y >= -0.1) return false
      const hit = raycaster.ray.intersectPlane(groundPlane, out)
      if (!hit) return false
      if (out.distanceTo(target) > Math.max(spherical.radius * 3.5, 650)) return false
      return true
    }
    const panByPixels = (dx: number, dy: number, recordVelocity = false) => {
      const h = viewport.clientHeight || 1
      const factor = (2 * spherical.radius * Math.tan((camera.fov * Math.PI) / 360)) / h
      camera.updateMatrixWorld()
      _right.setFromMatrixColumn(camera.matrix, 0)
      _right.y = 0
      if (_right.lengthSq() > 1e-6) _right.normalize()
      _fwd.crossVectors(camera.up, _right).normalize()
      _delta.set(0, 0, 0).addScaledVector(_right, -dx * factor).addScaledVector(_fwd, dy * factor)
      target.add(_delta)
      applyCamera()
      if (recordVelocity) {
        panVelocity.lerp(_delta, 0.45)
        const maxVel = Math.max(spherical.radius * 0.14, 18)
        if (panVelocity.length() > maxVel) panVelocity.setLength(maxVel)
        lastPanTime = performance.now()
      }
    }
    const panBetweenPoints = (prevX: number, prevY: number, currX: number, currY: number, recordVelocity = true) => {
      const dx = currX - prevX, dy = currY - prevY
      if (dx === 0 && dy === 0) return
      if (intersectGround(prevX, prevY, _g0) && intersectGround(currX, currY, _g1)) {
        _delta.subVectors(_g0, _g1)
        _delta.y = 0
        const maxStep = Math.max(spherical.radius * 0.8, 120)
        if (_delta.length() <= maxStep) {
          target.add(_delta)
          applyCamera()
          if (recordVelocity) {
            panVelocity.lerp(_delta, 0.45)
            const maxVel = Math.max(spherical.radius * 0.14, 18)
            if (panVelocity.length() > maxVel) panVelocity.setLength(maxVel)
            lastPanTime = performance.now()
          }
          return
        }
      }
      panByPixels(dx, dy, recordVelocity)
    }
    const zoomAtPoint = (clientX: number, clientY: number, scaleRatio: number) => {
      const hasBefore = intersectGround(clientX, clientY, _g0)
      spherical.radius = Math.min(MAX_DIST, Math.max(MIN_DIST, spherical.radius * scaleRatio))
      applyCamera()
      if (hasBefore && intersectGround(clientX, clientY, _g1)) {
        _delta.subVectors(_g0, _g1)
        _delta.y = 0
        if (_delta.length() <= Math.max(spherical.radius * 1.2, 220)) {
          target.add(_delta)
          applyCamera()
        }
      }
    }

    // smooth flights
    interface FlyAnim {
      t0: number; dur: number
      fromT: THREE.Vector3; toT: THREE.Vector3
      fromR: number; toR: number
      fromPhi: number; toPhi: number
      fromTheta: number; toTheta: number
    }
    let fly: FlyAnim | null = null
    const flyTo = (toTarget: THREE.Vector3, dist: number, azimuth?: number, polar = 0.95, dur = 900) => {
      panVelocity.set(0, 0, 0)
      const goalT = toTarget.clone()
      goalT.x = Math.min(LIM.x1, Math.max(LIM.x0, goalT.x))
      goalT.z = Math.min(LIM.z1, Math.max(LIM.z0, goalT.z))
      goalT.y = 0
      const fromTheta = spherical.theta
      const dTheta = azimuth === undefined ? 0 : wrapAngle(azimuth - fromTheta)
      fly = {
        t0: performance.now(), dur,
        fromT: target.clone(), toT: goalT,
        fromR: spherical.radius, toR: Math.min(MAX_DIST, Math.max(MIN_DIST, dist)),
        fromPhi: spherical.phi, toPhi: Math.min(MAX_POLAR, Math.max(MIN_POLAR, polar)),
        fromTheta, toTheta: fromTheta + dTheta,
      }
    }
    const zoomByFactor = (factor: number) => {
      const baseT = fly ? fly.toT : target
      const baseR = fly ? fly.toR : spherical.radius
      const basePhi = fly ? fly.toPhi : spherical.phi
      const baseTheta = fly ? fly.toTheta : spherical.theta
      flyTo(baseT, baseR * factor, baseTheta, basePhi, 260)
    }
    function setHome(animate = true) {
      // looking south, towards the fronts of the two big stages (same as the 2.5D map)
      if (animate) flyTo(homeTarget, 290, Math.PI, 0.88)
      else {
        fly = null
        panVelocity.set(0, 0, 0)
        target.copy(homeTarget)
        spherical.set(290, 0.88, Math.PI)
        applyCamera()
      }
    }
    setHome(false)

    // Gesture & tap-vs-drag/pinch state (shared across TouchEvent + PointerEvent)
    const gesture = {
      active: false,
      startX: 0,
      startY: 0,
      startTime: 0,
      startedOnPin: false,
      maxMove: 0,
      maxPointers: 0,
      didDragOrPinch: false,
      suppressClickUntil: 0,
    }
    const isGestureSuppressed = () => gesture.didDragOrPinch || performance.now() < gesture.suppressClickUntil
    const lastTap = { time: 0, x: 0, y: 0 }
    const singleAnchor = { x: 0, y: 0 }
    let pinchState: { pairKey: string; midX: number; midY: number; dist: number; angle: number; twistAccum: number; twistUnlocked: boolean } | null = null

    const beginGesture = (x: number, y: number, targetEl: EventTarget | null) => {
      fly = null
      panVelocity.set(0, 0, 0)
      gesture.active = true
      gesture.startX = x
      gesture.startY = y
      gesture.startTime = performance.now()
      gesture.startedOnPin = targetEl instanceof Element && !!targetEl.closest('.bpm, .meetpin')
      gesture.maxMove = 0
      gesture.maxPointers = 1
      gesture.didDragOrPinch = false
      gesture.suppressClickUntil = 0
      singleAnchor.x = x
      singleAnchor.y = y
      pinchState = null
    }
    const markDraggedOrPinched = () => {
      gesture.didDragOrPinch = true
      gesture.suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS
    }
    const startPinch = (id1: number, x1: number, y1: number, id2: number, x2: number, y2: number) => {
      fly = null
      panVelocity.set(0, 0, 0)
      gesture.maxPointers = Math.max(gesture.maxPointers, 2)
      markDraggedOrPinched()
      const key = id1 < id2 ? `${id1}:${id2}` : `${id2}:${id1}`
      pinchState = {
        pairKey: key,
        midX: (x1 + x2) * 0.5,
        midY: (y1 + y2) * 0.5,
        dist: Math.hypot(x2 - x1, y2 - y1),
        angle: Math.atan2(y2 - y1, x2 - x1),
        twistAccum: 0,
        twistUnlocked: false,
      }
    }
    const movePinch = (id1: number, x1: number, y1: number, id2: number, x2: number, y2: number) => {
      const key = id1 < id2 ? `${id1}:${id2}` : `${id2}:${id1}`
      const currMidX = (x1 + x2) * 0.5
      const currMidY = (y1 + y2) * 0.5
      const currDist = Math.hypot(x2 - x1, y2 - y1)
      const currAngle = Math.atan2(y2 - y1, x2 - x1)
      if (!pinchState || pinchState.pairKey !== key) {
        startPinch(id1, x1, y1, id2, x2, y2)
        return
      }
      markDraggedOrPinched()
      if (pinchState.dist >= 6 && currDist >= 6) {
        const rawScale = Math.min(1.6, Math.max(0.6, pinchState.dist / currDist))
        const dAngle = wrapAngle(currAngle - pinchState.angle)
        pinchState.twistAccum += dAngle
        if (!pinchState.twistUnlocked && Math.abs(pinchState.twistAccum) > 0.12) {
          pinchState.twistUnlocked = true
        }
        const hasBefore = intersectGround(pinchState.midX, pinchState.midY, _g0)
        spherical.radius = Math.min(MAX_DIST, Math.max(MIN_DIST, spherical.radius * rawScale))
        if (pinchState.twistUnlocked) spherical.theta += dAngle
        applyCamera()
        if (hasBefore && intersectGround(currMidX, currMidY, _g1)) {
          _delta.subVectors(_g0, _g1)
          _delta.y = 0
          if (_delta.length() <= Math.max(spherical.radius * 1.2, 220)) {
            target.add(_delta)
            applyCamera()
          } else {
            panByPixels(currMidX - pinchState.midX, currMidY - pinchState.midY, false)
          }
        } else {
          panByPixels(currMidX - pinchState.midX, currMidY - pinchState.midY, false)
        }
      }
      pinchState.midX = currMidX
      pinchState.midY = currMidY
      pinchState.dist = currDist
      pinchState.angle = currAngle
    }
    const endGesture = (allowDoubleTap: boolean) => {
      const wasActive = gesture.active
      gesture.active = false
      pinchState = null
      if (performance.now() - lastPanTime > 90) panVelocity.set(0, 0, 0)
      if (!wasActive) return
      if (gesture.didDragOrPinch) {
        gesture.suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS
        lastTap.time = 0
      } else if (allowDoubleTap && gesture.maxPointers === 1 && !gesture.startedOnPin) {
        const now = performance.now()
        const dtTap = now - lastTap.time
        const dTap = Math.hypot(gesture.startX - lastTap.x, gesture.startY - lastTap.y)
        if (dtTap > 40 && dtTap < 300 && dTap < 28) {
          lastTap.time = 0
          const hit = intersectGround(gesture.startX, gesture.startY, _g0)
          const goalT = hit ? _g0.clone().lerp(target, 0.35) : target.clone()
          flyTo(goalT, spherical.radius * 0.58, spherical.theta, spherical.phi, 320)
        } else {
          lastTap.time = now
          lastTap.x = gesture.startX
          lastTap.y = gesture.startY
        }
      }
    }

    // Native TouchEvent tracking (OS hardware ground truth via e.touches -> zero stale pointers ever!)
    let usingTouch = 'ontouchstart' in window
    const activeTouchIds = new Set<number>()
    const getActiveTouches = (e: TouchEvent): Touch[] => {
      const liveIds = new Set<number>()
      for (let i = 0; i < e.touches.length; i++) liveIds.add(e.touches[i].identifier)
      for (const id of activeTouchIds) {
        if (!liveIds.has(id)) activeTouchIds.delete(id)
      }
      const list: Touch[] = []
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i]
        if (activeTouchIds.has(t.identifier)) list.push(t)
      }
      return list
    }

    // PointerEvent tracking (mouse, pen, and pointer-only touch fallback)
    interface PointerRec { x: number; y: number; type: string; button: number; mode: 'pan' | 'rotate' | 'dolly' }
    const activePointers = new Map<number, PointerRec>()

    const resetAllGestures = () => {
      activeTouchIds.clear()
      activePointers.clear()
      pinchState = null
      panVelocity.set(0, 0, 0)
      if (gesture.active && gesture.didDragOrPinch) {
        gesture.suppressClickUntil = performance.now() + CLICK_SUPPRESS_MS
      }
      gesture.active = false
    }

    const onTouchStart = (e: TouchEvent) => {
      usingTouch = true
      // Clear any touch-typed pointer entries so TouchEvent cleanly owns touch without double-handling
      for (const [id, rec] of activePointers) {
        if (rec.type === 'touch') activePointers.delete(id)
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        activeTouchIds.add(e.changedTouches[i].identifier)
      }
      const touches = getActiveTouches(e)
      if (touches.length === 0) return
      if (touches.length === 1) {
        beginGesture(touches[0].clientX, touches[0].clientY, e.target)
      } else {
        if (e.cancelable) e.preventDefault()
        if (!gesture.active) beginGesture((touches[0].clientX + touches[1].clientX) * 0.5, (touches[0].clientY + touches[1].clientY) * 0.5, e.target)
        gesture.maxPointers = Math.max(gesture.maxPointers, touches.length)
        startPinch(touches[0].identifier, touches[0].clientX, touches[0].clientY, touches[1].identifier, touches[1].clientX, touches[1].clientY)
      }
    }
    const onTouchMove = (e: TouchEvent) => {
      if (activeTouchIds.size === 0) return
      const touches = getActiveTouches(e)
      if (touches.length === 0) { endGesture(false); return }
      if (touches.length >= 2) {
        if (e.cancelable) e.preventDefault()
        gesture.maxPointers = Math.max(gesture.maxPointers, touches.length)
        movePinch(touches[0].identifier, touches[0].clientX, touches[0].clientY, touches[1].identifier, touches[1].clientX, touches[1].clientY)
        return
      }
      // Exactly 1 finger touching -> ALWAYS pan, NEVER zoom
      const t = touches[0]
      const moved = Math.hypot(t.clientX - gesture.startX, t.clientY - gesture.startY)
      if (moved > gesture.maxMove) gesture.maxMove = moved
      const elapsed = performance.now() - gesture.startTime
      if (!gesture.didDragOrPinch) {
        if (gesture.maxMove > DRAG_THRESHOLD || (elapsed > 500 && gesture.maxMove > 3)) {
          markDraggedOrPinched()
          singleAnchor.x = t.clientX
          singleAnchor.y = t.clientY
        } else {
          return
        }
      }
      if (e.cancelable) e.preventDefault()
      panBetweenPoints(singleAnchor.x, singleAnchor.y, t.clientX, t.clientY, true)
      singleAnchor.x = t.clientX
      singleAnchor.y = t.clientY
    }
    const onTouchEndOrCancel = (e: TouchEvent) => {
      if (activeTouchIds.size === 0) return
      for (let i = 0; i < e.changedTouches.length; i++) {
        activeTouchIds.delete(e.changedTouches[i].identifier)
      }
      const touches = getActiveTouches(e)
      if (touches.length === 0) {
        endGesture(e.type === 'touchend')
      } else if (touches.length === 1) {
        // Smooth 2 -> 1 finger transition: reset pan anchor to remaining finger so map NEVER jumps!
        pinchState = null
        panVelocity.set(0, 0, 0)
        singleAnchor.x = touches[0].clientX
        singleAnchor.y = touches[0].clientY
        if (gesture.didDragOrPinch) markDraggedOrPinched()
      } else {
        startPinch(touches[0].identifier, touches[0].clientX, touches[0].clientY, touches[1].identifier, touches[1].clientX, touches[1].clientY)
      }
    }
    const onSafariGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault()
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && usingTouch) return
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2) return
      const mode: PointerRec['mode'] =
        e.pointerType !== 'mouse' ? 'pan'
          : e.button === 1 ? 'dolly'
          : e.button === 2 || e.shiftKey || e.ctrlKey || e.metaKey ? 'rotate'
          : 'pan'
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType, button: e.button, mode })
      if (activePointers.size === 1) {
        beginGesture(e.clientX, e.clientY, e.target)
      } else if (activePointers.size >= 2) {
        const entries = Array.from(activePointers.entries())
        gesture.maxPointers = Math.max(gesture.maxPointers, entries.length)
        startPinch(entries[0][0], entries[0][1].x, entries[0][1].y, entries[1][0], entries[1][1].x, entries[1][1].y)
      }
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && usingTouch) return
      const rec = activePointers.get(e.pointerId)
      if (!rec) return
      const prevX = rec.x, prevY = rec.y
      rec.x = e.clientX
      rec.y = e.clientY
      if (activePointers.size >= 2) {
        const entries = Array.from(activePointers.entries())
        movePinch(entries[0][0], entries[0][1].x, entries[0][1].y, entries[1][0], entries[1][1].x, entries[1][1].y)
        return
      }
      const moved = Math.hypot(rec.x - gesture.startX, rec.y - gesture.startY)
      if (moved > gesture.maxMove) gesture.maxMove = moved
      const elapsed = performance.now() - gesture.startTime
      if (!gesture.didDragOrPinch) {
        if (gesture.maxMove > DRAG_THRESHOLD || (elapsed > 500 && gesture.maxMove > 3)) {
          markDraggedOrPinched()
          singleAnchor.x = rec.x
          singleAnchor.y = rec.y
        } else {
          return
        }
      }
      const dx = rec.x - prevX, dy = rec.y - prevY
      if (rec.mode === 'rotate') {
        const h = viewport.clientHeight || 1
        spherical.theta -= (2 * Math.PI * dx * 0.6) / h
        spherical.phi -= (2 * Math.PI * dy * 0.6) / h
        applyCamera()
      } else if (rec.mode === 'dolly') {
        const scale = Math.pow(0.995, -dy)
        spherical.radius = Math.min(MAX_DIST, Math.max(MIN_DIST, spherical.radius * scale))
        applyCamera()
      } else {
        panBetweenPoints(singleAnchor.x, singleAnchor.y, rec.x, rec.y, true)
        singleAnchor.x = rec.x
        singleAnchor.y = rec.y
      }
    }
    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && usingTouch) return
      if (!activePointers.has(e.pointerId)) return
      activePointers.delete(e.pointerId)
      if (activePointers.size === 0) {
        endGesture(e.type === 'pointerup' && e.pointerType !== 'mouse')
      } else if (activePointers.size === 1) {
        const [only] = activePointers.values()
        pinchState = null
        panVelocity.set(0, 0, 0)
        singleAnchor.x = only.x
        singleAnchor.y = only.y
        if (gesture.didDragOrPinch) markDraggedOrPinched()
      } else {
        const entries = Array.from(activePointers.entries())
        startPinch(entries[0][0], entries[0][1].x, entries[0][1].y, entries[1][0], entries[1][1].x, entries[1][1].y)
      }
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      fly = null
      panVelocity.set(0, 0, 0)
      let dy = e.deltaY
      if (e.deltaMode === 1) dy *= 16
      else if (e.deltaMode === 2) dy *= 100
      if (e.ctrlKey) dy *= 5 // trackpad pinch-zoom
      const scale = Math.pow(1.0018, dy)
      zoomAtPoint(e.clientX, e.clientY, Math.min(1.5, Math.max(0.65, scale)))
    }
    const onContextMenu = (e: MouseEvent) => e.preventDefault()
    const onClickCapture = (ev: MouseEvent) => {
      if (isGestureSuppressed()) {
        ev.preventDefault()
        ev.stopPropagation()
      }
    }
    const onVisibilityChange = () => { if (document.hidden) resetAllGestures() }

    viewport.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEndOrCancel, { passive: false })
    window.addEventListener('touchcancel', onTouchEndOrCancel, { passive: false })
    viewport.addEventListener('gesturestart', onSafariGesture, { passive: false })
    viewport.addEventListener('gesturechange', onSafariGesture, { passive: false })
    viewport.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUpOrCancel)
    window.addEventListener('pointercancel', onPointerUpOrCancel)
    viewport.addEventListener('lostpointercapture', resetAllGestures)
    viewport.addEventListener('wheel', onWheel, { passive: false })
    viewport.addEventListener('contextmenu', onContextMenu)
    viewport.addEventListener('click', onClickCapture, true)
    window.addEventListener('blur', resetAllGestures)
    document.addEventListener('visibilitychange', onVisibilityChange)

    // ---------------------------------------------------------------- you-are-here
    const meGroup = new THREE.Group()
    const meDisc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: TH.me, transparent: true, opacity: 0.95, depthWrite: false, fog: false }))
    meDisc.rotation.x = -Math.PI / 2; meDisc.position.y = 0.4
    const meRing = new THREE.Mesh(new THREE.RingGeometry(4.5, 6, 40), beamMat(TH.me, 0.6)); meRing.rotation.x = -Math.PI / 2; meRing.position.y = 0.35
    const mePole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 8, 1, true), beamMat(TH.me, 0.35)); mePole.position.y = 20
    const meCone = new THREE.Mesh(new THREE.CircleGeometry(14, 24, -0.45, 0.9), beamMat(TH.me, 0.3)); meCone.rotation.x = -Math.PI / 2; meCone.position.y = 0.3
    const coneHolder = new THREE.Group(); coneHolder.add(meCone)
    meGroup.add(meDisc, meRing, mePole, coneHolder); meGroup.visible = false; scene.add(meGroup)
    let meData: Props['me'] = null

    // ---------------------------------------------------------------- the way: dashes on the ground, moving towards the place
    const way = new THREE.Group(); scene.add(way)
    const dashG = new THREE.PlaneGeometry(2.6, 5); dashG.rotateX(-Math.PI / 2)
    const dashM = new THREE.MeshBasicMaterial({ color: TH.me, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, fog: false })
    const goalRing = new THREE.Mesh(new THREE.RingGeometry(6, 8, 40), dashM); goalRing.rotation.x = -Math.PI / 2; goalRing.renderOrder = 5
    let wayRun: { from: THREE.Vector3; dir: THREE.Vector3; len: number; dashes: THREE.Mesh[] } | null = null
    const setRoute = (r: { from: [number, number]; to: [number, number] } | null) => {
      way.clear(); wayRun = null
      if (!r) return
      const a = toV(r.from, 1), b = toV(r.to, 1), dir = b.clone().sub(a), len = dir.length(); dir.normalize()
      const n = Math.max(2, Math.floor(len / 9)), dashes: THREE.Mesh[] = []
      for (let i = 0; i < n; i++) { const m = new THREE.Mesh(dashG, dashM); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); m.renderOrder = 5; way.add(m); dashes.push(m) }
      goalRing.position.copy(b); way.add(goalRing)
      wayRun = { from: a, dir, len, dashes }
      flyTo(a.clone().add(b).multiplyScalar(0.5), Math.min(820, Math.max(150, len * 1.75)), Math.atan2(-dir.x, -dir.z), 0.6) // seen from behind you, so the line runs up the tall screen
    }
    anim.push((t) => {
      if (!wayRun) return
      const n = wayRun.dashes.length, step = wayRun.len / n, off = (t * 6) % step
      wayRun.dashes.forEach((m, i) => m.position.copy(wayRun!.from).addScaledVector(wayRun!.dir, Math.min(wayRun!.len, i * step + off)))
      goalRing.scale.setScalar(1 + (Math.sin(t * 3) + 1) * 0.12)
    })

    // ---------------------------------------------------------------- meeting points: a column of light in the meetup's own colour, and its pin
    const meetG = new THREE.Group(); scene.add(meetG)
    const colG = new THREE.CylinderGeometry(2.2, 2.2, 70, 12, 1, true); colG.translate(0, 35, 0)
    const padG = new THREE.RingGeometry(5, 8, 40); padG.rotateX(-Math.PI / 2)
    let meetPins: { d: HTMLElement; pos: THREE.Vector3; mats: THREE.MeshBasicMaterial[] }[] = []
    const setMeets = (list: MeetPin[]) => {
      meetPins.forEach((x) => { x.d.remove(); x.mats.forEach((m) => m.dispose()) }); meetG.clear()
      meetPins = list.map((b) => {
        const mats = [beamMat(new THREE.Color(b.colors[0]).getHex(), 0.5), beamMat(new THREE.Color(b.colors[1] ?? b.colors[0]).getHex(), 0.85)]
        const col = new THREE.Mesh(colG, mats[0]), pad = new THREE.Mesh(padG, mats[1]); pad.position.y = 0.5
        const g = new THREE.Group(); g.position.copy(toV(b.m)); g.add(col, pad); meetG.add(g)
        const d = document.createElement('button')
        d.type = 'button'; d.className = 'meetpin'; d.setAttribute('aria-label', b.label); d.innerHTML = meetPinHtml(b)
        d.style.touchAction = 'none'
        d.addEventListener('click', (ev) => {
          ev.stopPropagation()
          if (!isGestureSuppressed()) cb.current.onMeet?.(b.id)
        })
        pinsEl.appendChild(d)
        return { d, pos: toV(b.m, 15), mats }
      })
    }
    anim.push(() => { const k = 0.5 + 0.5 * Math.cos((Date.now() % 1400) / 1400 * Math.PI * 2); meetPins.forEach((x) => { x.mats[0].opacity = 0.25 + k * 0.4; x.mats[1].opacity = 0.5 + k * 0.45 }) })

    // ---------------------------------------------------------------- logo pins: dots everywhere, logos where you look
    let visibleCats = new Set<CatId>()
    const pinEls = pois.map((p) => {
      const d = document.createElement('div')
      d.className = `bpm t${p.tier}`
      d.style.touchAction = 'none'
      d.innerHTML = `<i class="bpm-dot" style="background:${colorOf(p)}"></i><div class="bpm-full">${badgeHtml(p, lang)}</div>`
      d.addEventListener('click', (ev) => {
        ev.stopPropagation()
        if (!isGestureSuppressed()) cb.current.onSelect(p)
      })
      pinsEl.appendChild(d)
      const h = p.kind === 'stage' && p.marker !== 'D' ? (p.marker === 'S' ? 11 : 24) : p.tier === 1 ? 9 : p.kind === 'partner' ? 7.5 : 4.5
      return { p, d, pos: toV(p.m, h), shown: false, full: false }
    })
    const v = new THREE.Vector3()
    const updatePins = (w: number, h: number) => {
      const dist = camera.position.distanceTo(target)
      const fx = w / 2, fy = h * 0.55
      const R = Math.min(w, h) * (dist < 160 ? 0.45 : dist < 320 ? 0.36 : 0.26)
      const maxFull = dist < 160 ? 16 : dist < 320 ? 11 : 7
      const placed: [number, number][] = []
      const list = pinEls.map((e) => {
        v.copy(e.pos).project(camera)
        const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h
        return { e, x, y, ok: v.z < 1 && x > -30 && y > -30 && x < w + 30 && y < h + 30, d: Math.hypot(x - fx, y - fy) }
      }).sort((a, b) => a.e.p.tier - b.e.p.tier || a.d - b.d)
      let full = 0
      for (const b of meetPins) {
        v.copy(b.pos).project(camera)
        const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h, on = v.z < 1 && x > -60 && y > -20 && x < w + 60 && y < h + 70
        b.d.style.display = on ? '' : 'none'
        if (on) { b.d.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; placed.push([x, y - 24]) }
      }
      for (const { e, x, y, ok, d } of list) {
        const p = e.p
        const show = ok && (visibleCats.size ? visibleCats.has(p.cat) : p.tier === 1 || (p.tier === 2 && dist < 520) || dist < 330)
        if (show !== e.shown) { e.d.style.display = show ? '' : 'none'; e.shown = show }
        if (!show) continue
        const want = full < maxFull && d < R * (p.tier === 1 ? 1.5 : 1) && (p.tier === 1 || dist < 520 || visibleCats.size > 0)
        const isFull = want && !placed.some(([px, py]) => Math.abs(px - x) < 46 && Math.abs(py - y) < 34)
        if (isFull) { placed.push([x, y]); full++ }
        if (isFull !== e.full) { e.d.classList.toggle('full', isFull); e.full = isFull }
        e.d.classList.toggle('with-lbl', isFull && p.tier === 1 && dist < 420)
        e.d.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
        e.d.style.zIndex = String(isFull ? 2000 - Math.round(d) : 10)
      }
    }

    // ---------------------------------------------------------------- loop
    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1
      renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'
      camera.aspect = w / h; camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize); ro.observe(el); resize()
    let last = performance.now(), slow = 0, raf = 0, lastHeading = -999
    const minFrame = tier === 'low' ? 1000 / 30 : 0
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      // off screen (another tab of the app is open and the map's host is detached): draw nothing
      if (document.hidden || !el.isConnected) {
        if (activeTouchIds.size > 0 || activePointers.size > 0) resetAllGestures()
        return
      }
      if (now - last < minFrame) return
      const dt = Math.min(0.1, (now - last) / 1000); last = now
      if (fly) {
        const k = Math.min(1, (now - fly.t0) / fly.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
        target.lerpVectors(fly.fromT, fly.toT, e)
        spherical.radius = fly.fromR + (fly.toR - fly.fromR) * e
        spherical.phi = fly.fromPhi + (fly.toPhi - fly.fromPhi) * e
        spherical.theta = fly.fromTheta + (fly.toTheta - fly.fromTheta) * e
        applyCamera()
        if (k >= 1) fly = null
      } else if (!gesture.active && panVelocity.lengthSq() > 1e-4) {
        const frameScale = Math.min(2, dt * 60)
        target.addScaledVector(panVelocity, frameScale)
        panVelocity.multiplyScalar(Math.pow(0.88, frameScale))
        if (panVelocity.lengthSq() <= 1e-4) panVelocity.set(0, 0, 0)
        applyCamera()
      }
      const t = now / 1000
      for (const f of anim) f(t)
      if (meData) {
        meGroup.visible = true
        meGroup.position.lerp(toV(meData.m), 0.2)
        meRing.scale.setScalar(1 + (Math.sin(t * 3) + 1) * 0.25)
        coneHolder.visible = meData.heading != null
        if (meData.heading != null) coneHolder.rotation.y = -(meData.heading * Math.PI) / 180 + Math.PI / 2
      }
      renderer.render(scene, camera)
      updatePins(el.clientWidth, el.clientHeight)
      const hd = ((Math.round((-spherical.theta * 180) / Math.PI + 180) % 360) + 360) % 360
      if (hd !== lastHeading) { lastHeading = hd; cb.current.onHeading?.(hd) }
      if (dt > 0.045) slow += dt; else slow = Math.max(0, slow - dt * 0.5)
      if (slow > 2.5 && pixelRatio > 0.75) {
        pixelRatio = Math.max(0.75, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); slow = 0
        if (pixelRatio <= 1 && models.surround) { scene.remove(models.surround); delete models.surround }
      }
    }
    raf = requestAnimationFrame(tick)

    api.current = {
      focus: (p) => flyTo(toV(p.m), 110, undefined, 0.9),
      home: () => setHome(true),
      flyToMe: () => { if (meData) flyTo(toV(meData.m), 90, undefined, 0.85) },
      zoomIn: () => zoomByFactor(0.68),
      zoomOut: () => zoomByFactor(1 / 0.68),
      route: setRoute,
      lookAt: (m) => flyTo(toV(m), 120, undefined, 0.9),
      setMeets,
      setCats: (c) => { visibleCats = c },
      setMe: (m) => { meData = m; if (!m) meGroup.visible = false },
    }

    return () => {
      disposed = true
      cancelAnimationFrame(raf); ro.disconnect()
      viewport.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEndOrCancel)
      window.removeEventListener('touchcancel', onTouchEndOrCancel)
      viewport.removeEventListener('gesturestart', onSafariGesture)
      viewport.removeEventListener('gesturechange', onSafariGesture)
      viewport.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUpOrCancel)
      window.removeEventListener('pointercancel', onPointerUpOrCancel)
      viewport.removeEventListener('lostpointercapture', resetAllGestures)
      viewport.removeEventListener('wheel', onWheel)
      viewport.removeEventListener('contextmenu', onContextMenu)
      viewport.removeEventListener('click', onClickCapture, true)
      window.removeEventListener('blur', resetAllGestures)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      pinEls.forEach((e) => e.d.remove()); meetPins.forEach((x) => x.d.remove())
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as THREE.Material[]
        mats.forEach((mm) => { (mm as THREE.MeshBasicMaterial).map?.dispose(); mm.dispose() })
      })
      dashG.dispose(); draco.dispose(); renderer.dispose(); renderer.domElement.remove()
      api.current = null
    }
  }, [pois, lang, dir, theme])

  useEffect(() => api.current?.setCats(cats), [cats, pois])
  useEffect(() => api.current?.setMe(me), [me, pois])
  useEffect(() => api.current?.setMeets(meets ?? []), [meets, pois, lang, dir, theme])

  return (
    <div ref={viewportRef} className="bpm3d-viewport absolute inset-0 select-none" style={{ touchAction: 'none' }}>
      <div ref={host} className="absolute inset-0" style={{ touchAction: 'none' }} />
      <div ref={pinsHost} className="bpmap bpm3d-layer pointer-events-none absolute inset-0 overflow-hidden" style={{ touchAction: 'none' }} />
    </div>
  )
})
export default FestivalMap3D

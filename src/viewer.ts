import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Part, Plan } from './plan/build'

// 3D-vy av samma delar som ritningarna och listorna bygger på. Z är uppåt, mått i mm.

const COLORS: Record<Part['kind'], number> = {
  sill: 0x8f9a6a,
  post: 0x9aa574,
  plate: 0x8f9a6a,
  nogging: 0xa3ad7e,
  header: 0xa3ad7e,
  rafter: 0xd6b383,
  blocking: 0xcaa672,
  batten: 0xdcbd90,
  fascia: 0x8f9a6a,
  leaf: 0xb98a58,
  sheet: 0x5c6670,
}

function meshTexture(): THREE.Texture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(70, 76, 80, 0.9)'
  ctx.lineWidth = 5
  ctx.strokeRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Nätpanel som fyrhörning; uv i världsmått så att maskorna blir lika stora överallt. */
function meshPanel(pts: [number, number, number][], uv: [number, number][], tex: THREE.Texture): THREE.Mesh {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat().map((v) => v / 60), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 })
  return new THREE.Mesh(geo, mat)
}

export class Viewer {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(32, 1, 10, 100000)
  private controls: OrbitControls
  private group: THREE.Group | null = null
  private roof: THREE.Object3D[] = []
  private grid: THREE.GridHelper | null = null
  private tex = meshTexture()
  private framed = ''
  private queued = false
  showRoof = true

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    host.append(this.renderer.domElement)
    this.camera.up.set(0, 0, 1)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.6))
    const key = new THREE.DirectionalLight(0xffffff, 2.0)
    key.position.set(-3000, -5000, 6000)
    this.scene.add(key)
    const fill = new THREE.DirectionalLight(0xffffff, 0.6)
    fill.position.set(4000, 3000, 2000)
    this.scene.add(fill)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02
    this.controls.addEventListener('change', () => this.render())
    new ResizeObserver(() => this.resize()).observe(host)
    this.resize()
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.render()
  }

  private render() {
    if (this.queued) return
    this.queued = true
    requestAnimationFrame(() => {
      this.queued = false
      this.renderer.render(this.scene, this.camera)
    })
  }

  setRoofVisible(visible: boolean) {
    this.showRoof = visible
    for (const o of this.roof) o.visible = visible
    this.render()
  }

  show(plan: Plan) {
    if (this.group) {
      this.scene.remove(this.group)
      this.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
    }
    const group = new THREE.Group()
    this.roof = []
    for (const p of plan.parts) {
      const mat = new THREE.MeshStandardMaterial({ color: COLORS[p.kind], roughness: p.kind === 'sheet' ? 0.45 : 0.8, metalness: p.kind === 'sheet' ? 0.5 : 0 })
      const m = new THREE.Mesh(new THREE.BoxGeometry(...p.box.s), mat)
      m.position.set(...p.box.c)
      if (p.box.rot?.axis === 'x') m.rotation.x = p.box.rot.angle
      if (p.box.rot?.axis === 'y') m.rotation.y = p.box.rot.angle
      if (p.kind === 'sheet') {
        m.visible = this.showRoof
        this.roof.push(m)
      }
      group.add(m)
    }
    const { length: L, depth: B } = plan.input
    const { hFront: Hf, hBack: Hb } = plan
    const o = 2 // nätet sitter utanpå stommen
    group.add(
      meshPanel([[0, -o, 0], [L, -o, 0], [L, -o, Hf], [0, -o, Hf]], [[0, 0], [L, 0], [L, Hf], [0, Hf]], this.tex),
      meshPanel([[0, B + o, 0], [L, B + o, 0], [L, B + o, Hb], [0, B + o, Hb]], [[0, 0], [L, 0], [L, Hb], [0, Hb]], this.tex),
      meshPanel([[-o, 0, 0], [-o, B, 0], [-o, B, Hb], [-o, 0, Hf]], [[0, 0], [B, 0], [B, Hb], [0, Hf]], this.tex),
      meshPanel([[L + o, 0, 0], [L + o, B, 0], [L + o, B, Hb], [L + o, 0, Hf]], [[0, 0], [B, 0], [B, Hb], [0, Hf]], this.tex),
    )
    this.scene.add(group)
    this.group = group

    const key = `${L}/${B}/${Hf}`
    if (key !== this.framed) {
      this.framed = key
      if (this.grid) this.scene.remove(this.grid)
      const size = Math.ceil((Math.max(L, B) + 3000) / 1000) * 1000
      this.grid = new THREE.GridHelper(size, size / 500, 0x8c8272, 0x8c8272)
      this.grid.rotation.x = Math.PI / 2
      this.grid.position.set(L / 2, B / 2, -1)
      ;(this.grid.material as THREE.Material).transparent = true
      ;(this.grid.material as THREE.Material).opacity = 0.35
      this.scene.add(this.grid)

      const target = new THREE.Vector3(L / 2, B / 2, Hf * 0.5)
      const radius = Math.hypot(L + 300, B + 600, Hf + 400) / 2
      const dist = (radius / Math.sin((this.camera.fov * Math.PI) / 360)) * 1.02
      this.camera.position.copy(target).addScaledVector(new THREE.Vector3(-0.6, -1, 0.5).normalize(), dist)
      this.controls.target.copy(target)
      this.controls.update()
    }
    this.render()
  }
}

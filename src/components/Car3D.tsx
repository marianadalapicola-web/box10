import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CORES } from '../lib/cores'


type Props = { cor: string; auto: boolean }

// Carro 3D realista: modelo "Car Concept" de Eric Chadwick / DGG, licença CC BY 4.0 (crédito exibido na tela).
export default function Car3D({ cor, auto }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const st = useRef<{ paints: THREE.MeshStandardMaterial[]; auto: boolean; cor: string }>({ paints: [], auto, cor })
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando')

  st.current.auto = auto

  useEffect(() => {
    st.current.cor = cor
    const hex = new THREE.Color(CORES[cor]?.hex || CORES.grafite.hex)
    st.current.paints.forEach((m) => { m.map = null; m.color.copy(hex); m.needsUpdate = true })
  }, [cor])

  useEffect(() => {
    const el = box.current
    if (!el) return
    let morto = false
    let raf = 0
    const w = () => el.clientWidth || 358
    const h = () => el.clientHeight || 380
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setEstado('erro')
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w(), h())
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(renderer.domElement)
    renderer.domElement.setAttribute('aria-label', 'Modelo 3D do carro. Arraste para girar.')

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture

    const cam = new THREE.PerspectiveCamera(32, w() / h(), 0.1, 100)
    cam.position.set(7.4, 3.2, 7.4)
    cam.lookAt(0, 0.45, 0)

    const key = new THREE.DirectionalLight(0xffffff, 2.4)
    key.position.set(3, 7, 4)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 })
    key.shadow.radius = 6
    scene.add(key)
    const rim = new THREE.PointLight(0xc8f031, 40, 14, 2)
    rim.position.set(-4, 1.8, -4)
    scene.add(rim)

    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), new THREE.ShadowMaterial({ opacity: 0.55 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.9, 2.96, 128), new THREE.MeshBasicMaterial({ color: 0xc8f031, side: THREE.DoubleSide }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.005
    scene.add(ring)

    const pivot = new THREE.Group()
    scene.add(pivot)

    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.load(import.meta.env.BASE_URL + 'models/carro-conceito.glb', (gltf) => {
      if (morto) return
      const car = gltf.scene
      car.updateMatrixWorld(true)
      const b = new THREE.Box3().setFromObject(car, true)
      const c = b.getCenter(new THREE.Vector3())
      car.position.set(-c.x, -b.min.y, -c.z)
      const paints: THREE.MeshStandardMaterial[] = []
      car.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.castShadow = true
        const ms = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]
        ms.forEach((m) => {
          if (/^Paint/.test(m.name) && !paints.includes(m)) paints.push(m)
          if (/^Interior 3/.test(m.name)) { m.map = null; m.color.set(0x2a2a2e); m.needsUpdate = true }
        })
      })
      st.current.paints = paints
      const hex = new THREE.Color(CORES[st.current.cor]?.hex || CORES.grafite.hex)
      paints.forEach((m) => { m.map = null; m.color.copy(hex); m.needsUpdate = true })
      pivot.add(car)
      setEstado('pronto')
    }, undefined, () => !morto && setEstado('erro'))

    let rotY = 0.7, rotX = 0, drag = false, lx = 0, ly = 0, idle = 0
    const cv = renderer.domElement
    const down = (e: PointerEvent) => { drag = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture?.(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (!drag) return
      rotY += (e.clientX - lx) * 0.012
      rotX = Math.max(-0.15, Math.min(0.3, rotX + (e.clientY - ly) * 0.004))
      lx = e.clientX; ly = e.clientY
    }
    const up = () => { drag = false; idle = performance.now() }
    cv.addEventListener('pointerdown', down)
    cv.addEventListener('pointermove', move)
    cv.addEventListener('pointerup', up)
    cv.addEventListener('pointercancel', up)

    const ro = new ResizeObserver(() => { renderer.setSize(w(), h()); cam.aspect = w() / h(); cam.updateProjectionMatrix() })
    ro.observe(el)

    const loop = () => {
      if (morto) return
      if (st.current.auto && !drag && performance.now() - idle > 1500) rotY += 0.005
      pivot.rotation.y = rotY
      pivot.rotation.x = rotX
      renderer.render(scene, cam)
      raf = requestAnimationFrame(loop)
    }
    loop()

    return () => {
      morto = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.dispose()
      pmrem.dispose()
      cv.remove()
    }
  }, [])

  return (
    <div ref={box} style={{ position: 'absolute', inset: 0 }}>
      {estado !== 'pronto' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 13 }}>
          {estado === 'erro' ? 'Não foi possível mostrar o 3D neste aparelho' : <div className="spinner" aria-label="Carregando 3D" />}
        </div>
      )}
    </div>
  )
}

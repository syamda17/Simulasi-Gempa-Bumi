// ================================================================
//  SIMULASI GEMPA BUMI 3D
//  Mata Kuliah  : Grafika Komputer
//  Nama         : Syafina
//  NIM          : 2441047
//  Prodi        : Teknik Informatika — STT Mandala Bandung
//
//  Tech Stack:
//    • Three.js   — Rendering 3D & WebGL
//    • Cannon-ES  — Physics Engine (gravitasi, rigid body)
//    • lil-gui    — GUI parameter interaktif
//    • Vite       — Build tool & dev server
// ================================================================

import * as THREE   from 'three'
import * as CANNON  from 'cannon-es'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import GUI from 'lil-gui'

// ================================================================
//  FASE 2 — MANAJEMEN ASET & MATERIAL (TEXTURE MAPPING)
//  Semua tekstur dibuat secara prosedural menggunakan
//  HTML5 Canvas API sehingga tidak memerlukan file gambar
//  eksternal, namun prinsipnya sama persis dengan
//  THREE.TextureLoader (canvas → CanvasTexture = tekstur siap pakai)
// ================================================================

// ── Tekstur Tanah / Aspal (Fase 2: tekstur pijakan bawah) ──────
function buatTeksturTanah () {
  const SIZE = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')

  // Warna dasar tanah bervariasi (radial gradient)
  const g = ctx.createRadialGradient(SIZE/2, SIZE/2, 60, SIZE/2, SIZE/2, 700)
  g.addColorStop(0,   '#7d9655')
  g.addColorStop(0.5, '#6e8448')
  g.addColorStop(1,   '#8a7050')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, SIZE)

  // Detail rumput berupa elips-elips kecil acak
  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * SIZE
    const y = Math.random() * SIZE
    const r = Math.random() * 13 + 3
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * 0.55, Math.random() * Math.PI, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(${75 + Math.random()*45},${110 + Math.random()*40},${45 + Math.random()*22},0.3)`
    ctx.fill()
  }

  // Noda tanah/lumpur acak
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * SIZE
    const y = Math.random() * SIZE
    const r = Math.random() * 32 + 10
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * 0.65, Math.random() * Math.PI, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(${105 + Math.random()*30},${78 + Math.random()*22},${48 + Math.random()*16},0.38)`
    ctx.fill()
  }

  // Strip aspal / jalan
  ctx.save()
  ctx.translate(SIZE / 2, SIZE / 2)
  ctx.rotate(0.22)
  const jalan = ctx.createLinearGradient(-SIZE/2, 0, SIZE/2, 0)
  jalan.addColorStop(0,   'rgba(44,44,50,0)')
  jalan.addColorStop(0.5, 'rgba(44,44,50,0.58)')
  jalan.addColorStop(1,   'rgba(44,44,50,0)')
  ctx.fillStyle = jalan
  ctx.fillRect(-SIZE/2, -30, SIZE, 60)
  // Marka jalan putus-putus di tengah
  ctx.setLineDash([38, 28])
  ctx.strokeStyle = 'rgba(255,218,0,0.52)'
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(-SIZE/2, 0); ctx.lineTo(SIZE/2, 0); ctx.stroke()
  ctx.restore()

  // Buat THREE.CanvasTexture dari canvas
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace  = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  return tex
}

// ── Tekstur Beton / Batu Bata (Fase 2: tekstur balok gedung) ───
function buatTeksturBeton (r = 198, g = 188, b = 178) {
  const S = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const ctx = canvas.getContext('2d')

  // Warna dasar beton
  ctx.fillStyle = `rgb(${r},${g},${b})`
  ctx.fillRect(0, 0, S, S)

  // Grain / butiran beton
  for (let i = 0; i < 3000; i++) {
    const v  = Math.random() * 38 - 19
    const nr = Math.min(255, Math.max(0, r + v)) | 0
    const ng = Math.min(255, Math.max(0, g + v)) | 0
    const nb = Math.min(255, Math.max(0, b + v)) | 0
    ctx.fillStyle = `rgba(${nr},${ng},${nb},0.16)`
    ctx.fillRect(Math.random()*S, Math.random()*S, 2, 2)
  }

  // Garis mortar horizontal (pola batu bata)
  for (let y = 0; y < S; y += 20) {
    ctx.fillStyle = 'rgba(70,62,55,0.32)'
    ctx.fillRect(0, y, S, 2)
  }
  // Garis mortar vertikal dengan offset per baris
  for (let row = 0; row < S / 20; row++) {
    const offset = (row % 2 === 0) ? 0 : 22
    for (let x = offset; x < S; x += 44) {
      ctx.fillStyle = 'rgba(70,62,55,0.28)'
      ctx.fillRect(x, row * 20, 2, 20)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace  = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

// ── Tekstur Fasad Gedung (dinding dengan jendela) ───────────────
function buatTeksturFasad () {
  const canvas = document.createElement('canvas')
  canvas.width = 128; canvas.height = 256
  const ctx = canvas.getContext('2d')

  // Warna dinding dengan gradien cuaca
  const wg = ctx.createLinearGradient(0, 0, 0, 256)
  wg.addColorStop(0, 'rgb(202,190,172)')
  wg.addColorStop(1, 'rgb(178,166,148)')
  ctx.fillStyle = wg
  ctx.fillRect(0, 0, 128, 256)

  // Garis pemisah lantai
  for (let f = 0; f <= 8; f++) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)'
    ctx.fillRect(0, f * 30, 128, 2)
  }

  // Jendela per lantai
  for (let f = 0; f < 8; f++) {
    const yBase = f * 30 + 5
    for (let col = 0; col < 4; col++) {
      const xBase = col * 30 + 6
      const winW = 18, winH = 18
      // Frame jendela
      ctx.fillStyle = 'rgba(45,36,28,0.92)'
      ctx.fillRect(xBase - 1, yBase - 1, winW + 2, winH + 2)
      // Kaca (50% chance nyala / gelap)
      const lit = Math.random() < 0.22
      if (lit) {
        const gg = ctx.createLinearGradient(xBase, yBase, xBase, yBase + winH)
        gg.addColorStop(0, 'rgba(255,224,155,0.96)')
        gg.addColorStop(1, 'rgba(255,192,110,0.88)')
        ctx.fillStyle = gg
      } else {
        const gg = ctx.createLinearGradient(xBase, yBase, xBase + winW, yBase + winH)
        gg.addColorStop(0, 'rgba(115,150,180,0.88)')
        gg.addColorStop(1, 'rgba(75,105,132,0.92)')
        ctx.fillStyle = gg
      }
      ctx.fillRect(xBase, yBase, winW, winH)
      // Palang jendela (mullion)
      ctx.strokeStyle = 'rgba(38,30,20,0.6)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(xBase + winW/2, yBase); ctx.lineTo(xBase + winW/2, yBase + winH)
      ctx.moveTo(xBase, yBase + winH/2); ctx.lineTo(xBase + winW, yBase + winH/2)
      ctx.stroke()
      // Kusen / ambang bawah
      ctx.fillStyle = 'rgba(225,215,200,0.85)'
      ctx.fillRect(xBase - 1, yBase + winH, winW + 2, 2)
    }
  }

  // Pintu masuk lantai 1
  const dX = 48, dY = 235 - 34, dW = 28, dH = 34
  ctx.fillStyle = 'rgba(32,22,12,0.94)'
  ctx.fillRect(dX - 2, dY - 2, dW + 4, dH + 2)
  const dg = ctx.createLinearGradient(dX, dY, dX, dY + dH)
  dg.addColorStop(0, 'rgba(88,58,34,0.96)')
  dg.addColorStop(1, 'rgba(52,34,18,0.96)')
  ctx.fillStyle = dg
  ctx.fillRect(dX, dY, dW, dH)
  // Panel pintu
  ctx.strokeStyle = 'rgba(28,18,8,0.65)'; ctx.lineWidth = 1
  ctx.strokeRect(dX + 3, dY + 3, dW - 6, dH * 0.44)
  ctx.strokeRect(dX + 3, dY + dH * 0.5, dW - 6, dH * 0.42)
  // Pegangan pintu
  ctx.fillStyle = 'rgba(218,196,150,0.92)'
  ctx.beginPath(); ctx.arc(dX + dW - 5, dY + dH/2, 2, 0, Math.PI*2); ctx.fill()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace  = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

// ── Tekstur Langit (sky dome) ────────────────────────────────────
function buatTeksturLangit () {
  const W = 1024, H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')

  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0,    '#4880d5')
  g.addColorStop(0.28, '#6fa0de')
  g.addColorStop(0.55, '#aac8e8')
  g.addColorStop(0.80, '#d8e0d4')
  g.addColorStop(1,    '#ceb08a')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)

  // Cahaya matahari (glow)
  const sg = ctx.createRadialGradient(W*0.68, H*0.28, 0, W*0.68, H*0.28, 190)
  sg.addColorStop(0, 'rgba(255,252,218,0.82)')
  sg.addColorStop(1, 'rgba(255,240,200,0)')
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H)

  // Awan (puff clouds)
  const lukisAwan = (cx, cy, sk, al) => {
    for (let i = 0; i < 6 + Math.floor(Math.random()*5); i++) {
      const ox = (Math.random()-0.5)*68*sk
      const oy = (Math.random()-0.5)*18*sk
      const r  = (18 + Math.random()*22) * sk
      const cg = ctx.createRadialGradient(cx+ox, cy+oy, 0, cx+ox, cy+oy, r)
      cg.addColorStop(0, `rgba(255,255,255,${al})`)
      cg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.ellipse(cx+ox, cy+oy, r, r*0.62, 0, 0, Math.PI*2)
      ctx.fill()
    }
  }
  ;[[115,88,1.2,0.80],[340,68,1.0,0.75],[620,115,1.4,0.70],
    [850,80,1.0,0.76],[42,195,0.78,0.52],[700,205,0.88,0.52]
  ].forEach(a => lukisAwan(...a))

  // Awan cirrus (tipis)
  for (let i = 0; i < 14; i++) {
    const y = 28 + Math.random()*140
    const x = Math.random()*W
    const len = 80 + Math.random()*160
    const cg = ctx.createLinearGradient(x, y, x+len, y)
    cg.addColorStop(0, 'rgba(255,255,255,0)')
    cg.addColorStop(0.5, `rgba(255,255,255,${0.10 + Math.random()*0.10})`)
    cg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = cg
    ctx.fillRect(x, y, len, 2 + Math.random()*1.5)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ================================================================
//  FASE 1 — PERENCANAAN & SETUP PROYEK
//  Boilerplate: Scene, Renderer, Camera, OrbitControls
// ================================================================

// ── Renderer ─────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.shadowMap.enabled = true                         // Fase 3: aktifkan shadows
renderer.shadowMap.type    = THREE.PCFSoftShadowMap
renderer.outputColorSpace  = THREE.SRGBColorSpace
renderer.toneMapping       = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.12
document.body.appendChild(renderer.domElement)

// ── Scene ────────────────────────────────────────────────────────
const scene = new THREE.Scene()
scene.fog = new THREE.Fog(0xcfc8bc, 260, 950)

// Sky dome
const LANGIT = new THREE.Mesh(
  new THREE.SphereGeometry(880, 48, 32),
  new THREE.MeshBasicMaterial({ map: buatTeksturLangit(), side: THREE.BackSide, fog: false })
)
scene.add(LANGIT)

// ── Kamera (Fase 1: setup kamera) ───────────────────────────────
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 2000)
camera.position.set(85, 60, 120)
camera.lookAt(0, 10, 0)

// ── OrbitControls (Fase 1: user bisa memutar sudut pandang) ─────
const controls = new OrbitControls(camera, renderer.domElement)
controls.enableDamping  = true
controls.dampingFactor  = 0.06
controls.minDistance    = 12
controls.maxDistance    = 450
controls.maxPolarAngle  = Math.PI * 0.47
controls.target.set(0, 8, 0)

// ================================================================
//  FASE 3 — PENCAHAYAAN (LIGHTING)
//  DirectionalLight = simulasi cahaya matahari + cast shadow
// ================================================================

// HemisphereLight: cahaya langit + pantulan tanah (ambient natural)
const hemiLight = new THREE.HemisphereLight(0xb8d4ec, 0x7a9050, 0.65)
scene.add(hemiLight)

// DirectionalLight — simulasi matahari (Fase 3)
const matahari = new THREE.DirectionalLight(0xfff0d0, 2.1)
matahari.position.set(85, 140, 65)
matahari.castShadow = true
matahari.shadow.mapSize.width  = 2048    // resolusi shadow map
matahari.shadow.mapSize.height = 2048
matahari.shadow.camera.left   = -130
matahari.shadow.camera.right  =  130
matahari.shadow.camera.top    =  130
matahari.shadow.camera.bottom = -130
matahari.shadow.camera.near   =  10
matahari.shadow.camera.far    =  420
matahari.shadow.bias          = -0.001
scene.add(matahari)

// AmbientLight ringan agar area shadow tidak terlalu gelap
const ambLight = new THREE.AmbientLight(0xffe8c5, 0.22)
scene.add(ambLight)

// FillLight dari arah berlawanan (warna dingin)
const fillLight = new THREE.PointLight(0x88aacc, 0.38, 300)
fillLight.position.set(-65, 32, -45)
scene.add(fillLight)

// Disc visual matahari
const discMatahari = new THREE.Mesh(
  new THREE.SphereGeometry(11, 20, 20),
  new THREE.MeshBasicMaterial({ color: 0xfffae0, fog: false })
)
discMatahari.position.copy(matahari.position).normalize().multiplyScalar(780)
scene.add(discMatahari)

// ================================================================
//  FASE 3 — DUNIA FISIKA (CANNON-ES)
//  Setup gravitasi + material kontak
// ================================================================

const dunia = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) })
dunia.broadphase    = new CANNON.SAPBroadphase(dunia)
dunia.allowSleep    = true
dunia.defaultContactMaterial.friction    = 0.42
dunia.defaultContactMaterial.restitution = 0.14

// Material fisika: balok & tanah
const fisikaBalok  = new CANNON.Material('balok')
const fisikaTanah  = new CANNON.Material('tanah')

// Kontak balok–tanah
dunia.addContactMaterial(new CANNON.ContactMaterial(fisikaBalok, fisikaTanah, {
  friction: 0.52, restitution: 0.10
}))
// Kontak balok–balok
dunia.addContactMaterial(new CANNON.ContactMaterial(fisikaBalok, fisikaBalok, {
  friction: 0.46, restitution: 0.08
}))

// ── Tanah — RigidBody statis (Fase 3: tanah statis) ─────────────
const TANAH_BODY = new CANNON.Body({ mass: 0, material: fisikaTanah })
TANAH_BODY.addShape(new CANNON.Plane())
TANAH_BODY.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
dunia.addBody(TANAH_BODY)

// ── Mesh tanah (THREE) ───────────────────────────────────────────
const teksurTanah = buatTeksturTanah()
const meshTanah = new THREE.Mesh(
  new THREE.PlaneGeometry(420, 420, 64, 64),
  new THREE.MeshStandardMaterial({ map: teksurTanah, roughness: 0.92, metalness: 0 })
)
meshTanah.rotation.x = -Math.PI / 2
meshTanah.receiveShadow = true
scene.add(meshTanah)

// Tanah latar jauh (cakrawala)
const meshTanahJauh = new THREE.Mesh(
  new THREE.CircleGeometry(900, 48),
  new THREE.MeshStandardMaterial({ color: 0x7a9050, roughness: 1 })
)
meshTanahJauh.rotation.x = -Math.PI / 2
meshTanahJauh.position.y = -0.12
scene.add(meshTanahJauh)

// ── Grid helper (opsional) ───────────────────────────────────────
const gridHelper = new THREE.GridHelper(220, 22, 0x3a3020, 0x2a2015)
gridHelper.position.y = 0.12
gridHelper.material.transparent = true
gridHelper.material.opacity = 0.15
scene.add(gridHelper)

// ================================================================
//  FASE 3 — PROSEDURAL GEDUNG
//  For-loop menumpuk balok-balok membentuk struktur bangunan
// ================================================================

// Dimensi satu balok gedung
const BLK_W = 4.8   // lebar
const BLK_H = 2.5   // tinggi per lantai
const BLK_D = 4.8   // kedalaman

// Cache tekstur (dibuat sekali, reuse di semua balok)
const TEX_FASAD   = buatTeksturFasad()
const TEX_BETON   = buatTeksturBeton(200, 192, 180)
const TEX_ATAP    = buatTeksturBeton(155, 148, 140)

const semuaMeshBalok  = []   // daftar semua THREE.Mesh balok
const semuaBodyBalok  = []   // daftar semua CANNON.Body balok

// ── Fungsi pembuat satu balok (THREE + CANNON) ───────────────────
function buatBalok (x, y, z, w = BLK_W, h = BLK_H, d = BLK_D, texSisi = TEX_FASAD) {
  // THREE Mesh — multi-material: fasad di sisi, beton di atas/bawah
  const geo  = new THREE.BoxGeometry(w, h, d)
  const matSisi = new THREE.MeshStandardMaterial({ map: texSisi,  roughness: 0.78, metalness: 0.04 })
  const matAtap = new THREE.MeshStandardMaterial({ map: TEX_ATAP, roughness: 0.90, metalness: 0.00 })
  const mesh = new THREE.Mesh(geo, [matSisi, matSisi, matAtap, matAtap, matSisi, matSisi])
  mesh.position.set(x, y, z)
  mesh.castShadow    = true
  mesh.receiveShadow = true
  scene.add(mesh)

  // CANNON Body — RigidBody dinamis (Fase 3: balok gedung dinamis)
  const body = new CANNON.Body({
    mass            : 130,        // kg
    material        : fisikaBalok,
    linearDamping   : 0.07,
    angularDamping  : 0.12
  })
  body.addShape(new CANNON.Box(new CANNON.Vec3(w/2, h/2, d/2)))
  body.position.set(x, y, z)
  body.allowSleep = true
  dunia.addBody(body)

  semuaMeshBalok.push(mesh)
  semuaBodyBalok.push(body)
}

// ── Konfigurasi posisi bangunan di scene ─────────────────────────
// Format: { cx, cz, lantai, isCluster }
// cx/cz = posisi pusat bangunan, lantai = jumlah lantai
// isCluster = 3 bangunan bersebelahan (ruko/townhouse)

const KONFIGURASI_GEDUNG = [
  // Cluster A — 3 ruko bersebelahan (kiri)
  { cx: -26,                  cz:  0, lantai: 5, cluster: true  },
  { cx: -26 + BLK_W + 0.28,  cz:  0, lantai: 4, cluster: true  },
  { cx: -26 + (BLK_W+0.28)*2,cz:  0, lantai: 6, cluster: true  },

  // Bangunan solo (kiri jauh)
  { cx: -58, cz:  24, lantai: 4, cluster: false },
  { cx: -58, cz: -20, lantai: 3, cluster: false },

  // Cluster B — 3 ruko (kanan)
  { cx:  22,                  cz: -30, lantai: 5, cluster: true  },
  { cx:  22 + BLK_W + 0.28,  cz: -30, lantai: 5, cluster: true  },
  { cx:  22 + (BLK_W+0.28)*2,cz: -30, lantai: 4, cluster: true  },

  // Bangunan solo (kanan jauh)
  { cx:  55, cz:  22, lantai: 6, cluster: false },
  { cx:  55, cz: -18, lantai: 3, cluster: false },

  // Cluster C — 3 ruko (belakang)
  { cx:  -8,                  cz:  50, lantai: 4, cluster: true  },
  { cx:  -8 + BLK_W + 0.28,  cz:  50, lantai: 5, cluster: true  },
  { cx:  -8 + (BLK_W+0.28)*2,cz:  50, lantai: 4, cluster: true  },

  // Solo belakang
  { cx:  40, cz:  54, lantai: 3, cluster: false },
  { cx: -50, cz:  52, lantai: 5, cluster: false },
]

// ── Loop prosedural membangun semua gedung (Fase 3) ──────────────
function bangunSemuaGedung () {
  KONFIGURASI_GEDUNG.forEach(cfg => {
    // For-loop: tumpuk balok dari lantai 0 ke lantai teratas
    for (let lantai = 0; lantai < cfg.lantai; lantai++) {
      const y = BLK_H / 2 + lantai * BLK_H   // posisi Y tiap lantai
      buatBalok(cfg.cx, y, cfg.cz, BLK_W, BLK_H, BLK_D, TEX_FASAD)
    }

    // Parapet / pelat atap (lebih tipis dari balok)
    const yAtap = cfg.lantai * BLK_H + 0.20
    buatBalok(cfg.cx, yAtap, cfg.cz, BLK_W + 0.22, 0.38, BLK_D + 0.22, TEX_BETON)

    // Tangki air di atap (hanya gedung ≥ 4 lantai)
    if (cfg.lantai >= 4) {
      const tangkiGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.3, 12)
      const tangkiMat = new THREE.MeshStandardMaterial({ color: 0x6a737a, roughness: 0.6, metalness: 0.35 })
      const tangkiMesh = new THREE.Mesh(tangkiGeo, tangkiMat)
      tangkiMesh.position.set(cfg.cx + 1.1, cfg.lantai * BLK_H + 0.65 + 0.38, cfg.cz + 0.8)
      tangkiMesh.castShadow = true
      scene.add(tangkiMesh)
    }
  })
}
bangunSemuaGedung()

// ================================================================
//  SEISMIC WAVES — Visualisasi cincin gelombang (torus 3D)
// ================================================================

const daftarGelombang = []

function spawnGelombang (warna, tebal = 0.55, yPos = 0.65) {
  const geo  = new THREE.TorusGeometry(1, tebal, 12, 96)
  const mat  = new THREE.MeshBasicMaterial({ color: warna, transparent: true, opacity: 0.92 })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = Math.PI / 2
  mesh.position.y = yPos
  scene.add(mesh)
  daftarGelombang.push({ mesh, mat, radius: 0.1, opacity: 0.92, aktif: true })
}

// ================================================================
//  RETAKAN TANAH — muncul saat gempa kuat
// ================================================================

const daftarRetakan = []

function spawnRetakan (mag) {
  const jumlah = Math.floor((mag - 4.5) * 5)
  for (let i = 0; i < jumlah; i++) {
    const sudut = Math.random() * Math.PI * 2
    let cx = Math.cos(sudut) * Math.random() * 14
    let cz = Math.sin(sudut) * Math.random() * 14
    let arah = sudut + (Math.random() - 0.5) * 0.5
    const panjang = 10 + Math.random() * 22
    const titik = []
    for (let s = 0; s <= 7; s++) {
      titik.push(new THREE.Vector3(cx, 0.38, cz))
      arah += (Math.random() - 0.5) * 0.55
      cx += Math.cos(arah) * (panjang / 7)
      cz += Math.sin(arah) * (panjang / 7)
    }
    const geo  = new THREE.BufferGeometry().setFromPoints(titik)
    const mat  = new THREE.LineBasicMaterial({ color: 0x180c04, transparent: true, opacity: 0.90 })
    const line = new THREE.Line(geo, mat)
    scene.add(line)
    daftarRetakan.push(line)
  }
}

// ================================================================
//  SISTEM PARTIKEL — Debu & Puing (Fase 3: particle system)
// ================================================================

const JML_PARTIKEL = 2800
const posPartikel  = new Float32Array(JML_PARTIKEL * 3)
const velPartikel  = Array.from({ length: JML_PARTIKEL }, () => ({ x:0, y:0, z:0 }))
const lifePartikel = new Float32Array(JML_PARTIKEL)

const geoPartikel = new THREE.BufferGeometry()
for (let i = 0; i < JML_PARTIKEL; i++) posPartikel[i*3+1] = -250   // sembunyikan awal
geoPartikel.setAttribute('position', new THREE.BufferAttribute(posPartikel, 3))

const partikelMesh = new THREE.Points(geoPartikel,
  new THREE.PointsMaterial({
    color: 0xcdb89a, size: 0.58, transparent: true,
    opacity: 0.55, sizeAttenuation: true, depthWrite: false
  })
)
scene.add(partikelMesh)

function spawnDebu (jumlah = 280) {
  let n = 0
  for (let i = 0; i < JML_PARTIKEL && n < jumlah; i++) {
    if (lifePartikel[i] <= 0) {
      const a = Math.random() * Math.PI * 2
      const d = Math.random() * 38
      posPartikel[i*3]   = Math.cos(a) * d
      posPartikel[i*3+1] = Math.random() * 4
      posPartikel[i*3+2] = Math.sin(a) * d
      velPartikel[i] = {
        x: (Math.random()-0.5)*0.72,
        y:  Math.random()*1.15 + 0.22,
        z: (Math.random()-0.5)*0.72
      }
      lifePartikel[i] = 1.0
      n++
    }
  }
  geoPartikel.attributes.position.needsUpdate = true
}

function updateDebu (dt) {
  for (let i = 0; i < JML_PARTIKEL; i++) {
    if (lifePartikel[i] > 0) {
      lifePartikel[i] -= dt * 0.36
      posPartikel[i*3]   += velPartikel[i].x
      posPartikel[i*3+1] += velPartikel[i].y
      posPartikel[i*3+2] += velPartikel[i].z
      velPartikel[i].y   -= 0.018          // gravitasi sederhana
      if (lifePartikel[i] <= 0) posPartikel[i*3+1] = -250
    }
  }
  geoPartikel.attributes.position.needsUpdate = true
}

// ================================================================
//  SEISMOGRAF REAL-TIME (Canvas 2D)
// ================================================================

const seismoCanvas = document.getElementById('seismo-canvas')
const sCtx = seismoCanvas.getContext('2d')
const dataSeismo = new Array(360).fill(0)

function updateSeismo (amp) {
  dataSeismo.shift()
  dataSeismo.push(amp)
  sCtx.fillStyle = 'rgba(8,4,2,0.96)'
  sCtx.fillRect(0, 0, 360, 68)
  sCtx.strokeStyle = '#ff6622'
  sCtx.lineWidth = 1.6
  sCtx.beginPath()
  dataSeismo.forEach((v, i) => i === 0 ? sCtx.moveTo(i, 34 - v*26) : sCtx.lineTo(i, 34 - v*26))
  sCtx.stroke()
  sCtx.strokeStyle = 'rgba(255,100,30,0.18)'
  sCtx.lineWidth = 0.5
  sCtx.beginPath(); sCtx.moveTo(0,34); sCtx.lineTo(360,34); sCtx.stroke()
}

// ================================================================
//  HUD RICHTER
// ================================================================

const elR     = document.getElementById('r-value')
const elLbl   = document.getElementById('r-label')
const elNeedle= document.getElementById('r-needle')
const LABEL_MAG = ['','Mikro','Mikro','Sangat Ringan','Ringan',
                   'Sedang','Kuat','Sangat Kuat','Dahsyat','Luar Biasa']

function updateRichter (m) {
  elR.textContent   = m.toFixed(1)
  elLbl.textContent = LABEL_MAG[Math.min(9, Math.floor(m))] || 'Ekstrem'
  elR.style.color   = m < 4 ? '#22ee88' : m < 6 ? '#ffcc00' : '#ff2200'
  elNeedle.style.left = Math.min(100, ((m - 1) / 8) * 100) + '%'
}

// ================================================================
//  lil-gui — PARAMETER SIMULASI (Fase 1: GUI)
// ================================================================

const param = {
  magnitudo        : 6.5,
  kedalaman        : 30,
  kecepatanGelombang: 1.0,
  intensitasDeformasi: 1.0,
  jenisSesar       : 'Normal',
  tampilPartikel   : true,
  tampilRetakan    : true,
  'PICU GEMPA 🌍'  : () => piculGempa(),
  'Reset Scene 🔄' : () => resetScene(),
}

const gui = new GUI({ title: '⚙️ Parameter Simulasi' })
gui.add(param, 'magnitudo',          1, 9,   0.1).name('Magnitudo (SR)')
gui.add(param, 'kedalaman',          5, 100, 5  ).name('Kedalaman Hiposenter (km)')
gui.add(param, 'kecepatanGelombang', 0.2, 3, 0.1).name('Kecepatan Gelombang')
gui.add(param, 'intensitasDeformasi',0.3, 3, 0.1).name('Intensitas Deformasi Tanah')
gui.add(param, 'jenisSesar', ['Normal','Naik','Geser']).name('Jenis Sesar')
gui.add(param, 'tampilPartikel').name('Tampilkan Partikel Debu').onChange(v => { partikelMesh.visible = v })
gui.add(param, 'tampilRetakan').name('Tampilkan Retakan Tanah')

const folder = gui.addFolder('🎮 Aksi')
folder.add(param, 'PICU GEMPA 🌍')
folder.add(param, 'Reset Scene 🔄')
folder.open()

// ================================================================
//  FASE 1 — DESAIN MEKANIK SIMULASI GEMPA
//  Menggunakan fungsi Sinus/Cosinus untuk osilasi bolak-balik
//  dikombinasikan dengan gaya fisika Cannon-ES
// ================================================================

// Deformasi terrain (vertex displacement ground mesh)
const posOrigTanah = []
const atribPosGround = meshTanah.geometry.attributes.position
for (let i = 0; i < atribPosGround.count; i++) {
  posOrigTanah.push({ x: atribPosGround.getX(i), y: atribPosGround.getY(i), z: atribPosGround.getZ(i) })
}

function deformasiTanah (t, mag, dep) {
  const intensitas = ((mag - 1) / 8) * param.intensitasDeformasi
  const radiusGelombang = t * 28 * param.kecepatanGelombang
  for (let i = 0; i < atribPosGround.count; i++) {
    const ox = posOrigTanah[i].x, oz = posOrigTanah[i].z
    const dist = Math.sqrt(ox*ox + oz*oz)
    // Gaussian envelope: gelombang paling kuat di radius depan
    const env  = Math.exp(-Math.pow(dist - radiusGelombang, 2) / (dep * 2.5)) * Math.exp(-dist / 105)
    // SIN: osilasi vertikal (Fase 1: sin/cos bolak-balik)
    atribPosGround.setY(i, posOrigTanah[i].y + Math.sin(dist * 0.28 - t * 8) * env * intensitas * 5.5)
  }
  atribPosGround.needsUpdate = true
  meshTanah.geometry.computeVertexNormals()
}

function resetDeformasiTanah () {
  for (let i = 0; i < atribPosGround.count; i++) atribPosGround.setY(i, posOrigTanah[i].y)
  atribPosGround.needsUpdate = true
  meshTanah.geometry.computeVertexNormals()
}

// Terapkan gaya fisika ke semua balok gedung saat gempa
function terapkanGayaGempa (t, mag) {
  const intensitas = (mag - 1) / 8
  const gayaDasar  = 480 * intensitas

  semuaBodyBalok.forEach((body) => {
    // Bangunkan body yang tidur
    if (body.sleepState === CANNON.Body.SLEEPING) body.wakeUp()

    const dist       = Math.sqrt(body.position.x**2 + body.position.z**2)
    const faktorJarak = Math.exp(-dist / 65)
    const rx = (Math.random() - 0.5)
    const rz = (Math.random() - 0.5)

    // Fase P-wave: gaya vertikal (SIN vertikal)
    if (faseGempa === 1 || faseGempa === 2) {
      const ampP = intensitas * Math.exp(-Math.max(0, t - 0.5) * 2.6)
      body.applyForce(
        new CANNON.Vec3(0, gayaDasar * ampP * faktorJarak * 3.8, 0),
        body.position
      )
    }

    // Fase S-wave: gaya horizontal pakai SIN & COS (Fase 1: osilasi bolak-balik)
    if (faseGempa === 3 || faseGempa === 4) {
      const ampS = intensitas * Math.exp(-Math.max(0, t - 1.2)) * Math.sin(t * 10)
      const fH   = gayaDasar * Math.abs(ampS) * faktorJarak * 3.0
      body.applyForce(
        new CANNON.Vec3(
          Math.cos(t * 8) * fH * (0.5 + rx),   // komponen X pakai COS
          0,
          Math.sin(t * 8) * fH * (0.5 + rz)    // komponen Z pakai SIN
        ),
        new CANNON.Vec3(body.position.x, body.position.y + 0.8, body.position.z)
      )
    }

    // Fase Surface wave: osilasi gabungan paling merusak
    if (faseGempa === 4) {
      const ampSurf = intensitas * Math.exp(-Math.max(0, t - 3) * 0.58) * Math.sin(t * 4)
      body.applyForce(
        new CANNON.Vec3(
          ampSurf * gayaDasar * 0.42 * rx,
          ampSurf * gayaDasar * 0.27,
          ampSurf * gayaDasar * 0.42 * rz
        ),
        body.position
      )
    }
  })
}

// ================================================================
//  STATE MESIN GEMPA
// ================================================================

let gempaAktif = false
let waktuGempa = 0
let faseGempa  = 0   // 0=idle | 1=ruptur | 2=P-wave | 3=S-wave | 4=Surface | 5=decay
let spawned    = { p: false, s: false, surf: false }

// ── Banner fase ──────────────────────────────────────────────────
const elBanner  = document.getElementById('banner')
let bannerTimer = null
function tampilBanner (teks) {
  elBanner.textContent = teks
  elBanner.style.opacity = '1'
  clearTimeout(bannerTimer)
  bannerTimer = setTimeout(() => { elBanner.style.opacity = '0' }, 1900)
}

// ── Picu gempa ───────────────────────────────────────────────────
function piculGempa () {
  if (gempaAktif) return
  gempaAktif = true; waktuGempa = 0; faseGempa = 1
  spawned = { p: false, s: false, surf: false }
  // Bersihkan gelombang lama
  daftarGelombang.forEach(r => scene.remove(r.mesh))
  daftarGelombang.length = 0
}

// ── Reset scene ──────────────────────────────────────────────────
function resetScene () {
  gempaAktif = false; waktuGempa = 0; faseGempa = 0
  spawned = { p: false, s: false, surf: false }

  // Hapus semua mesh & body balok dari scene & dunia fisika
  semuaMeshBalok.forEach(m => scene.remove(m))
  semuaBodyBalok.forEach(b => dunia.removeBody(b))
  semuaMeshBalok.length = 0
  semuaBodyBalok.length = 0

  // Hapus gelombang & retakan
  daftarGelombang.forEach(r => scene.remove(r.mesh)); daftarGelombang.length = 0
  daftarRetakan.forEach(c => scene.remove(c));         daftarRetakan.length = 0

  // Reset partikel
  for (let i = 0; i < JML_PARTIKEL; i++) { posPartikel[i*3+1] = -250; lifePartikel[i] = 0 }
  geoPartikel.attributes.position.needsUpdate = true

  resetDeformasiTanah()
  dataSeismo.fill(0)
  updateRichter(0)

  // Bangun ulang gedung
  bangunSemuaGedung()
}

// ================================================================
//  LOOP ANIMASI UTAMA
// ================================================================

const clock = new THREE.Clock()
updateRichter(0)

function animate () {
  requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.05)

  controls.update()

  // ── Update fase gempa ─────────────────────────────────────────
  if (gempaAktif) {
    waktuGempa += dt * param.kecepatanGelombang
    const mag = param.magnitudo

    // FASE 1 — Ruptur awal (0 – 0.5 detik)
    if (faseGempa === 1) {
      terapkanGayaGempa(waktuGempa, mag)
      if (!spawned.p && waktuGempa > 0.2) {
        spawnGelombang(0xff4422, 0.50, 0.65)   // Gelombang P
        if (mag >= 5) spawnDebu(300)
        spawned.p = true
        tampilBanner('⚡ GELOMBANG P — PRIMER')
      }
      if (waktuGempa > 0.5) faseGempa = 2
    }

    // FASE 2 — P-wave menjalar (0.5 – 1.2 detik)
    if (faseGempa === 2) {
      terapkanGayaGempa(waktuGempa, mag)
      deformasiTanah(waktuGempa, mag, param.kedalaman)
      if (waktuGempa > 1.2) { faseGempa = 3; tampilBanner('🌊 GELOMBANG S — SEKUNDER') }
    }

    // FASE 3 — S-wave (1.2 – 3.0 detik) — paling berbahaya untuk bangunan
    if (faseGempa === 3) {
      terapkanGayaGempa(waktuGempa, mag)
      deformasiTanah(waktuGempa, mag, param.kedalaman)
      if (!spawned.s) {
        spawnGelombang(0x3399ff, 0.65, 0.65)   // Gelombang S
        spawnGelombang(0xff4422, 0.42, 0.65)   // P kedua
        if (mag >= 5.5) spawnDebu(360)
        if (mag >= 5.5 && param.tampilRetakan) spawnRetakan(mag)
        spawned.s = true
      }
      if (waktuGempa > 3.0) { faseGempa = 4; tampilBanner('🔴 GELOMBANG PERMUKAAN') }
    }

    // FASE 4 — Surface wave (3.0 – 6.5 detik)
    if (faseGempa === 4) {
      terapkanGayaGempa(waktuGempa, mag)
      deformasiTanah(waktuGempa, mag, param.kedalaman)
      if (!spawned.surf) {
        spawnGelombang(0xffcc00, 0.82, 0.72)   // Gelombang Permukaan 1
        spawnGelombang(0xffdd44, 0.62, 1.08)   // Gelombang Permukaan 2
        if (mag >= 5) spawnDebu(220)
        spawned.surf = true
      }
      if (waktuGempa > 6.5) faseGempa = 5
    }

    // FASE 5 — Decay / meredam (6.5 – 9 detik)
    if (faseGempa === 5 && waktuGempa > 9.0) {
      gempaAktif = false
      resetDeformasiTanah()
      updateRichter(0)
      tampilBanner('✅ Gempa Selesai')
    }

    // ── Live Richter display ─────────────────────────────────────
    const rGelombang = waktuGempa * 28 * param.kecepatanGelombang
    const distRef    = 22
    const ampLive    = (mag - 1) / 8 * Math.exp(-Math.pow(distRef - rGelombang, 2) / 280) * Math.sin(waktuGempa * 12)
    const magLive    = Math.max(0, param.magnitudo * Math.exp(-Math.pow(distRef - rGelombang, 2) / 900))
    updateRichter(magLive)
    updateSeismo(ampLive)
  } else {
    updateSeismo(0)
  }

  // ── Step fisika Cannon-ES ─────────────────────────────────────
  dunia.step(1 / 60, dt, 3)

  // ── Sinkronisasi posisi THREE mesh ← CANNON body ─────────────
  semuaBodyBalok.forEach((body, i) => {
    if (semuaMeshBalok[i]) {
      semuaMeshBalok[i].position.copy(body.position)
      semuaMeshBalok[i].quaternion.copy(body.quaternion)
    }
  })

  // ── Perluas cincin gelombang ──────────────────────────────────
  daftarGelombang.forEach(ring => {
    if (!ring.aktif) return
    ring.radius  += dt * 27 * param.kecepatanGelombang
    ring.opacity -= dt * 0.11
    if (ring.opacity <= 0 || ring.radius > 160) {
      ring.aktif = false; scene.remove(ring.mesh); return
    }
    ring.mesh.scale.set(ring.radius, ring.radius, 1)
    ring.mat.opacity = Math.max(0, ring.opacity)
  })

  // ── Update partikel debu ──────────────────────────────────────
  updateDebu(dt)

  renderer.render(scene, camera)
}

// ================================================================
//  KEYBOARD CONTROLS
// ================================================================

document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); piculGempa() }
  if (e.code === 'KeyR')  resetScene()
})

// ================================================================
//  TOMBOL START — sembunyikan splash lalu mulai animasi
// ================================================================

document.getElementById('btn-start').addEventListener('click', () => {
  document.getElementById('splash').style.display = 'none'
  animate()
})

// ── Resize handler ────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

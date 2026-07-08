# 🌍 Simulasi Gempa Bumi 3D
**UAS Grafika Komputer — Syafina (2441047) — STT Mandala Bandung**

## Tech Stack
| Library | Fungsi |
|---|---|
| **Three.js** | Rendering 3D & WebGL |
| **Cannon-ES** | Physics Engine (gravitasi, rigid body, tumbukan) |
| **lil-gui** | GUI panel parameter interaktif |
| **Vite** | Build tool & dev server |

---

## Cara Install & Run

### 1. Install Node.js
Download di https://nodejs.org → pilih versi **LTS**

### 2. Buka folder project di VS Code
```
File → Open Folder → pilih folder "gempa-vite"
```

### 3. Buka Terminal di VS Code
```
Terminal → New Terminal
```

### 4. Install semua dependencies
```bash
npm install
```
> Perintah ini akan mengunduh three, cannon-es, lil-gui, dan vite ke folder `node_modules/`

### 5. Jalankan dev server
```bash
npm run dev
```
> Browser otomatis terbuka di `http://localhost:5173`

### 6. Klik tombol "MULAI SIMULASI" di layar
> Lalu klik **PICU GEMPA** di GUI panel kanan atas, atau tekan **Space**

---

## Kontrol
| Input | Fungsi |
|---|---|
| 🖱 Drag mouse | Putar kamera (OrbitControls) |
| 🖱 Scroll | Zoom in / out |
| ⌨ Space | Picu Gempa |
| ⌨ R | Reset seluruh scene |
| GUI panel | Atur magnitudo, kedalaman, jenis sesar, dll |

---

## Build untuk Submission
```bash
npm run build
```
> Hasil ada di folder `dist/` — zip dan kumpulkan

---

## Struktur Project
```
gempa-vite/
├── index.html          ← Entry point (HTML + CSS UI)
├── package.json        ← Daftar dependency
├── vite.config.js      ← Konfigurasi Vite
├── README.md           ← Panduan ini
└── src/
    └── main.js         ← Seluruh kode simulasi (Three.js + Cannon-ES)
```

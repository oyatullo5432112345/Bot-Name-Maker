// 3D javon. 3D ishlamasa (eski qurilma yoki xato) kitoblar oddiy ro'yxatda ochiladi.
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BookOpen } from "lucide-react";
import { CREAM, PANEL, btn, type Book } from "./library-shared";

const BG = "#0E1230";

function webglSupported(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// ── Kitob yuzi: muqova rasmi, bo'lmasa nomi ───────────────────────────────
const FACE_W = 256, FACE_H = 384;

function drawTitle(ctx: CanvasRenderingContext2D, title: string, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  ctx.strokeStyle = "rgba(14,18,48,0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, FACE_W - 32, FACE_H - 32);
  ctx.fillStyle = BG;
  ctx.font = "800 34px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines: string[] = [];
  for (const word of title.split(/\s+/)) {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && ctx.measureText(joined).width <= FACE_W - 56) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  const shown = lines.slice(0, 7);
  shown.forEach((line, i) => ctx.fillText(line, FACE_W / 2, FACE_H / 2 + (i - (shown.length - 1) / 2) * 42, FACE_W - 48));
}

function useFace(book: Book, color: string): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = FACE_W;
    canvas.height = FACE_H;
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => {
    const ctx = (texture.image as HTMLCanvasElement).getContext("2d")!;
    drawTitle(ctx, book.title, color);
    texture.needsUpdate = true;
    if (!book.cover_url) return;
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous"; // ruxsat bermagan saytdagi rasm yuklanmaydi: nomi qoladi
    img.onload = () => {
      if (!active) return;
      const scale = Math.max(FACE_W / img.width, FACE_H / img.height);
      ctx.drawImage(img, (FACE_W - img.width * scale) / 2, (FACE_H - img.height * scale) / 2, img.width * scale, img.height * scale);
      texture.needsUpdate = true;
    };
    img.src = book.cover_url;
    return () => { active = false; };
  }, [texture, book.title, book.cover_url, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Book3D({ book, position, onClick }: { book: Book; position: [number, number, number]; onClick: () => void }) {
  const [hovered, setHover] = useState(false);
  const ref = useRef<THREE.Group>(null);
  const color = book.my_borrow?.quiz_passed ? "#1EA896" : "#E8B04B";
  const face = useFace(book, color);

  useFrame(() => {
    if (ref.current) ref.current.position.z += ((hovered ? 0.2 : 0) - ref.current.position.z) * 0.15;
  });

  return (
    <group position={position}>
      <group
        ref={ref}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
      >
        <mesh>
          <boxGeometry args={[0.8, 1.2, 0.15]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[0.8, 1.2]} />
          <meshBasicMaterial map={face} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

// ── Javon: kitoblar uch qatorda, ustunlar soni ekran eniga qarab ──────────
const ROWS = 3, COL_GAP = 1.1, ROW_GAP = 1.6;

function Shelves({ books, onSelect }: { books: Book[]; onSelect: (book: Book) => void }) {
  const { size } = useThree();
  const cols = columnsFor(size.width, size.height);
  const width = cols * COL_GAP + 0.3;
  return (
    <>
      <mesh position={[0, 0, -0.3]}>
        <boxGeometry args={[width, ROWS * ROW_GAP + 0.2, 0.1]} />
        <meshStandardMaterial color="#3B2D63" roughness={0.9} />
      </mesh>
      {Array.from({ length: ROWS }, (_, r) => (
        <mesh key={r} position={[0, (1 - r) * ROW_GAP - 0.75, 0]}>
          <boxGeometry args={[width, 0.1, 0.7]} />
          <meshStandardMaterial color="#6B4FA0" roughness={0.8} />
        </mesh>
      ))}
      {books.map((book, i) => (
        <Book3D
          key={book.id}
          book={book}
          position={[((i % cols) - (cols - 1) / 2) * COL_GAP, (1 - Math.floor(i / cols)) * ROW_GAP - 0.1, 0]}
          onClick={() => onSelect(book)}
        />
      ))}
    </>
  );
}

const columnsFor = (width: number, height: number) => (width < height * 1.15 ? 3 : 6);

// 3D qo'llab-quvvatlanmasa — oddiy ro'yxat (kitoblar baribir ochiladi)
function FlatFallback({ books, onSelect }: { books: Book[]; onSelect: (b: Book) => void }) {
  return (
    <div style={{ background: BG, height: "100%", overflowY: "auto", padding: 16, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12, alignContent: "start" }}>
      <div style={{ gridColumn: "1 / -1", color: "rgba(243,238,226,0.6)", fontSize: 12 }}>
        Bu qurilmada 3D ko'rinish qo'llab-quvvatlanmaydi. Kitoblar ro'yxati:
      </div>
      {books.map((b) => (
        <button
          key={b.id}
          onClick={() => onSelect(b)}
          style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: 10, color: "#F3EEE2", textAlign: "left", cursor: "pointer" }}
        >
          <div style={{ aspectRatio: "3/4", borderRadius: 8, background: "#1B2150", display: "grid", placeItems: "center", marginBottom: 6, overflow: "hidden" }}>
            {b.cover_url ? <img src={b.cover_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <BookOpen size={28} color="#E8B04B" />}
          </div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{b.title}</div>
        </button>
      ))}
    </div>
  );
}

// ── Asosiy 3D ─────────────────────────────────────────────────────────
export default function BookShelf3D({ books, onSelect }: { books: Book[]; onSelect: (book: Book) => void }) {
  const [supported] = useState(() => webglSupported());
  const [perPage, setPerPage] = useState(ROWS * 3);
  const [page, setPage] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setPerPage(ROWS * columnsFor(box.clientWidth, box.clientHeight)));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const pages = Math.max(1, Math.ceil(books.length / perPage));
  const current = Math.min(page, pages - 1);

  const flat = <FlatFallback books={books} onSelect={onSelect} />;
  if (!supported) return flat;

  return (
    <SceneBoundary fallback={flat}>
    <div ref={boxRef} style={{ position: "relative", width: "100%", height: "100%", background: BG }}>
      <Canvas
        camera={{ position: [0, 0, 6], fov: 50 }}
        dpr={[1, 1.5]}
        shadows={false}
        gl={{ antialias: false, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.setClearColor(BG, 1);
        }}
      >
        <color attach="background" args={[BG]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 5, 5]} intensity={0.8} />
        <pointLight position={[-5, 5, -5]} intensity={0.5} color="#E8B04B" />

        <Shelves books={books.slice(current * perPage, (current + 1) * perPage)} onSelect={onSelect} />

        <OrbitControls
          enablePan={false}
          enableZoom={true}
          minDistance={4}
          maxDistance={10}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 1.8}
          minAzimuthAngle={-Math.PI / 5}
          maxAzimuthAngle={Math.PI / 5}
        />
      </Canvas>
      {pages > 1 && (
        <div style={{ position: "absolute", bottom: 8, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 10, zIndex: 20, fontSize: 13, fontWeight: 700 }}>
          <button style={btn(PANEL, CREAM)} disabled={current === 0} onClick={() => setPage(current - 1)}>Oldingi</button>
          {current + 1} / {pages}
          <button style={btn(PANEL, CREAM)} disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Keyingi</button>
        </div>
      )}
    </div>
    </SceneBoundary>
  );
}

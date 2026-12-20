import React, { useMemo, useRef, useState } from 'react';
import {
  Compass,
  Edit3,
  Eraser,
  Eye,
  ImagePlus,
  MapPin,
  Move,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  ExcavationSeed,
  MapItemKind,
  MapItemTint,
  MemoryEntry,
  MemoryRoom,
  PlaceMeta,
  SketchStroke,
} from '../types';

interface Props {
  rooms: MemoryRoom[];
  memories: MemoryEntry[];
  placeMeta: Record<string, PlaceMeta>;
  onSaveRooms: (rooms: MemoryRoom[]) => void;
  onSavePlaceMeta: (next: Record<string, PlaceMeta>) => void;
  onStartFromRoom: (seed: ExcavationSeed) => void;
  onInspectMemory: (memory: MemoryEntry) => void;
}

type CanvasTool = 'explore' | 'arrange' | 'sketch';

const KIND_LABELS: Record<MapItemKind, string> = {
  room: 'Oda / Alan',
  object: 'Eşya / Nesne',
  window: 'Kapı / Pencere',
  person: 'Kişi / Konum',
};

const TINT_LABELS: Record<MapItemTint, string> = {
  neutral: 'Kağıt',
  sage: 'Adaçayı',
  amber: 'Sıcak Kum',
  sky: 'Gökyüzü',
};

/**
 * Compresses an uploaded personal photo locally in-browser so it never leaves the device
 * and stays lightweight inside localStorage.
 */
function compressLocalPhoto(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image_failed'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas_failed'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const HomeMapView: React.FC<Props> = ({
  rooms,
  memories,
  placeMeta,
  onSaveRooms,
  onSavePlaceMeta,
  onStartFromRoom,
  onInspectMemory,
}) => {
  const places = useMemo(() => {
    const set = new Set(rooms.map((r) => r.placeName));
    return Array.from(set);
  }, [rooms]);

  const [activePlace, setActivePlace] = useState<string>(places[0] ?? 'Çocukluk Evi');
  const placeRooms = rooms.filter((r) => r.placeName === activePlace);
  const currentMeta: PlaceMeta = placeMeta[activePlace] ?? { strokes: [] };

  const [selectedRoomId, setSelectedRoomId] = useState<string>(placeRooms[0]?.id ?? '');
  const [tool, setTool] = useState<CanvasTool>('explore');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newPlaceName, setNewPlaceName] = useState(activePlace);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomNote, setNewRoomNote] = useState('');
  const [newKind, setNewKind] = useState<MapItemKind>('room');
  const [newTint, setNewTint] = useState<MapItemTint>('neutral');

  const [activeStroke, setActiveStroke] = useState<SketchStroke | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const interactRef = useRef<{
    mode: 'drag' | 'resize';
    roomId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const selectedRoom =
    placeRooms.find((r) => r.id === selectedRoomId) ?? placeRooms[0] ?? null;

  const roomMemories = selectedRoom
    ? memories.filter((m) => m.roomId === selectedRoom.id)
    : [];

  const countForRoom = (roomId: string) =>
    memories.filter((m) => m.roomId === roomId).length;

  const updateCurrentPlaceMeta = (updater: (prev: PlaceMeta) => PlaceMeta) => {
    const prev = placeMeta[activePlace] ?? { strokes: [] };
    onSavePlaceMeta({
      ...placeMeta,
      [activePlace]: updater(prev),
    });
  };

  const toBoardPct = (clientX: number, clientY: number): [number, number] | null => {
    const board = boardRef.current;
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  };

  const handleBoardPointerDown = (e: React.PointerEvent) => {
    if (tool !== 'sketch') return;
    const pt = toBoardPct(e.clientX, e.clientY);
    if (!pt) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setActiveStroke({ id: `st-${Date.now()}`, points: [pt] });
  };

  const handleRoomPointerDown = (e: React.PointerEvent, room: MemoryRoom) => {
    if (tool === 'sketch') return;
    e.stopPropagation();
    setSelectedRoomId(room.id);
    if (tool !== 'arrange') return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    interactRef.current = {
      mode: 'drag',
      roomId: room.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: room.x,
      origY: room.y,
      origW: room.w,
      origH: room.h,
    };
  };

  const handleResizePointerDown = (e: React.PointerEvent, room: MemoryRoom) => {
    e.stopPropagation();
    setSelectedRoomId(room.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    interactRef.current = {
      mode: 'resize',
      roomId: room.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: room.x,
      origY: room.y,
      origW: room.w,
      origH: room.h,
    };
  };

  const handleBoardPointerMove = (e: React.PointerEvent) => {
    if (tool === 'sketch' && activeStroke) {
      const pt = toBoardPct(e.clientX, e.clientY);
      if (!pt) return;
      const last = activeStroke.points[activeStroke.points.length - 1];
      if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.8) return;
      setActiveStroke({ ...activeStroke, points: [...activeStroke.points, pt] });
      return;
    }

    const d = interactRef.current;
    const board = boardRef.current;
    if (!d || !board) return;
    const rect = board.getBoundingClientRect();
    const dxPct = ((e.clientX - d.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - d.startClientY) / rect.height) * 100;

    onSaveRooms(
      rooms.map((r) => {
        if (r.id !== d.roomId) return r;
        if (d.mode === 'drag') {
          const nextX = Math.max(1, Math.min(99 - r.w, Math.round(d.origX + dxPct)));
          const nextY = Math.max(1, Math.min(99 - r.h, Math.round(d.origY + dyPct)));
          return { ...r, x: nextX, y: nextY };
        }
        const nextW = Math.max(14, Math.min(98 - r.x, Math.min(80, Math.round(d.origW + dxPct))));
        const nextH = Math.max(12, Math.min(98 - r.y, Math.min(70, Math.round(d.origH + dyPct))));
        return { ...r, w: nextW, h: nextH };
      })
    );
  };

  const handleBoardPointerUp = () => {
    if (tool === 'sketch' && activeStroke) {
      if (activeStroke.points.length >= 2) {
        updateCurrentPlaceMeta((prev) => ({
          ...prev,
          strokes: [...prev.strokes, activeStroke],
        }));
      }
      setActiveStroke(null);
    }
    interactRef.current = null;
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLocalPhoto(file);
      updateCurrentPlaceMeta((prev) => ({ ...prev, photoDataUrl: dataUrl }));
    } catch {
      // ignore invalid image
    }
    e.target.value = '';
  };

  const handleUndoStroke = () => {
    updateCurrentPlaceMeta((prev) => ({
      ...prev,
      strokes: prev.strokes.slice(0, -1),
    }));
  };

  const handleClearStrokes = () => {
    updateCurrentPlaceMeta((prev) => ({ ...prev, strokes: [] }));
  };

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    const targetPlace = newPlaceName.trim() || activePlace || 'Çocukluk Evi';
    const isSmall = newKind === 'object' || newKind === 'person' || newKind === 'window';
    const created: MemoryRoom = {
      id: `room-${Date.now()}`,
      placeName: targetPlace,
      name: newRoomName.trim(),
      icon: 'pin',
      kind: newKind,
      tint: newTint,
      x: 10 + (rooms.length % 3) * 24,
      y: 12 + (rooms.length % 3) * 22,
      w: isSmall ? 24 : 34,
      h: isSmall ? 18 : 26,
      note: newRoomNote.trim() || 'Bu noktadaki ışık, koku ve sesler',
    };
    const next = [...rooms, created];
    onSaveRooms(next);
    setActivePlace(targetPlace);
    setSelectedRoomId(created.id);
    setNewRoomName('');
    setNewRoomNote('');
    setShowAddModal(false);
  };

  const handleDeleteRoom = (id: string) => {
    const remaining = rooms.filter((r) => r.id !== id);
    if (remaining.length === 0) return;
    onSaveRooms(remaining);
    setSelectedRoomId(remaining[0].id);
  };

  const allStrokes = activeStroke
    ? [...currentMeta.strokes, activeStroke]
    : currentMeta.strokes;

  return (
    <div className="view-stack fade-in">
      <header className="view-header">
        <div>
          <h1 className="page-title">Sınırsız mekan &amp; çocukluk tuvali</h1>
          <p className="page-subtitle">
            Oda, eşya, kişi veya duvar çizimi ekle; istersen eski bir fotoğrafını yalnızca cihazında
            arka plana koyup doğrudan fotoğrafın üzerine anı iğnele.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => {
              setNewPlaceName(activePlace);
              setShowAddModal(true);
            }}
          >
            <Plus size={15} />
            <span>Oda / Nesne / Mekan Ekle</span>
          </button>
        </div>
      </header>

      {/* UNLIMITED PLACE SWITCHER */}
      <div className="filter-pills">
        {places.map((p) => (
          <button
            key={p}
            type="button"
            className={`filter-pill ${activePlace === p ? 'active' : ''}`}
            onClick={() => {
              setActivePlace(p);
              const first = rooms.find((r) => r.placeName === p);
              if (first) setSelectedRoomId(first.id);
            }}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className="filter-pill"
          onClick={() => {
            setNewPlaceName('');
            setNewKind('room');
            setShowAddModal(true);
          }}
        >
          + Yeni Mekan
        </button>
      </div>

      {/* CANVAS TOOLBAR */}
      <div className="canvas-toolbar">
        <div className="pill-group">
          <button
            type="button"
            className={`chip-btn ${tool === 'explore' ? 'active' : ''}`}
            onClick={() => setTool('explore')}
          >
            <Eye size={14} />
            <span>Gezin</span>
          </button>
          <button
            type="button"
            className={`chip-btn ${tool === 'arrange' ? 'active' : ''}`}
            onClick={() => setTool('arrange')}
          >
            <Move size={14} />
            <span>Taşı &amp; Boyutlandır</span>
          </button>
          <button
            type="button"
            className={`chip-btn ${tool === 'sketch' ? 'active' : ''}`}
            onClick={() => setTool('sketch')}
          >
            <PenTool size={14} />
            <span>Serbest Çiz</span>
          </button>
        </div>

        <div className="pill-group">
          {tool === 'sketch' && currentMeta.strokes.length > 0 && (
            <>
              <button type="button" className="btn-subtle btn-sm" onClick={handleUndoStroke}>
                <Undo2 size={14} />
                <span>Geri Al</span>
              </button>
              <button type="button" className="btn-subtle btn-sm" onClick={handleClearStrokes}>
                <Eraser size={14} />
                <span>Temizle</span>
              </button>
            </>
          )}

          <label className="btn-secondary btn-sm file-btn">
            <ImagePlus size={14} />
            <span>{currentMeta.photoDataUrl ? 'Fotoğrafı Değiştir' : 'Fotoğraf Ekle'}</span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} hidden />
          </label>

          {currentMeta.photoDataUrl && (
            <button
              type="button"
              className="btn-subtle btn-sm"
              onClick={() =>
                updateCurrentPlaceMeta((prev) => ({ ...prev, photoDataUrl: undefined }))
              }
            >
              Fotoğrafı Kaldır
            </button>
          )}
        </div>
      </div>

      {/* INTERACTIVE UNLIMITED FLOORPLAN + PHOTO + FREEHAND SKETCH */}
      <section className="floorplan-layout">
        <div className="floorplan-card">
          <div className="section-header-row" style={{ marginBottom: 10 }}>
            <span className="section-label">
              {activePlace} · {placeRooms.length} öğe
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {tool === 'explore' && 'İçine girmek için bir öğeye dokun'}
              {tool === 'arrange' && 'Sürükleyerek taşı · sağ alt köşeden boyutlandır'}
              {tool === 'sketch' && 'Parmak veya fareyle duvar, koridor, yol çiz'}
            </span>
          </div>

          <div
            ref={boardRef}
            className={`floorplan-board ${tool === 'arrange' ? 'editing' : ''} ${
              tool === 'sketch' ? 'sketching' : ''
            }`}
            onPointerDown={handleBoardPointerDown}
            onPointerMove={handleBoardPointerMove}
            onPointerUp={handleBoardPointerUp}
            onPointerCancel={handleBoardPointerUp}
          >
            {/* Optional local-only childhood photo backdrop */}
            {currentMeta.photoDataUrl && (
              <img
                src={currentMeta.photoDataUrl}
                alt={`${activePlace} arka plan fotoğrafı`}
                className="floorplan-photo-bg"
                draggable={false}
              />
            )}

            {/* Freehand SVG sketch layer */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="sketch-svg-layer"
              aria-hidden="true"
            >
              {allStrokes.map((s) => (
                <polyline
                  key={s.id}
                  fill="none"
                  stroke="#147d64"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.78"
                  points={s.points.map(([x, y]) => `${x},${y}`).join(' ')}
                />
              ))}
            </svg>

            {/* Rooms, Objects, Windows, People */}
            {placeRooms.map((room) => {
              const isSelected = selectedRoom?.id === room.id;
              const pinCount = countForRoom(room.id);
              const kind = room.kind ?? 'room';
              const tint = room.tint ?? 'neutral';

              return (
                <div
                  key={room.id}
                  role="button"
                  tabIndex={0}
                  className={`room-block tint-${tint} kind-${kind} ${
                    isSelected ? 'selected' : ''
                  }`}
                  style={{
                    left: `${room.x}%`,
                    top: `${room.y}%`,
                    width: `${room.w}%`,
                    height: `${room.h}%`,
                    pointerEvents: tool === 'sketch' ? 'none' : 'auto',
                  }}
                  onPointerDown={(e) => handleRoomPointerDown(e, room)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedRoomId(room.id);
                  }}
                >
                  <span className="room-name">{room.name}</span>
                  {pinCount > 0 && (
                    <span className="room-pin-badge">
                      <MapPin size={10} /> {pinCount}
                    </span>
                  )}

                  {tool === 'arrange' && isSelected && (
                    <span
                      className="resize-handle"
                      title="Boyutlandır"
                      onPointerDown={(e) => handleResizePointerDown(e, room)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* SELECTED ROOM 85 CM CHILD-PERSPECTIVE INSPECTOR */}
        {selectedRoom && (
          <aside className="surface-card room-inspector">
            <div className="section-header-row">
              <div>
                <div className="pill-group">
                  <span className="soft-pill sage">
                    <Eye size={13} /> 85 cm Bakış
                  </span>
                  <span className="soft-pill">
                    {KIND_LABELS[selectedRoom.kind ?? 'room']}
                  </span>
                </div>
                <h2 className="section-heading" style={{ marginTop: 8 }}>
                  {selectedRoom.name}
                </h2>
              </div>
              {placeRooms.length > 1 && (
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => handleDeleteRoom(selectedRoom.id)}
                  aria-label="Öğeyi Sil"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>

            {selectedRoom.note && <p className="room-note-text">{selectedRoom.note}</p>}

            <div className="immersion-prompt">
              <Compass size={16} />
              <p>
                <strong>{selectedRoom.name}</strong> noktasına yaklaş. Göz hizanı kapı kolu
                yüksekliğine (85 cm) indir. Işık hangi yönden vuruyor? Yerdeki doku ve ortamdaki ses
                nasıl?
              </p>
            </div>

            <button
              type="button"
              className="btn-primary full-mobile"
              onClick={() =>
                onStartFromRoom({
                  roomId: selectedRoom.id,
                  roomLabel: `${selectedRoom.placeName} · ${selectedRoom.name}`,
                  initialAgePeriod: 'age_4_7',
                })
              }
            >
              <Sparkles size={16} />
              <span>Bu Noktadan Anı Kazısı Başlat</span>
            </button>

            <div className="room-memories-block">
              <span className="section-label">
                Buraya iğnelenen anılar ({roomMemories.length})
              </span>
              {roomMemories.length === 0 ? (
                <p className="empty-hint">
                  Henüz bu noktaya iğnelenmiş bir anı yok. İlk kırıntıyı yakaladığında burada
                  görünecek.
                </p>
              ) : (
                <div className="history-list">
                  {roomMemories.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="history-row"
                      onClick={() => onInspectMemory(m)}
                    >
                      <div className="history-left">
                        <strong>{m.title}</strong>
                        <span>
                          {m.initialEmotion} · {m.rawFragment.slice(0, 50)}
                        </span>
                      </div>
                      <Edit3 size={14} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </section>

      {/* ADD ROOM / OBJECT / PERSON / PLACE MODAL */}
      {showAddModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Oda, Nesne veya Mekan Ekle"
          onClick={() => setShowAddModal(false)}
        >
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <div>
                <span className="section-label">Sınırsız mekansal harita</span>
                <h2>Yeni oda, nesne veya mekan ekle</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowAddModal(false)}
                aria-label="Kapat"
              >
                <X size={18} />
              </button>
            </header>

            <form className="creator-form" onSubmit={handleAddRoom}>
              <label className="field-block">
                <span>Mekan / Yer adı (yeni yazarsan ayrı sekme açılır)</span>
                <input
                  className="text-input"
                  type="text"
                  required
                  placeholder="Örn: Çocukluk Evi, Anneanne Evi, İlkokul, Yazlık Bahçesi"
                  value={newPlaceName}
                  onChange={(e) => setNewPlaceName(e.target.value)}
                />
              </label>

              <div className="form-row-2">
                <label className="field-block">
                  <span>Öğe türü</span>
                  <select
                    className="select-input"
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as MapItemKind)}
                  >
                    {(Object.keys(KIND_LABELS) as MapItemKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-block">
                  <span>Renk tonu</span>
                  <select
                    className="select-input"
                    value={newTint}
                    onChange={(e) => setNewTint(e.target.value as MapItemTint)}
                  >
                    {(Object.keys(TINT_LABELS) as MapItemTint[]).map((t) => (
                      <option key={t} value={t}>
                        {TINT_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="field-block">
                <span>Adı</span>
                <input
                  className="text-input"
                  type="text"
                  required
                  placeholder="Örn: Soba Köşesi, Kırmızı Halı, Anneannemin Koltuğu, Bahçe Kapısı"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                />
              </label>

              <label className="field-block">
                <span>Duyusal ipucu notu (opsiyonel)</span>
                <input
                  className="text-input"
                  type="text"
                  placeholder="Örn: Çay kokusu, pencereden giren ikindi ışığı..."
                  value={newRoomNote}
                  onChange={(e) => setNewRoomNote(e.target.value)}
                />
              </label>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-subtle"
                  onClick={() => setShowAddModal(false)}
                >
                  Vazgeç
                </button>
                <button type="submit" className="btn-primary">
                  <Plus size={15} />
                  <span>Tuvale Ekle</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

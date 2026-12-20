import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Copy,
  Edit3,
  Eraser,
  Eye,
  ImagePlus,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  PenTool,
  Plus,
  Scan,
  Sparkles,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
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
  const [extraFloors, setExtraFloors] = useState<Record<string, string[]>>({});
  const [activeFloor, setActiveFloor] = useState<string>('Zemin Kat');

  const floorsForPlace = useMemo(() => {
    const set = new Set<string>(['Zemin Kat']);
    rooms
      .filter((r) => r.placeName === activePlace)
      .forEach((r) => set.add(r.floorName || 'Zemin Kat'));
    (extraFloors[activePlace] ?? []).forEach((f) => set.add(f));
    return Array.from(set);
  }, [rooms, activePlace, extraFloors]);

  const placeRoomsAll = useMemo(
    () => rooms.filter((r) => r.placeName === activePlace),
    [rooms, activePlace]
  );

  const floorRooms = useMemo(
    () =>
      placeRoomsAll.filter((r) => (r.floorName || 'Zemin Kat') === activeFloor),
    [placeRoomsAll, activeFloor]
  );

  const metaKey = `${activePlace}::${activeFloor}`;
  const currentMeta: PlaceMeta =
    placeMeta[metaKey] ??
    (activeFloor === 'Zemin Kat' ? placeMeta[activePlace] : undefined) ?? {
      strokes: [],
    };

  const [selectedRoomId, setSelectedRoomId] = useState<string>(floorRooms[0]?.id ?? '');
  const [tool, setTool] = useState<CanvasTool>('arrange');
  const [fullscreen, setFullscreen] = useState(false);

  // Infinite world camera state
  const [camera, setCamera] = useState({ panX: 16, panY: 16, zoom: 0.9 });

  // Modals / inline creators
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFloorInput, setShowFloorInput] = useState(false);
  const [newFloorName, setNewFloorName] = useState('');

  const [newPlaceName, setNewPlaceName] = useState(activePlace);
  const [newItemFloor, setNewItemFloor] = useState(activeFloor);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomNote, setNewRoomNote] = useState('');
  const [newKind, setNewKind] = useState<MapItemKind>('room');
  const [newTint, setNewTint] = useState<MapItemTint>('neutral');

  const [activeStroke, setActiveStroke] = useState<SketchStroke | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const interactRef = useRef<
    | {
        mode: 'pan';
        startX: number;
        startY: number;
        origPanX: number;
        origPanY: number;
      }
    | {
        mode: 'drag' | 'resize';
        roomId: string;
        startX: number;
        startY: number;
        origX: number;
        origY: number;
        origW: number;
        origH: number;
      }
    | null
  >(null);

  const selectedRoom =
    floorRooms.find((r) => r.id === selectedRoomId) ?? floorRooms[0] ?? null;

  const roomMemories = selectedRoom
    ? memories.filter((m) => m.roomId === selectedRoom.id)
    : [];

  const countForRoom = (roomId: string) =>
    memories.filter((m) => m.roomId === roomId).length;

  // Fit all rooms on the current floor cleanly inside the visible viewport
  const fitToView = useCallback(
    (targetRooms: MemoryRoom[] = floorRooms) => {
      const vp = viewportRef.current;
      if (!vp || targetRooms.length === 0) {
        setCamera({ panX: 24, panY: 24, zoom: 0.9 });
        return;
      }
      const pad = 36;
      const minX = Math.min(...targetRooms.map((r) => r.x));
      const minY = Math.min(...targetRooms.map((r) => r.y));
      const maxX = Math.max(...targetRooms.map((r) => r.x + r.w));
      const maxY = Math.max(...targetRooms.map((r) => r.y + r.h));

      const worldW = Math.max(200, maxX - minX);
      const worldH = Math.max(160, maxY - minY);
      const vpW = Math.max(260, vp.clientWidth);
      const vpH = Math.max(240, vp.clientHeight);

      const nextZoom = Math.max(
        0.25,
        Math.min(1.15, Math.min((vpW - pad * 2) / worldW, (vpH - pad * 2) / worldH))
      );
      const panX = Math.round((vpW - worldW * nextZoom) / 2 - minX * nextZoom);
      const panY = Math.round((vpH - worldH * nextZoom) / 2 - minY * nextZoom);
      setCamera({ panX, panY, zoom: Number(nextZoom.toFixed(2)) });
    },
    [floorRooms]
  );

  // Auto-fit when switching place, floor, or fullscreen mode
  useEffect(() => {
    const id = window.setTimeout(() => fitToView(floorRooms), 30);
    return () => window.clearTimeout(id);
  }, [activePlace, activeFloor, fullscreen]);

  const updateCurrentMeta = (updater: (prev: PlaceMeta) => PlaceMeta) => {
    onSavePlaceMeta({
      ...placeMeta,
      [metaKey]: updater(currentMeta),
    });
  };

  const clientToWorld = (clientX: number, clientY: number): [number, number] | null => {
    const vp = viewportRef.current;
    if (!vp) return null;
    const rect = vp.getBoundingClientRect();
    const wx = (clientX - rect.left - camera.panX) / camera.zoom;
    const wy = (clientY - rect.top - camera.panY) / camera.zoom;
    return [Math.round(wx), Math.round(wy)];
  };

  const adjustZoom = (delta: number) => {
    const vp = viewportRef.current;
    const cx = vp ? vp.clientWidth / 2 : 200;
    const cy = vp ? vp.clientHeight / 2 : 160;
    setCamera((prev) => {
      const nextZoom = Math.max(0.25, Math.min(2.5, Number((prev.zoom + delta).toFixed(2))));
      const ratio = nextZoom / prev.zoom;
      return {
        zoom: nextZoom,
        panX: Math.round(cx - (cx - prev.panX) * ratio),
        panY: Math.round(cy - (cy - prev.panY) * ratio),
      };
    });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 4) return;
    const step = e.deltaY > 0 ? -0.09 : 0.09;
    adjustZoom(step);
  };

  const handleViewportPointerDown = (e: React.PointerEvent) => {
    if (tool === 'sketch') {
      const pt = clientToWorld(e.clientX, e.clientY);
      if (!pt) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setActiveStroke({ id: `st-${Date.now()}`, points: [pt] });
      return;
    }

    // Pan infinite canvas when dragging empty background
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    interactRef.current = {
      mode: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origPanX: camera.panX,
      origPanY: camera.panY,
    };
  };

  const handleDoubleClickCanvas = (e: React.MouseEvent) => {
    if (tool === 'sketch') return;
    if ((e.target as HTMLElement).closest('.room-block')) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) return;
    const created: MemoryRoom = {
      id: `room-${Date.now()}`,
      placeName: activePlace,
      floorName: activeFloor,
      name: `Oda ${floorRooms.length + 1}`,
      icon: 'pin',
      kind: 'room',
      tint: 'neutral',
      coordSpace: 'px',
      x: pt[0] - 85,
      y: pt[1] - 50,
      w: 170,
      h: 100,
      note: '',
    };
    onSaveRooms([...rooms, created]);
    setSelectedRoomId(created.id);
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
      startX: e.clientX,
      startY: e.clientY,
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
      startX: e.clientX,
      startY: e.clientY,
      origX: room.x,
      origY: room.y,
      origW: room.w,
      origH: room.h,
    };
  };

  const handleViewportPointerMove = (e: React.PointerEvent) => {
    if (tool === 'sketch' && activeStroke) {
      const pt = clientToWorld(e.clientX, e.clientY);
      if (!pt) return;
      const last = activeStroke.points[activeStroke.points.length - 1];
      if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 4) return;
      setActiveStroke({ ...activeStroke, points: [...activeStroke.points, pt] });
      return;
    }

    const d = interactRef.current;
    if (!d) return;

    if (d.mode === 'pan') {
      setCamera((prev) => ({
        ...prev,
        panX: Math.round(d.origPanX + (e.clientX - d.startX)),
        panY: Math.round(d.origPanY + (e.clientY - d.startY)),
      }));
      return;
    }

    const dxWorld = (e.clientX - d.startX) / camera.zoom;
    const dyWorld = (e.clientY - d.startY) / camera.zoom;

    onSaveRooms(
      rooms.map((r) => {
        if (r.id !== d.roomId) return r;
        if (d.mode === 'drag') {
          return {
            ...r,
            x: Math.round(d.origX + dxWorld),
            y: Math.round(d.origY + dyWorld),
          };
        }
        return {
          ...r,
          w: Math.max(84, Math.round(d.origW + dxWorld)),
          h: Math.max(52, Math.round(d.origH + dyWorld)),
        };
      })
    );
  };

  const handleViewportPointerUp = () => {
    if (tool === 'sketch' && activeStroke) {
      if (activeStroke.points.length >= 2) {
        updateCurrentMeta((prev) => ({
          ...prev,
          strokes: [...prev.strokes, activeStroke],
        }));
      }
      setActiveStroke(null);
    }
    interactRef.current = null;
  };

  const handleAddFloor = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newFloorName.trim() || `${floorsForPlace.length}. Kat`;
    setExtraFloors((prev) => ({
      ...prev,
      [activePlace]: Array.from(new Set([...(prev[activePlace] ?? []), label])),
    }));
    setActiveFloor(label);
    setNewFloorName('');
    setShowFloorInput(false);
  };

  const focusRoom = useCallback(
    (room: MemoryRoom) => {
      setSelectedRoomId(room.id);
      const vp = viewportRef.current;
      if (!vp) return;
      const vpW = vp.clientWidth;
      const vpH = vp.clientHeight;
      setCamera((prev) => {
        const z = Math.max(0.65, Math.min(1.05, prev.zoom));
        return {
          zoom: Number(z.toFixed(2)),
          panX: Math.round(vpW / 2 - (room.x + room.w / 2) * z),
          panY: Math.round(vpH / 2 - (room.y + room.h / 2) * z),
        };
      });
    },
    []
  );

  const computeNextCoords = (existing: MemoryRoom[]): [number, number] => {
    if (existing.length === 0) return [40, 40];
    const minX = Math.min(...existing.map((r) => r.x));
    const maxY = Math.max(...existing.map((r) => r.y + r.h));
    const col = existing.length % 3;
    if (col === 0) {
      return [minX, maxY + 24];
    }
    const last = existing[existing.length - 1];
    return [last.x + last.w + 22, last.y];
  };

  const handleDuplicateRoom = (room: MemoryRoom) => {
    const [nx, ny] = computeNextCoords(floorRooms);
    const copy: MemoryRoom = {
      ...room,
      id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${room.name} (2)`,
      x: nx,
      y: ny,
    };
    const nextAll = [...rooms, copy];
    onSaveRooms(nextAll);
    setSelectedRoomId(copy.id);
    window.setTimeout(() => fitToView([...floorRooms, copy]), 20);
  };

  const handleQuickAddRoom = () => {
    const [nx, ny] = computeNextCoords(floorRooms);
    const created: MemoryRoom = {
      id: `room-${Date.now()}`,
      placeName: activePlace,
      floorName: activeFloor,
      name: `Oda ${floorRooms.length + 1}`,
      icon: 'pin',
      kind: 'room',
      tint: 'neutral',
      coordSpace: 'px',
      x: nx,
      y: ny,
      w: 180,
      h: 108,
      note: '',
    };
    onSaveRooms([...rooms, created]);
    setSelectedRoomId(created.id);
    window.setTimeout(() => fitToView([...floorRooms, created]), 20);
  };

  const handleUpdateSelected = (patch: Partial<MemoryRoom>) => {
    if (!selectedRoom) return;
    onSaveRooms(rooms.map((r) => (r.id === selectedRoom.id ? { ...r, ...patch } : r)));
  };

  const handleDeleteRoom = (id: string) => {
    const remaining = rooms.filter((r) => r.id !== id);
    onSaveRooms(remaining);
    const nextOnFloor = remaining.find(
      (r) => r.placeName === activePlace && (r.floorName || 'Zemin Kat') === activeFloor
    );
    setSelectedRoomId(nextOnFloor?.id ?? '');
  };

  const handleAddFromModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    const targetPlace = newPlaceName.trim() || activePlace || 'Çocukluk Evi';
    const targetFloor = newItemFloor.trim() || activeFloor || 'Zemin Kat';
    const isSmall = newKind === 'object' || newKind === 'person' || newKind === 'window';

    const existingOnTarget = rooms.filter(
      (r) => r.placeName === targetPlace && (r.floorName || 'Zemin Kat') === targetFloor
    );
    const w = isSmall ? 140 : 190;
    const h = isSmall ? 84 : 114;
    const [nx, ny] = computeNextCoords(existingOnTarget);

    const created: MemoryRoom = {
      id: `room-${Date.now()}`,
      placeName: targetPlace,
      floorName: targetFloor,
      name: newRoomName.trim(),
      icon: 'pin',
      kind: newKind,
      tint: newTint,
      coordSpace: 'px',
      x: nx,
      y: ny,
      w,
      h,
      note: newRoomNote.trim() || '',
    };

    onSaveRooms([...rooms, created]);
    setActivePlace(targetPlace);
    setActiveFloor(targetFloor);
    setSelectedRoomId(created.id);
    setNewRoomName('');
    setNewRoomNote('');
    setShowAddModal(false);
    window.setTimeout(() => fitToView([...existingOnTarget, created]), 40);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLocalPhoto(file);
      updateCurrentMeta((prev) => ({ ...prev, photoDataUrl: dataUrl }));
    } catch {
      // ignore invalid image
    }
    e.target.value = '';
  };

  const allStrokes = activeStroke
    ? [...currentMeta.strokes, activeStroke]
    : currentMeta.strokes;

  return (
    <div className="view-stack fade-in">
      <header className="view-header">
        <div>
          <h1 className="page-title">Çocukluk evi &amp; mekan haritası</h1>
          <p className="page-subtitle">
            Sınırsız kat ve oda ekle, sürükle, boş alana çift tıkla veya fotoğrafını koy.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              setNewPlaceName(activePlace);
              setNewItemFloor(activeFloor);
              setShowAddModal(true);
            }}
          >
            <Plus size={15} />
            <span>Detaylı Öğe / Mekan</span>
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={handleQuickAddRoom}>
            <Plus size={15} />
            <span>+ Oda Ekle</span>
          </button>
        </div>
      </header>

      {/* PLACE SWITCHER */}
      <div className="filter-pills">
        {places.map((p) => (
          <button
            key={p}
            type="button"
            className={`filter-pill ${activePlace === p ? 'active' : ''}`}
            onClick={() => {
              setActivePlace(p);
              setActiveFloor('Zemin Kat');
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
            setNewItemFloor('Zemin Kat');
            setNewKind('room');
            setShowAddModal(true);
          }}
        >
          + Yeni Mekan
        </button>
      </div>

      {/* MULTI-FLOOR STRIP (Zemin Kat, 1. Kat, 2. Kat, Bahçe...) */}
      <div className="floor-strip">
        <span className="floor-strip-label">
          <Layers size={14} /> Katlar ({floorsForPlace.length}):
        </span>
        <div className="pill-group">
          {floorsForPlace.map((fl) => {
            const count = placeRoomsAll.filter(
              (r) => (r.floorName || 'Zemin Kat') === fl
            ).length;
            return (
              <button
                key={fl}
                type="button"
                className={`chip-btn ${activeFloor === fl ? 'active' : ''}`}
                onClick={() => setActiveFloor(fl)}
              >
                <span>{fl}</span>
                <span className="mono-num" style={{ opacity: 0.72, fontSize: '0.74rem' }}>
                  {count}
                </span>
              </button>
            );
          })}

          {!showFloorInput ? (
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                setNewFloorName(`${floorsForPlace.length}. Kat`);
                setShowFloorInput(true);
              }}
            >
              <Plus size={13} /> Kat Ekle
            </button>
          ) : (
            <form className="inline-floor-form" onSubmit={handleAddFloor}>
              <input
                type="text"
                className="inline-floor-input"
                autoFocus
                placeholder="Örn: 1. Kat, Bahçe..."
                value={newFloorName}
                onChange={(e) => setNewFloorName(e.target.value)}
              />
              <button type="submit" className="btn-primary btn-sm">
                Ekle
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowFloorInput(false)}
                aria-label="İptal"
              >
                <X size={14} />
              </button>
            </form>
          )}
        </div>
      </div>

      {/* CANVAS TOOLBAR */}
      <div className="canvas-toolbar">
        <div className="pill-group">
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
            className={`chip-btn ${tool === 'explore' ? 'active' : ''}`}
            onClick={() => setTool('explore')}
          >
            <Eye size={14} />
            <span>Gezin</span>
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
              <button
                type="button"
                className="btn-subtle btn-sm"
                onClick={() =>
                  updateCurrentMeta((p) => ({ ...p, strokes: p.strokes.slice(0, -1) }))
                }
              >
                <Undo2 size={14} />
                <span>Geri Al</span>
              </button>
              <button
                type="button"
                className="btn-subtle btn-sm"
                onClick={() => updateCurrentMeta((p) => ({ ...p, strokes: [] }))}
              >
                <Eraser size={14} />
                <span>Temizle</span>
              </button>
            </>
          )}

          <button type="button" className="btn-primary btn-sm" onClick={handleQuickAddRoom}>
            <Plus size={14} />
            <span>Oda Ekle</span>
          </button>

          <label className="btn-secondary btn-sm file-btn">
            <ImagePlus size={14} />
            <span>{currentMeta.photoDataUrl ? 'Fotoğraf Değiştir' : 'Fotoğraf Ekle'}</span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} hidden />
          </label>

          {currentMeta.photoDataUrl && (
            <button
              type="button"
              className="btn-subtle btn-sm"
              onClick={() => updateCurrentMeta((p) => ({ ...p, photoDataUrl: undefined }))}
            >
              Fotoğrafı Kaldır
            </button>
          )}
        </div>
      </div>

      {/* INFINITE PAN/ZOOM FLOORPLAN + INSPECTOR */}
      <section className={`floorplan-layout ${fullscreen ? 'is-fullscreen' : ''}`}>
        <div className={`floorplan-card ${fullscreen ? 'fullscreen-card' : ''}`}>
          <div className="section-header-row" style={{ marginBottom: 10 }}>
            <span className="section-label">
              {activePlace} · {activeFloor} ({floorRooms.length} öğe · Toplam{' '}
              {placeRoomsAll.length})
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {tool === 'sketch'
                ? 'Sonsuz tuvalde duvar/koridor çiz'
                : 'Boş alanı sürükleyip kaydır · Çift tıkla hızlı oda ekle'}
            </span>
          </div>

          <div
            ref={viewportRef}
            className={`canvas-viewport ${tool === 'sketch' ? 'sketching' : ''} ${
              fullscreen ? 'fullscreen-vp' : ''
            }`}
            style={{
              backgroundSize: `${Math.max(10, Math.round(28 * camera.zoom))}px ${Math.max(
                10,
                Math.round(28 * camera.zoom)
              )}px`,
              backgroundPosition: `${camera.panX}px ${camera.panY}px`,
            }}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerUp}
            onDoubleClick={handleDoubleClickCanvas}
            onWheel={handleWheel}
          >
            {/* INFINITE TRANSFORMED WORLD SPACE */}
            <div
              className="canvas-world"
              style={{
                transform: `translate3d(${camera.panX}px, ${camera.panY}px, 0) scale(${camera.zoom})`,
              }}
            >
              {currentMeta.photoDataUrl && (
                <img
                  src={currentMeta.photoDataUrl}
                  alt={`${activePlace} ${activeFloor} fotoğrafı`}
                  className="world-photo-bg"
                  draggable={false}
                />
              )}

              {/* Infinite world SVG sketch overlay */}
              <svg className="world-sketch-svg" aria-hidden="true">
                {allStrokes.map((s) => (
                  <polyline
                    key={s.id}
                    fill="none"
                    stroke="#147d64"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.82"
                    points={s.points.map(([x, y]) => `${x},${y}`).join(' ')}
                  />
                ))}
              </svg>

              {/* Unlimited Room / Object / Window / Person Blocks */}
              {floorRooms.map((room) => {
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
                      left: `${room.x}px`,
                      top: `${room.y}px`,
                      width: `${room.w}px`,
                      height: `${room.h}px`,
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

            {/* EMPTY FLOOR QUICK CTA */}
            {floorRooms.length === 0 && (
              <div
                className="empty-floor-overlay"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <p>
                  <strong>{activeFloor}</strong> henüz boş.
                </p>
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleQuickAddRoom}
                >
                  <Plus size={14} /> Bu Kata İlk Odayı Ekle
                </button>
              </div>
            )}

            {/* FLOATING ZOOM / FIT / FULLSCREEN HUD */}
            <div
              className="canvas-hud"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="hud-btn"
                onClick={() => adjustZoom(-0.15)}
                aria-label="Uzaklaştır"
                title="Uzaklaştır"
              >
                <ZoomOut size={15} />
              </button>
              <span className="hud-zoom mono-num">{Math.round(camera.zoom * 100)}%</span>
              <button
                type="button"
                className="hud-btn"
                onClick={() => adjustZoom(0.15)}
                aria-label="Yakınlaştır"
                title="Yakınlaştır"
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                className="hud-btn"
                onClick={() => fitToView(floorRooms)}
                aria-label="Tümünü Sığdır"
                title="Tümünü Sığdır"
              >
                <Scan size={15} />
              </button>
              <button
                type="button"
                className="hud-btn"
                onClick={() => setFullscreen((f) => !f)}
                aria-label={fullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
                title={fullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
              >
                {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
            </div>
          </div>

          {/* QUICK ROOM JUMP STRIP (ALWAYS SEE ALL ROOMS ON THIS FLOOR) */}
          {floorRooms.length > 0 && (
            <div className="floor-rooms-strip" aria-label="Bu kattaki odalar">
              {floorRooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`chip-btn ${selectedRoom?.id === r.id ? 'active' : ''}`}
                  style={{ minHeight: 30, padding: '0 10px', fontSize: '0.77rem' }}
                  onClick={() => focusRoom(r)}
                >
                  <span>{r.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* SELECTED ROOM INSPECTOR WITH INLINE EDIT + DUPLICATE */}
        {!fullscreen && selectedRoom && (
          <aside className="surface-card room-inspector">
            <div className="section-header-row">
              <div className="pill-group">
                <span className="soft-pill sage">
                  <Eye size={13} /> 85 cm Bakış
                </span>
                <span className="soft-pill">{activeFloor}</span>
              </div>
              <div className="pill-group">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => handleDuplicateRoom(selectedRoom)}
                  title="Bu odayı çoğalt"
                  aria-label="Odayı Çoğalt"
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => handleDeleteRoom(selectedRoom.id)}
                  title="Odayı sil"
                  aria-label="Öğeyi Sil"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {/* INLINE EDITABLE ROOM NAME & SENSORY NOTE */}
            <div className="inline-inspector-fields">
              <input
                type="text"
                className="inline-title-input"
                aria-label="Oda adı"
                value={selectedRoom.name}
                onChange={(e) => handleUpdateSelected({ name: e.target.value })}
              />
              <input
                type="text"
                className="inline-note-input"
                aria-label="Duyusal ipucu notu"
                placeholder="Duyusal not ekle (ışık, koku, halı, ses...)"
                value={selectedRoom.note ?? ''}
                onChange={(e) => handleUpdateSelected({ note: e.target.value })}
              />
            </div>

            <div className="immersion-prompt">
              <Compass size={16} />
              <p>
                <strong>{selectedRoom.name}</strong> ({activeFloor}) noktasına yaklaş. Göz hizanı
                kapı kolu yüksekliğine (85 cm) indir. Işık nereden vuruyor, hangi ses veya koku var?
              </p>
            </div>

            <button
              type="button"
              className="btn-primary full-mobile"
              onClick={() =>
                onStartFromRoom({
                  roomId: selectedRoom.id,
                  roomLabel: `${selectedRoom.placeName} · ${activeFloor} · ${selectedRoom.name}`,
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

      {/* ADD DETAILED ITEM / NEW PLACE MODAL */}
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
                <span className="section-label">Sınırsız katlı harita</span>
                <h2>Yeni oda, nesne, kat veya mekan ekle</h2>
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

            <form className="creator-form" onSubmit={handleAddFromModal}>
              <div className="form-row-2">
                <label className="field-block">
                  <span>Mekan adı</span>
                  <input
                    className="text-input"
                    type="text"
                    required
                    placeholder="Örn: Çocukluk Evi, Anneanne Evi, Okul"
                    value={newPlaceName}
                    onChange={(e) => setNewPlaceName(e.target.value)}
                  />
                </label>

                <label className="field-block">
                  <span>Kat / Bölüm adı</span>
                  <input
                    className="text-input"
                    type="text"
                    required
                    placeholder="Örn: Zemin Kat, 1. Kat, 2. Kat, Bahçe"
                    value={newItemFloor}
                    onChange={(e) => setNewItemFloor(e.target.value)}
                  />
                </label>
              </div>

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
                  placeholder="Örn: Soba Köşesi, 2. Kat Koridoru, Çatı Odası..."
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                />
              </label>

              <label className="field-block">
                <span>Duyusal ipucu notu (opsiyonel)</span>
                <input
                  className="text-input"
                  type="text"
                  placeholder="Örn: Ahşap merdiven sesi, ikindi güneşi..."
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

import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Compass,
  Home,
  Moon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  AppTab,
  ExcavationSeed,
  MemoryEntry,
  MemoryRoom,
  PlaceMeta,
  SoundscapeId,
} from './types';
import {
  loadMemories,
  loadPlaceMetaMap,
  loadRooms,
  saveMemories,
  savePlaceMetaMap,
  saveRooms,
} from './data/memoryStorage';
import { ambientSound } from './engine/ambientSound';

import { HomeView } from './components/HomeView';
import { HomeMapView } from './components/HomeMapView';
import { SensoryCuesView } from './components/SensoryCuesView';
import { MemoryVaultView } from './components/MemoryVaultView';
import { ExcavationFlow } from './components/ExcavationFlow';
import { GroundingModal } from './components/GroundingModal';
import { JungAssociationModal } from './components/JungAssociationModal';
import { HealingSummaryModal } from './components/HealingSummaryModal';

const THEME_STORAGE_KEY = 'kriptomnezi_theme_v1';

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [memories, setMemories] = useState<MemoryEntry[]>(() => loadMemories());
  const [rooms, setRooms] = useState<MemoryRoom[]>(() => loadRooms());
  const [placeMeta, setPlaceMeta] = useState<Record<string, PlaceMeta>>(() =>
    loadPlaceMetaMap()
  );
  const [activeSound, setActiveSound] = useState<SoundscapeId>('none');
  const [muted, setMuted] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadInitialTheme());

  const [excavationSeed, setExcavationSeed] = useState<ExcavationSeed | null>(null);
  const [showGrounding, setShowGrounding] = useState(false);
  const [showJungTest, setShowJungTest] = useState(false);
  const [focusedMemoryId, setFocusedMemoryId] = useState<string | null>(null);
  const [recentSavedMemory, setRecentSavedMemory] = useState<MemoryEntry | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#111413' : '#FAF9F6');
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSaveRooms = useCallback((next: MemoryRoom[]) => {
    setRooms(next);
    saveRooms(next);
  }, []);

  const handleSavePlaceMeta = useCallback((next: Record<string, PlaceMeta>) => {
    setPlaceMeta(next);
    savePlaceMetaMap(next);
  }, []);

  const handleSaveNewMemory = useCallback(
    (entry: MemoryEntry) => {
      const next = [entry, ...memories];
      setMemories(next);
      saveMemories(next);
      setExcavationSeed(null);
      setRecentSavedMemory(entry);
    },
    [memories]
  );

  const handleUpdateMemory = useCallback(
    (updated: MemoryEntry) => {
      const next = memories.map((m) => (m.id === updated.id ? updated : m));
      setMemories(next);
      saveMemories(next);
    },
    [memories]
  );

  const handleDeleteMemory = useCallback(
    (id: string) => {
      const next = memories.filter((m) => m.id !== id);
      setMemories(next);
      saveMemories(next);
    },
    [memories]
  );

  const handleImportVault = useCallback(
    (
      importedMemories: MemoryEntry[],
      importedRooms?: MemoryRoom[],
      importedPlaceMeta?: Record<string, PlaceMeta>
    ) => {
      const existingIds = new Set(memories.map((m) => m.id));
      const merged = [
        ...importedMemories.filter((m) => m && m.id && !existingIds.has(m.id)),
        ...memories,
      ];
      setMemories(merged);
      saveMemories(merged);
      if (importedRooms && importedRooms.length > 0) {
        setRooms(importedRooms);
        saveRooms(importedRooms);
      }
      if (importedPlaceMeta && typeof importedPlaceMeta === 'object') {
        const mergedMeta = { ...placeMeta, ...importedPlaceMeta };
        setPlaceMeta(mergedMeta);
        savePlaceMetaMap(mergedMeta);
      }
    },
    [memories, placeMeta]
  );

  const handleChangeSound = useCallback(async (id: SoundscapeId) => {
    setActiveSound(id);
    await ambientSound.play(id);
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    ambientSound.setMuted(next);
  };

  const handleInspectMemory = (m: MemoryEntry) => {
    setActiveTab('archive');
    setFocusedMemoryId(m.id);
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Kazı', icon: <Compass size={17} /> },
    { id: 'map', label: 'Çocukluk Evi', icon: <Home size={17} /> },
    { id: 'cues', label: 'Kancalar', icon: <Sparkles size={17} /> },
    { id: 'archive', label: 'Anılarım', icon: <Archive size={17} /> },
  ];

  return (
    <div className="app-shell">
      <header className="top-bar no-print">
        <div className="top-bar-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => setActiveTab('home')}
          >
            <span className="brand-logo-dot" aria-hidden="true" />
            <span className="brand-text">Kriptomnezi</span>
          </button>

          <nav className="desktop-nav" aria-label="Ana Navigasyon">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-tab ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="top-right-tools">
            <button
              type="button"
              className="btn-grounding btn-sm"
              onClick={() => setShowGrounding(true)}
            >
              <Wind size={14} />
              <span className="grounding-label">Nefes</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Açık Temaya Geç' : 'Koyu Temaya Geç'}
              title={theme === 'dark' ? 'Açık Tema' : 'Koyu Tema'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={handleToggleMute}
              aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
              title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {activeTab === 'home' && (
          <HomeView
            memories={memories}
            roomCount={rooms.length}
            onStartExcavation={(seed) => setExcavationSeed(seed ?? {})}
            onOpenJungTest={() => setShowJungTest(true)}
            onOpenGrounding={() => setShowGrounding(true)}
            onNavigate={setActiveTab}
            onInspectMemory={handleInspectMemory}
          />
        )}

        {activeTab === 'map' && (
          <HomeMapView
            rooms={rooms}
            memories={memories}
            placeMeta={placeMeta}
            onSaveRooms={handleSaveRooms}
            onSavePlaceMeta={handleSavePlaceMeta}
            onStartFromRoom={(seed) => setExcavationSeed(seed)}
            onInspectMemory={handleInspectMemory}
          />
        )}

        {activeTab === 'cues' && (
          <SensoryCuesView
            activeSound={activeSound}
            onChangeSound={handleChangeSound}
            onStartFromCue={(seed) => setExcavationSeed(seed)}
          />
        )}

        {activeTab === 'archive' && (
          <MemoryVaultView
            memories={memories}
            rooms={rooms}
            placeMeta={placeMeta}
            focusedMemoryId={focusedMemoryId}
            onClearFocused={() => setFocusedMemoryId(null)}
            onUpdateMemory={handleUpdateMemory}
            onDeleteMemory={handleDeleteMemory}
            onImportVault={handleImportVault}
            onStartNew={() => setExcavationSeed({})}
          />
        )}
      </main>

      <nav className="mobile-dock no-print" aria-label="Mobil Navigasyon">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dock-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {excavationSeed !== null && (
        <ExcavationFlow
          seed={excavationSeed}
          rooms={rooms}
          existingMemories={memories}
          onSaveMemory={handleSaveNewMemory}
          onOpenGrounding={() => setShowGrounding(true)}
          onCancel={() => setExcavationSeed(null)}
        />
      )}

      {recentSavedMemory && (
        <HealingSummaryModal
          entry={recentSavedMemory}
          allMemories={memories}
          onViewDetail={() => {
            const targetId = recentSavedMemory.id;
            setRecentSavedMemory(null);
            setActiveTab('archive');
            setFocusedMemoryId(targetId);
          }}
          onGoHome={() => {
            setRecentSavedMemory(null);
            setActiveTab('home');
          }}
        />
      )}

      {showGrounding && (
        <GroundingModal onClose={() => setShowGrounding(false)} />
      )}

      {showJungTest && (
        <JungAssociationModal
          onLaunchExcavation={(seed) => {
            setShowJungTest(false);
            setExcavationSeed(seed);
          }}
          onClose={() => setShowJungTest(false)}
        />
      )}
    </div>
  );
};

export default App;

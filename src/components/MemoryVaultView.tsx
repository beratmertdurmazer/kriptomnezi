import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Feather,
  Headphones,
  Heart,
  Link2,
  MapPin,
  MessageCircle,
  Mic,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AgePeriod,
  EpistemicStatus,
  MemoryEntry,
  MemoryRoom,
  PlaceMeta,
} from '../types';
import {
  AGE_PERIOD_LABELS,
  EPISTEMIC_META,
  LIGHTING_LABELS,
  PERSPECTIVE_META,
} from '../data/cues';
import { exportVaultPayload } from '../data/memoryStorage';
import { findResonantMemories } from '../engine/localSynthesis';
import { BODY_ZONE_LABELS } from './BodyMapSelector';

interface Props {
  memories: MemoryEntry[];
  rooms: MemoryRoom[];
  placeMeta: Record<string, PlaceMeta>;
  focusedMemoryId: string | null;
  onClearFocused: () => void;
  onUpdateMemory: (updated: MemoryEntry) => void;
  onDeleteMemory: (id: string) => void;
  onImportVault: (
    memories: MemoryEntry[],
    rooms?: MemoryRoom[],
    placeMeta?: Record<string, PlaceMeta>
  ) => void;
  onStartNew: () => void;
}

export const MemoryVaultView: React.FC<Props> = ({
  memories,
  rooms,
  placeMeta,
  focusedMemoryId,
  onClearFocused,
  onUpdateMemory,
  onDeleteMemory,
  onImportVault,
  onStartNew,
}) => {
  const [query, setQuery] = useState('');
  const [ageFilter, setAgeFilter] = useState<AgePeriod | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(focusedMemoryId);
  const [followUpText, setFollowUpText] = useState('');

  const activeOpenId = focusedMemoryId ?? openId;
  const openMemory = memories.find((m) => m.id === activeOpenId) ?? null;

  const resonantSuggestions = useMemo(() => {
    if (!openMemory) return [];
    return findResonantMemories(openMemory, memories);
  }, [openMemory, memories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return memories
      .filter((m) => (ageFilter === 'all' ? true : m.agePeriod === ageFilter))
      .filter((m) => {
        if (!q) return true;
        return (
          m.title.toLocaleLowerCase('tr-TR').includes(q) ||
          m.rawFragment.toLocaleLowerCase('tr-TR').includes(q) ||
          m.initialEmotion.toLocaleLowerCase('tr-TR').includes(q) ||
          (m.roomLabel ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
          (m.triggerCue ?? '').toLocaleLowerCase('tr-TR').includes(q)
        );
      })
      .sort((a, b) => {
        const orderDiff =
          AGE_PERIOD_LABELS[a.agePeriod].order - AGE_PERIOD_LABELS[b.agePeriod].order;
        return orderDiff !== 0 ? orderDiff : b.createdAt - a.createdAt;
      });
  }, [memories, ageFilter, query]);

  const recentChartItems = useMemo(() => {
    return [...memories].slice(0, 6).reverse();
  }, [memories]);

  const avgBefore =
    memories.length > 0
      ? (memories.reduce((s, m) => s + m.intensityBefore, 0) / memories.length).toFixed(1)
      : '—';
  const avgAfter =
    memories.length > 0
      ? (memories.reduce((s, m) => s + m.intensityAfter, 0) / memories.length).toFixed(1)
      : '—';
  const healedCount = memories.filter(
    (m) => m.releasedLoad || m.bilateralCompleted || m.intensityAfter < m.intensityBefore
  ).length;

  // Jungian Pattern Mirror: recurring emotions, body zones, and lighting across memories
  const patterns = useMemo(() => {
    if (memories.length < 2) return null;
    const emoCounts = new Map<string, number>();
    const bodyCounts = new Map<string, number>();
    const lightCounts = new Map<string, number>();

    for (const m of memories) {
      const list = m.emotions && m.emotions.length > 0 ? m.emotions : [m.initialEmotion];
      list.forEach((e) => {
        if (e) emoCounts.set(e, (emoCounts.get(e) ?? 0) + 1);
      });
      if (m.bodySensations && m.bodySensations.length > 0) {
        m.bodySensations.forEach((b) => {
          const lbl = BODY_ZONE_LABELS[b.zone];
          bodyCounts.set(lbl, (bodyCounts.get(lbl) ?? 0) + 1);
        });
      } else if (m.bodyZone && BODY_ZONE_LABELS[m.bodyZone]) {
        const lbl = BODY_ZONE_LABELS[m.bodyZone];
        bodyCounts.set(lbl, (bodyCounts.get(lbl) ?? 0) + 1);
      }
      const lLbl = LIGHTING_LABELS[m.lighting];
      if (lLbl) lightCounts.set(lLbl, (lightCounts.get(lLbl) ?? 0) + 1);
    }

    const topOf = (map: Map<string, number>) =>
      Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);

    return {
      emotions: topOf(emoCounts),
      bodies: topOf(bodyCounts),
      lights: topOf(lightCounts),
    };
  }, [memories]);

  const handleCloseDetail = () => {
    setOpenId(null);
    onClearFocused();
    setFollowUpText('');
  };

  const handleAddFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openMemory || !followUpText.trim()) return;
    const updated: MemoryEntry = {
      ...openMemory,
      updatedAt: Date.now(),
      followUps: [
        ...openMemory.followUps,
        { id: `fu-${Date.now()}`, createdAt: Date.now(), text: followUpText.trim() },
      ],
    };
    onUpdateMemory(updated);
    setFollowUpText('');
  };

  const handleToggleLink = (targetId: string) => {
    if (!openMemory || targetId === openMemory.id) return;
    const exists = openMemory.linkedMemoryIds.includes(targetId);
    const nextLinks = exists
      ? openMemory.linkedMemoryIds.filter((id) => id !== targetId)
      : [...openMemory.linkedMemoryIds, targetId];
    onUpdateMemory({
      ...openMemory,
      updatedAt: Date.now(),
      linkedMemoryIds: nextLinks,
    });
  };

  const handleExport = () => {
    const json = exportVaultPayload(memories, rooms, placeMeta);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kriptomnezi-ani-arsivi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as {
          memories?: MemoryEntry[];
          rooms?: MemoryRoom[];
          placeMeta?: Record<string, PlaceMeta>;
        };
        if (Array.isArray(parsed.memories)) {
          onImportVault(parsed.memories, parsed.rooms, parsed.placeMeta);
        }
      } catch {
        // ignore invalid file
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="view-stack fade-in">
      <header className="view-header">
        <div>
          <h1 className="page-title">Anı arşivi ve şifa haritası</h1>
          <p className="page-subtitle">
            Yakalanan tüm anılar yalnızca kendi cihazında saklanır. Parçalar zamanla birbirine
            bağlanır ve tekrar işledikçe hafifler.
          </p>
        </div>
        <div className="header-actions no-print">
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={memories.length === 0}
            onClick={() => window.print()}
          >
            <Printer size={14} />
            <span>Yazdır / PDF</span>
          </button>
          <label className="btn-secondary btn-sm file-btn">
            <Upload size={14} />
            <span>Yükle</span>
            <input type="file" accept=".json" onChange={handleImportFile} hidden />
          </label>
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={memories.length === 0}
            onClick={handleExport}
          >
            <Download size={14} />
            <span>JSON</span>
          </button>
        </div>
      </header>

      {/* HEALING SUMMARY METRICS */}
      {memories.length > 0 && (
        <section className="stats-row">
          <div className="stat-box">
            <span className="stat-label">Kayıtlı anı</span>
            <div className="stat-val">{memories.length}</div>
            <p className="stat-sub">Yaşam çizelgesine işlenen</p>
          </div>
          <div className="stat-box accent">
            <span className="stat-label">Duygusal hafifleme</span>
            <div className="stat-val">
              {avgBefore} → {avgAfter}
            </div>
            <p className="stat-sub">Ortalama yük değişimi (10 üzerinden)</p>
          </div>
          <div className="stat-box">
            <span className="stat-label">Şifalanan / serbest</span>
            <div className="stat-val">{healedCount}</div>
            <p className="stat-sub">Yeniden işlenip hafifletilen</p>
          </div>
        </section>
      )}

      {/* EMOTIONAL RELIEF VISUAL CHART */}
      {recentChartItems.length > 0 && (
        <section className="surface-card relief-chart-card">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading">Duygusal hafifleme grafiği</h2>
              <span style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>
                Son {recentChartItems.length} anıda işleme öncesi (kum) vs sonrası (adaçayı) ağırlık
              </span>
            </div>
            <div className="pill-group">
              <span className="soft-pill amber">Önce</span>
              <span className="soft-pill sage">Sonra</span>
            </div>
          </div>

          <div className="relief-bars-grid">
            {recentChartItems.map((m) => (
              <div key={m.id} className="relief-col">
                <div className="relief-pair">
                  <div className="relief-bar-wrap" title={`Önce: ${m.intensityBefore}/10`}>
                    <div
                      className="relief-bar before"
                      style={{ height: `${m.intensityBefore * 10}%` }}
                    />
                  </div>
                  <div className="relief-bar-wrap" title={`Sonra: ${m.intensityAfter}/10`}>
                    <div
                      className="relief-bar after"
                      style={{ height: `${m.intensityAfter * 10}%` }}
                    />
                  </div>
                </div>
                <span className="relief-col-label" title={m.title}>
                  {m.title.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* JUNGIAN PATTERN MIRROR (AUTO RECURRING THEMES) */}
      {patterns && (
        <section className="surface-card pattern-mirror-card">
          <div className="section-header-row">
            <div>
              <span className="soft-pill sage">
                <Sparkles size={12} /> Jung Örüntü Aynası
              </span>
              <h2 className="section-heading" style={{ marginTop: 6 }}>
                Anılarında tekrar eden bilinçdışı izler
              </h2>
            </div>
          </div>
          <div className="pattern-grid">
            <div>
              <span className="section-label">En sık beliren duygular</span>
              <div className="pill-group" style={{ marginTop: 6 }}>
                {patterns.emotions.map(([name, cnt]) => (
                  <span key={name} className="soft-pill amber">
                    {name} · {cnt}x
                  </span>
                ))}
              </div>
            </div>
            {patterns.bodies.length > 0 && (
              <div>
                <span className="section-label">En sık hissedilen beden bölgeleri</span>
                <div className="pill-group" style={{ marginTop: 6 }}>
                  {patterns.bodies.map(([name, cnt]) => (
                    <span key={name} className="soft-pill sage">
                      {name} · {cnt}x
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <span className="section-label">Baskın ışık / atmosfer</span>
              <div className="pill-group" style={{ marginTop: 6 }}>
                {patterns.lights.map(([name, cnt]) => (
                  <span key={name} className="soft-pill sky">
                    {name} · {cnt}x
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SEARCH & AGE PERIOD FILTER */}
      {memories.length > 0 && (
        <div className="archive-controls no-print">
          <div className="search-wrap">
            <Search size={16} />
            <input
              type="text"
              className="text-input search-input"
              placeholder="Anı, duygu, oda veya kanca ara..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill ${ageFilter === 'all' ? 'active' : ''}`}
              onClick={() => setAgeFilter('all')}
            >
              Tüm Dönemler
            </button>
            {(Object.keys(AGE_PERIOD_LABELS) as AgePeriod[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`filter-pill ${ageFilter === key ? 'active' : ''}`}
                onClick={() => setAgeFilter(key)}
              >
                {AGE_PERIOD_LABELS[key].short}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* EMPTY STATE OR TIMELINE */}
      {memories.length === 0 ? (
        <section className="surface-card empty-archive">
          <Feather size={28} style={{ color: 'var(--accent)' }} />
          <h2 className="section-heading">Arşivin henüz tertemiz bir sayfa</h2>
          <p className="page-subtitle" style={{ textAlign: 'center' }}>
            İlk anı kazını başlattığında veya çocukluk evinden bir odaya dokunduğunda yakaladığın
            kırıntılar burada döneme göre dizilmeye başlayacak.
          </p>
          <button type="button" className="btn-primary" onClick={onStartNew}>
            <Plus size={16} />
            <span>İlk Anı Kazısını Başlat</span>
          </button>
        </section>
      ) : (
        <div className="timeline-list">
          {filtered.map((m) => {
            const ep = EPISTEMIC_META[m.epistemicStatus];
            const dropped = m.intensityBefore - m.intensityAfter;
            return (
              <button
                key={m.id}
                type="button"
                className="memory-card"
                onClick={() => setOpenId(m.id)}
              >
                <div className="memory-card-top">
                  <div className="pill-group">
                    <span className="soft-pill sage">
                      {AGE_PERIOD_LABELS[m.agePeriod].short}
                    </span>
                    <span className={`soft-pill ${ep.tone === 'neutral' ? '' : ep.tone}`}>
                      {ep.label}
                    </span>
                    {m.bilateralCompleted && (
                      <span className="soft-pill sky">
                        <Headphones size={11} /> Bilateral
                      </span>
                    )}
                    {m.voiceMemoDataUrl && (
                      <span className="soft-pill amber">
                        <Mic size={11} /> Sesli
                      </span>
                    )}
                    {m.roomLabel && (
                      <span className="soft-pill">
                        <MapPin size={11} /> {m.roomLabel}
                      </span>
                    )}
                  </div>
                  <span className="mono-num" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {new Date(m.createdAt).toLocaleDateString('tr-TR', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </div>

                <h3 className="memory-card-title">{m.title}</h3>
                <p className="memory-card-excerpt">{m.rawFragment}</p>

                <div className="memory-card-foot">
                  <span>
                    {m.initialEmotion}
                    {m.bodySensations && m.bodySensations.length > 0
                      ? ` · ${m.bodySensations.map((b) => BODY_ZONE_LABELS[b.zone]).join(', ')}`
                      : m.bodyZone && BODY_ZONE_LABELS[m.bodyZone]
                        ? ` · ${BODY_ZONE_LABELS[m.bodyZone]}`
                        : ''}
                  </span>
                  <span className="mono-num">
                    Yük: {m.intensityBefore} → <strong>{m.intensityAfter}</strong>
                    {dropped > 0 ? ` (−${dropped})` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* MEMORY DETAIL & PENNEBAKER REVISIT SHEET */}
      {openMemory && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={openMemory.title}
          onClick={handleCloseDetail}
        >
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <header className="modal-header">
              <div>
                <div className="pill-group" style={{ marginBottom: 6 }}>
                  <span className="soft-pill sage">
                    {AGE_PERIOD_LABELS[openMemory.agePeriod].label}
                  </span>
                  {openMemory.exactAgeHint && (
                    <span className="soft-pill">{openMemory.exactAgeHint}</span>
                  )}
                  {openMemory.bilateralCompleted && (
                    <span className="soft-pill sky">
                      <Headphones size={12} /> Çift Yönlü İşlendi ✓
                    </span>
                  )}
                </div>
                <h2>{openMemory.title}</h2>
              </div>
              <div className="header-actions">
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => {
                    onDeleteMemory(openMemory.id);
                    handleCloseDetail();
                  }}
                  aria-label="Anıyı Sil"
                >
                  <Trash2 size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleCloseDetail}
                  aria-label="Kapat"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className="detail-meta-strip">
              <span>Bakış: {PERSPECTIVE_META[openMemory.perspective].label}</span>
              <span>Işık: {LIGHTING_LABELS[openMemory.lighting]}</span>
              {openMemory.roomLabel && <span>Mekan: {openMemory.roomLabel}</span>}
              {openMemory.triggerCue && <span>Kanca: {openMemory.triggerCue}</span>}
            </div>

            {openMemory.bodySensations && openMemory.bodySensations.length > 0 && (
              <div className="selected-zones-summary">
                {openMemory.bodySensations.map((b) => (
                  <div key={b.zone} className="zone-summary-pill">
                    <strong>{BODY_ZONE_LABELS[b.zone]}:</strong>{' '}
                    <span>{b.sensations.join(', ') || 'seçili'}</span>
                  </div>
                ))}
              </div>
            )}

            {openMemory.activeDialogue && openMemory.activeDialogue.length > 0 && (
              <div className="dialogue-box">
                <span className="soft-pill sage" style={{ alignSelf: 'flex-start' }}>
                  <MessageCircle size={12} /> Aktif İmgelem İç Diyaloğu
                </span>
                <div className="dialogue-thread">
                  {openMemory.activeDialogue.map((turn, i) => (
                    <div key={i} className={`dialogue-bubble ${turn.speaker}`}>
                      <span className="dialogue-speaker">
                        {turn.speaker === 'adult' ? 'Yetişkin Ben' : 'O Günkü Küçük Halim'}
                      </span>
                      <p>{turn.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {openMemory.associationChain && openMemory.associationChain.length > 0 && (
              <div className="chain-flow">
                {openMemory.associationChain.map((w, i) => (
                  <React.Fragment key={`${w}-${i}`}>
                    {i > 0 && <span className="chain-arrow">→</span>}
                    <span className="chain-node">{w}</span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <div className="detail-block">
              <span className="section-label">Ham anı kırıntısı</span>
              {openMemory.voiceMemoDataUrl && (
                <div className="voice-memo-player" style={{ marginBottom: 8 }}>
                  <span className="soft-pill sage mono-num">
                    <Mic size={12} /> {openMemory.voiceMemoDurationSec ?? 1} sn
                  </span>
                  <audio controls src={openMemory.voiceMemoDataUrl} className="memo-audio-el" />
                </div>
              )}
              <p className="detail-serif-text">{openMemory.rawFragment}</p>
              {openMemory.deepenedDetail && (
                <p className="detail-sub-text">{openMemory.deepenedDetail}</p>
              )}
            </div>

            {(openMemory.adultTruthMismatch || openMemory.compassionLetter) && (
              <div className="detail-healing-card">
                <div className="section-header-row">
                  <span className="soft-pill sage">
                    <Heart size={12} /> Şifa &amp; Yeniden İşleme
                  </span>
                  <span className="mono-num" style={{ fontSize: '0.8rem', color: 'var(--accent)' }}>
                    Duygu ağırlığı: {openMemory.intensityBefore} → {openMemory.intensityAfter}
                  </span>
                </div>
                {openMemory.oldBelief && (
                  <p className="detail-sub-text">
                    <strong>O günkü sessiz inanç:</strong> {openMemory.oldBelief}
                  </p>
                )}
                {openMemory.adultTruthMismatch && (
                  <p className="detail-sub-text">
                    <strong>Bugünün gerçeği:</strong> {openMemory.adultTruthMismatch}
                  </p>
                )}
                {openMemory.compassionLetter && (
                  <blockquote className="compassion-quote">
                    &ldquo;{openMemory.compassionLetter}&rdquo;
                  </blockquote>
                )}
              </div>
            )}

            <div className="field-section">
              <span className="section-label">Doğruluk durumu (Sonradan teyit edersen güncelle)</span>
              <div className="chip-wrap">
                {(Object.keys(EPISTEMIC_META) as EpistemicStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`chip-btn ${openMemory.epistemicStatus === st ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateMemory({
                        ...openMemory,
                        epistemicStatus: st,
                        updatedAt: Date.now(),
                      })
                    }
                  >
                    {openMemory.epistemicStatus === st && <CheckCircle2 size={13} />}
                    <span>{EPISTEMIC_META[st].label}</span>
                  </button>
                ))}
              </div>
            </div>

            {memories.length > 1 && (
              <div className="field-section">
                <span className="section-label">
                  <Link2 size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  Bağlantılı anı parçaları
                </span>
                {resonantSuggestions.length > 0 && (
                  <div className="resonant-inline-suggestions">
                    <span className="soft-pill sage" style={{ alignSelf: 'flex-start' }}>
                      <Sparkles size={11} /> Ortak iz önerileri
                    </span>
                    <div className="resonant-list">
                      {resonantSuggestions.map(({ memory: other, reasons }) => {
                        const linked = openMemory.linkedMemoryIds.includes(other.id);
                        return (
                          <div key={other.id} className="resonant-item-card">
                            <div>
                              <strong>{other.title}</strong>
                              <span>{reasons.join(' · ')}</span>
                            </div>
                            <button
                              type="button"
                              className={`chip-btn ${linked ? 'active' : ''}`}
                              onClick={() => handleToggleLink(other.id)}
                            >
                              {linked ? 'Bağlı ✓' : '+ Bağla'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="chip-wrap">
                  {memories
                    .filter((other) => other.id !== openMemory.id)
                    .map((other) => {
                      const linked = openMemory.linkedMemoryIds.includes(other.id);
                      return (
                        <button
                          key={other.id}
                          type="button"
                          className={`chip-btn ${linked ? 'active' : ''}`}
                          onClick={() => handleToggleLink(other.id)}
                        >
                          {linked ? '✓ ' : '+ '}
                          {other.title}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="field-section">
              <span className="section-label">Sonradan gelen yeni kırıntılar / Devam notları</span>
              {openMemory.followUps.length > 0 && (
                <div className="followup-list">
                  {openMemory.followUps.map((f) => (
                    <div key={f.id} className="followup-item">
                      <span className="mono-num">
                        {new Date(f.createdAt).toLocaleDateString('tr-TR', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                      <p>{f.text}</p>
                    </div>
                  ))}
                </div>
              )}
              <form className="followup-form" onSubmit={handleAddFollowUp}>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Sonradan aklına düşen yeni bir detay veya his ekle..."
                  value={followUpText}
                  onChange={(e) => setFollowUpText(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn-secondary btn-sm"
                  disabled={!followUpText.trim()}
                >
                  Ekle
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { BodySensationEntry, BodyZone } from '../types';

interface Props {
  entries: BodySensationEntry[];
  onChange: (next: BodySensationEntry[]) => void;
}

export const BODY_ZONE_LABELS: Record<BodyZone, string> = {
  head: 'Baş / Zihin',
  face_jaw: 'Yüz / Çene',
  throat: 'Boğaz',
  shoulders: 'Omuzlar / Sırt',
  chest: 'Göğüs / Kalp',
  stomach: 'Mide / Karın',
  hands: 'Eller / Kollar',
  legs_feet: 'Bacaklar / Ayaklar',
};

const SENSATION_CHIPS = [
  'Sıkışma',
  'Ağırlık',
  'Boşluk',
  'Sıcaklık',
  'Soğukluk',
  'Titreme',
  'Uyuşma',
  'Düğüm',
  'Ürperti',
  'Hafiflik',
];

const HOTSPOTS: Array<{ id: BodyZone; cx: number; cy: number }> = [
  { id: 'head', cx: 80, cy: 20 },
  { id: 'face_jaw', cx: 80, cy: 36 },
  { id: 'throat', cx: 80, cy: 52 },
  { id: 'shoulders', cx: 46, cy: 68 },
  { id: 'chest', cx: 80, cy: 84 },
  { id: 'stomach', cx: 80, cy: 118 },
  { id: 'hands', cx: 128, cy: 132 },
  { id: 'legs_feet', cx: 66, cy: 186 },
];

export const BodyMapSelector: React.FC<Props> = ({ entries, onChange }) => {
  const [focusedZone, setFocusedZone] = useState<BodyZone | null>(
    entries[0]?.zone ?? null
  );
  const [customSensation, setCustomSensation] = useState('');

  const selectedZones = new Set(entries.map((e) => e.zone));
  const activeEntry =
    entries.find((e) => e.zone === focusedZone) ?? entries[entries.length - 1] ?? null;

  const handleToggleZone = (zone: BodyZone) => {
    if (selectedZones.has(zone)) {
      if (focusedZone === zone) {
        // Clicking an already-focused zone deselects it
        const remaining = entries.filter((e) => e.zone !== zone);
        onChange(remaining);
        setFocusedZone(remaining[remaining.length - 1]?.zone ?? null);
      } else {
        // Focus that zone so user can edit its own separate sensations!
        setFocusedZone(zone);
      }
      return;
    }

    const added: BodySensationEntry = { zone, sensations: [] };
    onChange([...entries, added]);
    setFocusedZone(zone);
  };

  const removeZone = (zone: BodyZone) => {
    const remaining = entries.filter((e) => e.zone !== zone);
    onChange(remaining);
    if (focusedZone === zone) {
      setFocusedZone(remaining[remaining.length - 1]?.zone ?? null);
    }
  };

  const toggleSensationForActive = (sens: string) => {
    if (!activeEntry) return;
    const has = activeEntry.sensations.includes(sens);
    const nextSens = has
      ? activeEntry.sensations.filter((s) => s !== sens)
      : [...activeEntry.sensations, sens];
    onChange(
      entries.map((e) =>
        e.zone === activeEntry.zone ? { ...e, sensations: nextSens } : e
      )
    );
  };

  const addCustomSensation = () => {
    const clean = customSensation.trim();
    if (!clean || !activeEntry) return;
    if (!activeEntry.sensations.includes(clean)) {
      onChange(
        entries.map((e) =>
          e.zone === activeEntry.zone
            ? { ...e, sensations: [...e.sensations, clean] }
            : e
        )
      );
    }
    setCustomSensation('');
  };

  return (
    <div className="bodymap-card">
      <div className="bodymap-visual">
        <svg
          viewBox="0 0 160 220"
          className="bodymap-svg full"
          role="img"
          aria-label="Tam beden çoklu his haritası"
        >
          {/* Full minimalist body silhouette */}
          <circle cx="80" cy="24" r="16" className="body-outline" />
          <path
            d="M70 42 C70 50, 52 54, 42 64 C34 72, 30 106, 28 134 C28 140, 38 140, 41 134 L48 92 L52 146 L52 204 C52 210, 64 210, 66 204 L74 156 L86 156 L94 204 C96 210, 108 210, 108 204 L108 146 L112 92 L119 134 C122 140, 132 140, 132 134 C130 106, 126 72, 118 64 C108 54, 90 50, 90 42 Z"
            className="body-outline"
          />

          {HOTSPOTS.map((spot) => {
            const isSelected = selectedZones.has(spot.id);
            const isFocused = activeEntry?.zone === spot.id;
            return (
              <g
                key={spot.id}
                className={`body-hotspot ${isSelected ? 'active' : ''} ${
                  isFocused ? 'focused' : ''
                }`}
                onClick={() => handleToggleZone(spot.id)}
              >
                <circle
                  cx={spot.cx}
                  cy={spot.cy}
                  r={isFocused ? 13 : isSelected ? 10.5 : 8}
                  className="hotspot-ring"
                />
                <circle
                  cx={spot.cx}
                  cy={spot.cy}
                  r={isFocused ? 5.5 : isSelected ? 4.8 : 3.5}
                  className="hotspot-dot"
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="bodymap-controls">
        <span className="section-label">
          Bedensel izler (Birden fazla bölge seçip her biri için ayrı his tanımlayabilirsin)
        </span>
        <div className="chip-wrap">
          {(Object.keys(BODY_ZONE_LABELS) as BodyZone[]).map((z) => {
            const isSelected = selectedZones.has(z);
            const isFocused = activeEntry?.zone === z;
            return (
              <button
                key={z}
                type="button"
                className={`chip-btn ${isSelected ? 'active' : ''} ${
                  isFocused ? 'focused-ring' : ''
                }`}
                onClick={() => handleToggleZone(z)}
              >
                <span>{BODY_ZONE_LABELS[z]}</span>
              </button>
            );
          })}
        </div>

        {/* Summary pills of all chosen regions with their own separate sensations */}
        {entries.length > 0 && (
          <div className="selected-zones-summary">
            {entries.map((entry) => (
              <div
                key={entry.zone}
                className={`zone-summary-pill ${
                  activeEntry?.zone === entry.zone ? 'editing' : ''
                }`}
                onClick={() => setFocusedZone(entry.zone)}
              >
                <strong>{BODY_ZONE_LABELS[entry.zone]}:</strong>{' '}
                <span>
                  {entry.sensations.length > 0
                    ? entry.sensations.join(', ')
                    : 'his seçilmedi'}
                </span>
                <button
                  type="button"
                  className="chain-remove"
                  aria-label={`${BODY_ZONE_LABELS[entry.zone]} kaldır`}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeZone(entry.zone);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Per-zone sensation selector + custom input */}
        {activeEntry && (
          <div className="zone-editor-box">
            <span className="section-label" style={{ marginBottom: 6 }}>
              <strong>{BODY_ZONE_LABELS[activeEntry.zone]}</strong> bölgesindeki hisler (çoklu
              seçim):
            </span>
            <div className="chip-wrap">
              {SENSATION_CHIPS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip-btn ${
                    activeEntry.sensations.includes(s) ? 'active' : ''
                  }`}
                  onClick={() => toggleSensationForActive(s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="custom-sensation-row">
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 36, fontSize: '0.83rem' }}
                placeholder={`"${BODY_ZONE_LABELS[activeEntry.zone]}" için kendi hissini yaz (ör. yanma, karıncalanma)...`}
                value={customSensation}
                onChange={(e) => setCustomSensation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSensation();
                  }
                }}
              />
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={!customSensation.trim()}
                onClick={addCustomSensation}
              >
                <Plus size={14} /> Ekle
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

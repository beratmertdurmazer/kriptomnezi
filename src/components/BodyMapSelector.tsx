import React from 'react';
import { BodyZone } from '../types';

interface Props {
  zone: BodyZone;
  sensation: string;
  onChangeZone: (z: BodyZone) => void;
  onChangeSensation: (s: string) => void;
}

export const BODY_ZONE_LABELS: Record<BodyZone, string> = {
  head: 'Baş / Zihin',
  throat: 'Boğaz',
  chest: 'Göğüs / Kalp',
  stomach: 'Mide / Karın',
  shoulders: 'Omuzlar / Sırt',
  hands: 'Eller / Kollar',
  none: 'Belirgin değil',
};

const SENSATION_CHIPS = [
  'Sıkışma',
  'Ağırlık',
  'Boşluk',
  'Sıcaklık',
  'Titreme',
  'Ürperti',
  'Hafiflik',
];

const HOTSPOTS: Array<{ id: Exclude<BodyZone, 'none'>; cx: number; cy: number; label: string }> = [
  { id: 'head', cx: 80, cy: 28, label: 'Baş' },
  { id: 'throat', cx: 80, cy: 56, label: 'Boğaz' },
  { id: 'shoulders', cx: 46, cy: 76, label: 'Omuz' },
  { id: 'chest', cx: 80, cy: 90, label: 'Göğüs' },
  { id: 'stomach', cx: 80, cy: 128, label: 'Karın' },
  { id: 'hands', cx: 126, cy: 132, label: 'Eller' },
];

export const BodyMapSelector: React.FC<Props> = ({
  zone,
  sensation,
  onChangeZone,
  onChangeSensation,
}) => {
  return (
    <div className="bodymap-card">
      <div className="bodymap-visual">
        <svg
          viewBox="0 0 160 185"
          className="bodymap-svg"
          role="img"
          aria-label="Bedensel his haritası"
        >
          {/* Minimal serene upper-body silhouette */}
          <circle cx="80" cy="28" r="18" className="body-outline" />
          <path
            d="M68 48 C68 56, 52 60, 42 70 C34 78, 30 112, 28 142 C28 148, 38 148, 41 142 L48 96 L52 172 L108 172 L112 96 L119 142 C122 148, 132 148, 132 142 C130 112, 126 78, 118 70 C108 60, 92 56, 92 48 Z"
            className="body-outline"
          />

          {HOTSPOTS.map((spot) => {
            const active = zone === spot.id;
            return (
              <g
                key={spot.id}
                className={`body-hotspot ${active ? 'active' : ''}`}
                onClick={() => onChangeZone(active ? 'none' : spot.id)}
              >
                <circle cx={spot.cx} cy={spot.cy} r={active ? 13 : 9} className="hotspot-ring" />
                <circle cx={spot.cx} cy={spot.cy} r={active ? 5.5 : 4} className="hotspot-dot" />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="bodymap-controls">
        <span className="section-label">Bedensel iz (4 yaş öncesi anılar bedende saklanır)</span>
        <div className="chip-wrap">
          {(Object.keys(BODY_ZONE_LABELS) as BodyZone[]).map((z) => (
            <button
              key={z}
              type="button"
              className={`chip-btn ${zone === z ? 'active' : ''}`}
              onClick={() => onChangeZone(z)}
            >
              {BODY_ZONE_LABELS[z]}
            </button>
          ))}
        </div>

        {zone !== 'none' && (
          <div style={{ marginTop: 6 }}>
            <span className="section-label" style={{ marginBottom: 6 }}>
              {BODY_ZONE_LABELS[zone]} bölgesindeki his nasıl?
            </span>
            <div className="chip-wrap">
              {SENSATION_CHIPS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip-btn ${sensation === s ? 'active' : ''}`}
                  onClick={() => onChangeSensation(sensation === s ? '' : s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

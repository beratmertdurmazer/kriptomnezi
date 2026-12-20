import React from 'react';
import {
  ArrowRight,
  Clock,
  Heart,
  Link2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { MemoryEntry } from '../types';
import {
  buildPersonalHealingSynthesis,
  findResonantMemories,
} from '../engine/localSynthesis';

interface Props {
  entry: MemoryEntry;
  allMemories: MemoryEntry[];
  onViewDetail: () => void;
  onGoHome: () => void;
}

export const HealingSummaryModal: React.FC<Props> = ({
  entry,
  allMemories,
  onViewDetail,
  onGoHome,
}) => {
  const synthesis = buildPersonalHealingSynthesis(entry, allMemories.length);
  const resonant = findResonantMemories(entry, allMemories);
  const drop = entry.intensityBefore - entry.intensityAfter;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kişisel Şifa ve Bütünleşme Özeti"
      onClick={onViewDetail}
    >
      <div
        className="modal-sheet healing-summary-sheet fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <span className="soft-pill sage">
              <Sparkles size={12} /> Yerel Şifa ve Bütünleşme Özeti
            </span>
            <h2 style={{ marginTop: 8 }}>{synthesis.headline}</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onViewDetail}
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </header>

        <div className="summary-shift-banner">
          <div className="summary-shift-item">
            <span>Kaydedilen anı</span>
            <strong>{entry.title}</strong>
          </div>
          <div className="summary-shift-metric">
            <span className="mono-num">
              {entry.intensityBefore} → {entry.intensityAfter}
            </span>
            <small>{drop > 0 ? `${drop} puan hafifledi` : 'Kayıt altına alındı'}</small>
          </div>
        </div>

        <div className="summary-cards-stack">
          <div className="summary-insight-card">
            <div className="summary-insight-head">
              <Heart size={15} />
              <strong>Bedensel ve Duygusal Yansıma</strong>
            </div>
            <p>{synthesis.somaticReflection}</p>
            <p style={{ marginTop: 6 }}>{synthesis.emotionalShiftNote}</p>
          </div>

          {resonant.length > 0 && (
            <div className="summary-insight-card resonant">
              <div className="summary-insight-head">
                <Link2 size={15} />
                <strong>Arşivinde Ortak İz Taşıyan Anılar</strong>
              </div>
              <div className="resonant-list">
                {resonant.map(({ memory, reasons }) => (
                  <div key={memory.id} className="resonant-row">
                    <strong>{memory.title}</strong>
                    <span>{reasons.join(' · ')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="summary-insight-card cadence">
            <div className="summary-insight-head">
              <Clock size={15} />
              <strong>Bundan Sonra Ne Yapmalısın?</strong>
            </div>
            <p>{synthesis.nextCadenceAdvice}</p>
          </div>
        </div>

        <div className="inline-notice sage" style={{ marginTop: 2 }}>
          <ShieldCheck size={15} />
          <span>
            Bu özet yapay zeka kullanmadan, tamamen kendi cihazındaki kayıtlarından anlık olarak
            oluşturuldu.
          </span>
        </div>

        <div className="step-nav" style={{ paddingTop: 12 }}>
          <button type="button" className="btn-subtle" onClick={onGoHome}>
            Ana Sayfaya Dön
          </button>
          <button type="button" className="btn-primary" onClick={onViewDetail}>
            <span>Anı Detayını Gör</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

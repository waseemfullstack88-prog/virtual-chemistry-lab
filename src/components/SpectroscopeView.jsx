import { useCallback, useEffect, useRef, useState } from 'react';
import { GitCompare, X } from 'lucide-react';
import {
  SPECTRUM_MIN_NM,
  SPECTRUM_MAX_NM,
  SCALE_TICKS_NM,
  wavelengthToRatio,
  wavelengthToRgb,
  getSpectrumForSalt,
  buildLineTooltip,
} from '../data/emissionSpectra';

const FADE_IN_DELAY_MS = 300;
const LINE_STAGGER_MS = 100;

function useLineReveal(lineCount, startDelayMs) {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    const timers = [];
    for (let i = 0; i < lineCount; i++) {
      timers.push(
        setTimeout(() => setVisibleCount(i + 1), startDelayMs + (i + 1) * LINE_STAGGER_MS)
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [lineCount, startDelayMs]);

  return visibleCount;
}

function AnimatedSpectrumBar({ salt, spectrum, dashed, label, barHeight, startDelayMs }) {
  const visibleCount = useLineReveal(spectrum.lines.length, startDelayMs);
  return (
    <SpectrumBar
      salt={salt}
      spectrum={spectrum}
      visibleCount={visibleCount}
      dashed={dashed}
      label={label}
      barHeight={barHeight}
    />
  );
}

function drawRainbow(ctx, width, height) {
  const imageData = ctx.createImageData(width, height);
  for (let x = 0; x < width; x++) {
    const nm = SPECTRUM_MIN_NM + (x / width) * (SPECTRUM_MAX_NM - SPECTRUM_MIN_NM);
    const { r, g, b } = wavelengthToRgb(nm);
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 4;
      imageData.data[i] = r;
      imageData.data[i + 1] = g;
      imageData.data[i + 2] = b;
      imageData.data[i + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

function SpectrumBar({
  salt,
  spectrum,
  visibleCount,
  dashed = false,
  label,
  barHeight = 56,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  const paintRainbow = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = barHeight * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${barHeight}px`;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    drawRainbow(ctx, width, barHeight);
  }, [barHeight]);

  useEffect(() => {
    paintRainbow();
    const ro = new ResizeObserver(paintRainbow);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [paintRainbow]);

  const sortedLines = [...spectrum.lines].sort((a, b) => a.wavelength - b.wavelength);

  return (
    <div className="space-y-2">
      {label && (
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</p>
      )}
      <div ref={containerRef} className="relative w-full rounded-lg overflow-hidden border border-white/10 shadow-inner">
        <canvas ref={canvasRef} className="block w-full" aria-hidden />
        <div className="absolute inset-0 pointer-events-none">
          {sortedLines.map((line, index) => {
            const left = `${wavelengthToRatio(line.wavelength) * 100}%`;
            const isVisible = index < visibleCount;
            return (
              <div
                key={`${line.wavelength}-${dashed}`}
                className="absolute top-0 bottom-0 pointer-events-auto transition-opacity duration-200"
                style={{
                  left,
                  transform: 'translateX(-50%)',
                  opacity: isVisible ? 1 : 0,
                  width: dashed ? 0 : 3,
                }}
                onMouseEnter={() =>
                  setTooltip({
                    text: buildLineTooltip(line, salt.metalIon),
                    left,
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              >
                {dashed ? (
                  <div
                    className="h-full w-[3px]"
                    style={{
                      backgroundImage: `repeating-linear-gradient(to bottom, ${line.hex} 0px, ${line.hex} 5px, transparent 5px, transparent 9px)`,
                      boxShadow: `0 0 8px 2px ${line.hex}99, 0 0 16px 4px ${line.hex}44`,
                    }}
                  />
                ) : (
                  <div
                    className="h-full w-[3px] rounded-full"
                    style={{
                      backgroundColor: line.hex,
                      boxShadow: `0 0 8px 2px ${line.hex}, 0 0 18px 6px ${line.hex}66`,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
        {tooltip && (
          <div
            className="absolute -top-9 z-10 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-100 bg-slate-900 shadow-lg border border-slate-800 whitespace-nowrap pointer-events-none -translate-x-1/2"
            style={{ left: tooltip.left }}
          >
            {tooltip.text}
          </div>
        )}
      </div>
    </div>
  );
}

function EducationCard({ title, children, accentHex }) {
  return (
    <div
      className="rounded-xl border p-4 space-y-2 bg-brand-panel-light/20"
      style={{
        borderColor: `${accentHex}40`,
        boxShadow: `0 4px 20px ${accentHex}12`,
      }}
    >
      <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: accentHex }}>
        {title}
      </h4>
      <p className="text-xs text-slate-300 leading-relaxed">{children}</p>
    </div>
  );
}

export default function SpectroscopeView({
  salt,
  allSalts,
  compareSalt,
  onCompareSaltChange,
}) {
  const [compareOpen, setCompareOpen] = useState(false);

  const spectrum = getSpectrumForSalt(salt);
  const compareSpectrum = compareSalt ? getSpectrumForSalt(compareSalt) : null;

  const closeCompare = () => {
    setCompareOpen(false);
    onCompareSaltChange?.(null);
  };

  const compareStartDelay =
    FADE_IN_DELAY_MS + (spectrum?.lines.length ?? 0) * LINE_STAGGER_MS;

  if (!spectrum) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center text-slate-400 text-sm">
        No emission spectrum data available for {salt?.metalIon ?? 'this ion'}.
      </div>
    );
  }

  const accent = salt.hexCode;
  const compareOptions = allSalts.filter((s) => s.id !== salt.id);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-y-auto salt-list-scroll bg-[#060a14] p-4 md:p-6 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg md:text-xl font-bold text-slate-100">
          Emission Spectrum — {salt.name}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (compareOpen ? closeCompare() : setCompareOpen(true))}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 ${
              compareOpen
                ? 'bg-brand-accent/20 border-brand-accent/50 text-brand-accent'
                : 'bg-brand-panel-light/30 border-brand-border text-slate-400 hover:text-slate-200 hover:border-slate-600'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            Compare
          </button>
          {compareOpen && (
            <button
              type="button"
              onClick={closeCompare}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-900/5"
              aria-label="Close compare"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {compareOpen && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="compare-salt" className="text-xs text-slate-500 font-medium">
            Compare with:
          </label>
          <select
            id="compare-salt"
            value={compareSalt?.id ?? ''}
            onChange={(e) => {
              const next = allSalts.find((s) => s.id === e.target.value);
              onCompareSaltChange?.(next ?? null);
            }}
            className="text-sm bg-brand-bg border border-brand-border rounded-lg px-3 py-1.5 text-slate-200 focus:border-brand-accent/50 focus:outline-none"
          >
            <option value="">Select a salt…</option>
            {compareOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-6">
        <AnimatedSpectrumBar
          key={salt.id}
          salt={salt}
          spectrum={spectrum}
          label={compareOpen ? salt.name : undefined}
          barHeight={compareOpen ? 48 : 64}
          startDelayMs={FADE_IN_DELAY_MS}
        />

        {compareOpen && compareSpectrum && compareSalt && (
          <AnimatedSpectrumBar
            key={compareSalt.id}
            salt={compareSalt}
            spectrum={compareSpectrum}
            dashed
            label={compareSalt.name}
            barHeight={48}
            startDelayMs={compareStartDelay}
          />
        )}

        {compareOpen && compareSalt && !compareSpectrum && (
          <p className="text-xs text-slate-500">No spectrum data for {compareSalt.metalIon}.</p>
        )}

        <div className="flex justify-between text-[10px] font-mono text-slate-500 px-0.5">
          {SCALE_TICKS_NM.map((nm) => (
            <span key={nm}>{nm}</span>
          ))}
        </div>
        <p className="text-[10px] text-slate-400 text-center -mt-4">Wavelength (nm)</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-auto">
        <EducationCard title="Why These Lines?" accentHex={accent}>
          {spectrum.whyLines}
        </EducationCard>
        <EducationCard title="Dominant Color" accentHex={accent}>
          <span className="font-semibold text-slate-100">
            {spectrum.dominantWavelength} nm — {spectrum.dominantColorName}
          </span>
          <br />
          {spectrum.dominantExplanation}
        </EducationCard>
        <EducationCard title="Fun Fact" accentHex={accent}>
          {spectrum.funFact}
        </EducationCard>
      </div>
    </div>
  );
}

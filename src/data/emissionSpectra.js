/** Visible range for spectrum display (nm) */
export const SPECTRUM_MIN_NM = 380;
export const SPECTRUM_MAX_NM = 700;
export const SCALE_TICKS_NM = [400, 450, 500, 550, 600, 650, 700];

/** @typedef {{ wavelength: number, colorName: string, hex: string, label?: string }} EmissionLine */
/** @typedef {{ lines: EmissionLine[], dominantWavelength: number, dominantColorName: string, whyLines: string, dominantExplanation: string, funFact: string }} IonSpectrum */

/** @type {Record<string, IonSpectrum>} */
export const emissionSpectraByIon = {
  'Na⁺': {
    lines: [
      { wavelength: 589, colorName: 'Yellow', hex: '#FFE566', label: 'D-line' },
      { wavelength: 590, colorName: 'Yellow', hex: '#FFE566' },
    ],
    dominantWavelength: 589,
    dominantColorName: 'Bright Yellow',
    whyLines:
      'When sodium atoms are heated, electrons jump to higher energy levels and fall back down, releasing photons at fixed wavelengths. The famous sodium D-lines at 589–590 nm are so intense they dominate what your eye sees.',
    dominantExplanation:
      'The pair of lines at 589–590 nm sit in the yellow region of visible light and are far brighter than other sodium emissions, which is why sodium salts produce an unmistakable golden-yellow flame.',
    funFact:
      'Low-pressure sodium street lamps use the same 589 nm emission — they are among the most efficient outdoor lights ever made, bathing roads in that characteristic orange-yellow glow.',
  },
  'K⁺': {
    lines: [
      { wavelength: 404, colorName: 'Violet', hex: '#8B5CF6' },
      { wavelength: 766, colorName: 'Red', hex: '#EF4444' },
      { wavelength: 769, colorName: 'Red', hex: '#F87171' },
    ],
    dominantWavelength: 404,
    dominantColorName: 'Lilac/Violet',
    whyLines:
      'Potassium emits several discrete wavelengths when excited. The violet line near 404 nm and the deep red doublet near 766–769 nm together give the flame its pale lilac appearance rather than a single pure color.',
    dominantExplanation:
      'Although the red lines are strong, the violet 404 nm emission is what gives the flame its characteristic lilac tint in a flame test, especially when viewed through a cobalt blue glass that filters yellow sodium contamination.',
    funFact:
      'Potassium’s spectral fingerprint is used in atomic absorption spectroscopy to measure potassium levels in blood and soil samples with extraordinary precision.',
  },
  'Li⁺': {
    lines: [
      { wavelength: 671, colorName: 'Red', hex: '#DC2626' },
      { wavelength: 610, colorName: 'Orange', hex: '#F97316' },
    ],
    dominantWavelength: 671,
    dominantColorName: 'Crimson Red',
    whyLines:
      'Lithium’s outer electron transitions produce bright red and orange emission lines. Each wavelength corresponds to a specific energy gap between atomic orbitals.',
    dominantExplanation:
      'The intense 671 nm red line is the strongest visible transition for lithium and overwhelms the weaker orange line, producing the deep crimson flame color used to identify lithium in minerals and fireworks.',
    funFact:
      'Crimson-red lithium salts are a staple in red fireworks and emergency signal flares because that 671 nm line is so vivid even in daylight smoke.',
  },
  'Ca²⁺': {
    lines: [
      { wavelength: 422, colorName: 'Violet', hex: '#7C3AED' },
      { wavelength: 554, colorName: 'Green', hex: '#22C55E' },
      { wavelength: 622, colorName: 'Orange-Red', hex: '#EA580C' },
    ],
    dominantWavelength: 622,
    dominantColorName: 'Brick Red',
    whyLines:
      'Calcium ions emit multiple spectral lines across violet, green, and orange-red. The mix of wavelengths blends in the eye to produce the familiar brick-red flame color.',
    dominantExplanation:
      'The orange-red line at 622 nm, combined with weaker violet and green contributions, gives calcium flames their distinctive brick-red to orange-red appearance in qualitative analysis.',
    funFact:
      'Calcium’s orange-red emission is used in brick-colored fireworks and helps geologists identify limestone-bearing rocks during field spectroscopy surveys.',
  },
  'Cu²⁺': {
    lines: [
      { wavelength: 515, colorName: 'Green', hex: '#10B981' },
      { wavelength: 522, colorName: 'Green', hex: '#34D399' },
      { wavelength: 578, colorName: 'Yellow', hex: '#EAB308' },
    ],
    dominantWavelength: 515,
    dominantColorName: 'Blue-Green',
    whyLines:
      'Copper(II) produces a rich set of green and yellow-green lines from electron transitions in its complex electronic structure, especially when halides are present in the flame.',
    dominantExplanation:
      'The green lines around 515–522 nm are the most visually prominent for copper(II) in a flame test, giving the characteristic blue-green flame prized in pyrotechnics.',
    funFact:
      'Copper compounds create the stunning blue-green colors in “Roman candle” fireworks and were historically used to color stained glass and patina on bronze statues.',
  },
  'Ba²⁺': {
    lines: [
      { wavelength: 487, colorName: 'Blue-Green', hex: '#06B6D4' },
      { wavelength: 514, colorName: 'Green', hex: '#4ADE80' },
      { wavelength: 553, colorName: 'Yellow-Green', hex: '#A3E635' },
    ],
    dominantWavelength: 553,
    dominantColorName: 'Apple Green',
    whyLines:
      'Barium emits several lines in the blue-green to yellow-green range. Each line arises from quantized energy releases as excited barium electrons return to lower states.',
    dominantExplanation:
      'The yellow-green 553 nm line together with the 514 nm green emission produces barium’s pale apple-green flame, making it easy to distinguish from copper’s deeper blue-green.',
    funFact:
      'Barium’s green flame color is essential in green fireworks, and barium sulfate is the “barium meal” contrast agent used in medical X-ray imaging of the digestive tract.',
  },
  'Sr²⁺': {
    lines: [
      { wavelength: 461, colorName: 'Blue', hex: '#3B82F6' },
      { wavelength: 496, colorName: 'Blue-Green', hex: '#2DD4BF' },
      { wavelength: 641, colorName: 'Red', hex: '#EF4444' },
    ],
    dominantWavelength: 641,
    dominantColorName: 'Scarlet Red',
    whyLines:
      'Strontium’s spectrum spans blue, blue-green, and a powerful red line. The red emission is what students remember from flame tests and emergency flares.',
    dominantExplanation:
      'The brilliant 641 nm red line dominates strontium’s visible spectrum, overwhelming the weaker blue lines and producing the intense scarlet flame color.',
    funFact:
      'Strontium salts power the vivid red in road flares and many fireworks — the same 641 nm signature makes strontium unmistakable in spectroscopic identification.',
  },
  'Fe³⁺': {
    lines: [
      { wavelength: 438, colorName: 'Violet-Blue', hex: '#6366F1' },
      { wavelength: 527, colorName: 'Green', hex: '#84CC16' },
      { wavelength: 630, colorName: 'Red', hex: '#F59E0B' },
    ],
    dominantWavelength: 630,
    dominantColorName: 'Gold/Orange',
    whyLines:
      'Iron(III) produces numerous faint lines across the visible spectrum. In a flame test, the warmer orange-gold tones come from the stronger red-orange emissions mixed with green and violet-blue contributions.',
    dominantExplanation:
      'The orange-red 630 nm region, combined with green and violet lines, gives iron flames their gold or orange-yellow spark-like appearance rather than a single pure hue.',
    funFact:
      'Iron’s complex spectrum is the basis for stellar classification — astronomers measure iron emission and absorption lines in starlight to determine temperature and composition.',
  },
  'Pb²⁺': {
    lines: [
      { wavelength: 406, colorName: 'Violet', hex: '#A78BFA' },
      { wavelength: 502, colorName: 'Green', hex: '#22C55E' },
      { wavelength: 680, colorName: 'Deep Red', hex: '#B91C1C' },
    ],
    dominantWavelength: 406,
    dominantColorName: 'Pale Blue/Grey',
    whyLines:
      'Lead ions emit weak but distinctive lines in the violet, green, and deep red. Because lead compounds are toxic, this spectrum is studied more in spectroscopy labs than in open bench flame tests.',
    dominantExplanation:
      'The pale blue-grey flame appearance comes mainly from the violet 406 nm line and weaker green contributions, with little overall intensity compared to alkali metals.',
    funFact:
      'Lead’s spectral lines were used by early analytical chemists to detect lead poisoning in pigments and water — modern labs use safer instrumental methods instead of open flames.',
  },
  'Zn²⁺': {
    lines: [
      { wavelength: 472, colorName: 'Blue', hex: '#60A5FA' },
      { wavelength: 481, colorName: 'Blue', hex: '#38BDF8' },
      { wavelength: 636, colorName: 'Red', hex: '#FB7185' },
    ],
    dominantWavelength: 481,
    dominantColorName: 'Pale Green/Blue',
    whyLines:
      'Zinc emits bright blue lines near 472–481 nm and a red line at 636 nm. The blue-green blend is what produces zinc’s pale bluish-green flame in qualitative tests.',
    dominantExplanation:
      'The strong blue doublet near 481 nm dominates visually, giving zinc flames their pale green-blue color that distinguishes zinc from copper’s deeper green.',
    funFact:
      'Zinc’s blue emission appears in “electric blue” fireworks, and zinc oxide is used in sunscreens and rubber manufacturing — unrelated to flames but tied to the same element.',
  },
  'Cs⁺': {
    lines: [
      { wavelength: 455, colorName: 'Blue', hex: '#0000FF' },
      { wavelength: 852, colorName: 'Infrared', hex: '#FF0000' }
    ],
    dominantWavelength: 455,
    dominantColorName: 'Blue-Violet',
    whyLines: 'Cesium emits strongly in the blue region at 455 nm, which gives it a distinct blue-violet flame.',
    dominantExplanation: 'The 455 nm line is the most intense visible line, overshadowing weaker infrared and red lines.',
    funFact: 'Cesium means "sky blue" in Latin, named specifically after these beautiful blue spectral lines.'
  },
  'Rb⁺': {
    lines: [
      { wavelength: 420, colorName: 'Violet', hex: '#8A2BE2' },
      { wavelength: 780, colorName: 'Red', hex: '#FF0000' }
    ],
    dominantWavelength: 780,
    dominantColorName: 'Red-Violet',
    whyLines: 'Rubidium emits both a strong deep red line and a violet line, combining to create a red-violet color.',
    dominantExplanation: 'The red 780 nm line is dominant, mixing with the violet 420 nm line.',
    funFact: 'Rubidium is named from the Latin word "rubidus", meaning deepest red, due to its distinct red spectral lines.'
  },
  'In³⁺': {
    lines: [
      { wavelength: 451, colorName: 'Indigo', hex: '#4B0082' }
    ],
    dominantWavelength: 451,
    dominantColorName: 'Blue',
    whyLines: 'Indium has a brilliant indigo-blue emission line at 451 nm.',
    dominantExplanation: 'This single strong blue line gives the indium flame its characteristic bright blue color.',
    funFact: 'Indium was named after the indigo color of its spectral line.'
  },
  'Tl⁺': {
    lines: [
      { wavelength: 535, colorName: 'Emerald Green', hex: '#50C878' }
    ],
    dominantWavelength: 535,
    dominantColorName: 'Emerald Green',
    whyLines: 'Thallium produces a stunningly bright and sharp green line at 535 nm.',
    dominantExplanation: 'This intensely bright emerald green line is unmistakable and dominates the entire visible spectrum.',
    funFact: 'Thallium is named after the Greek word "thallos", meaning a green shoot or twig, inspired by this spectral line.'
  },
  'B³⁺': {
    lines: [
      { wavelength: 518, colorName: 'Green', hex: '#00FF00' },
      { wavelength: 546, colorName: 'Green', hex: '#00FF00' }
    ],
    dominantWavelength: 518,
    dominantColorName: 'Bright Green',
    whyLines: 'Boron compounds emit a series of molecular bands in the green region rather than sharp atomic lines.',
    dominantExplanation: 'The strong emission around 518-546 nm creates a brilliant apple-green flame.',
    funFact: 'Boric acid dissolved in methanol burns with a spectacularly bright green flame, a favorite demonstration in chemistry classes.'
  },
  'Se': {
    lines: [
      { wavelength: 470, colorName: 'Azure Blue', hex: '#007FFF' }
    ],
    dominantWavelength: 470,
    dominantColorName: 'Blue',
    whyLines: 'Selenium emits blue lines in a flame test, creating a beautiful azure color.',
    dominantExplanation: 'The 470 nm emission gives the flame its strong blue appearance.',
    funFact: 'Selenium is named after Selene, the Greek goddess of the moon.'
  },
  'As³⁺': {
    lines: [
      { wavelength: 470, colorName: 'Pale Blue', hex: '#ADD8E6' }
    ],
    dominantWavelength: 470,
    dominantColorName: 'Pale Blue',
    whyLines: 'Arsenic emits a pale, ghostly blue light when heated.',
    dominantExplanation: 'The blue emission at 470 nm provides a weak but visible blue hue to the flame.',
    funFact: 'Arsenic was historically used in green pigments, but its flame test reveals a blue color.'
  },
  'Sb³⁺': {
    lines: [
      { wavelength: 490, colorName: 'Pale Green', hex: '#98FB98' }
    ],
    dominantWavelength: 490,
    dominantColorName: 'Pale Green',
    whyLines: 'Antimony emits a pale yellow-green or bluish-green flame.',
    dominantExplanation: 'Emission lines around 490 nm create this pale greenish effect.',
    funFact: 'Antimony has been used since ancient times as a cosmetic (kohl) for the eyes.'
  },
  'Mo⁶⁺': {
    lines: [
      { wavelength: 550, colorName: 'Yellow-Green', hex: '#9ACD32' }
    ],
    dominantWavelength: 550,
    dominantColorName: 'Yellow-Green',
    whyLines: 'Molybdenum emits a yellowish-green color when heated in a flame.',
    dominantExplanation: 'The 550 nm region of emission gives the flame a yellow-green tint.',
    funFact: 'Molybdenum is an essential trace element for most biological organisms.'
  }
};

/**
 * Map wavelength (nm) to horizontal position ratio [0, 1] on the spectrum bar.
 */
export function wavelengthToRatio(nm) {
  return (nm - SPECTRUM_MIN_NM) / (SPECTRUM_MAX_NM - SPECTRUM_MIN_NM);
}

/**
 * Approximate RGB for a wavelength in the visible range (for rainbow gradient).
 */
export function wavelengthToRgb(nm) {
  let r = 0;
  let g = 0;
  let b = 0;

  if (nm >= 380 && nm < 440) {
    r = (-(nm - 440) / 60);
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    g = 1;
    b = (-(nm - 510) / 20);
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = (-(nm - 645) / 65);
  } else if (nm >= 645 && nm <= 700) {
    r = 1;
  }

  const fade = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 680 ? 0.3 + (0.7 * (700 - nm)) / 20 : 1;
  return {
    r: Math.round(255 * Math.max(0, Math.min(1, r * fade))),
    g: Math.round(255 * Math.max(0, Math.min(1, g * fade))),
    b: Math.round(255 * Math.max(0, Math.min(1, b * fade))),
  };
}

export function getSpectrumForSalt(salt) {
  if (!salt?.metalIon) return null;
  return emissionSpectraByIon[salt.metalIon] ?? null;
}

export function buildLineTooltip(line, metalIon) {
  const tag = line.label ? ` (${metalIon} ${line.label})` : ` (${metalIon})`;
  return `${line.wavelength} nm — ${line.colorName}${tag}`;
}

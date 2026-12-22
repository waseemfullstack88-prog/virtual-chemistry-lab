const VALID_ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr',
  'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn',
  'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd',
  'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb',
  'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg',
  'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th',
  'Pa', 'U', 'Np', 'Pu', 'Am', 'Cm', 'Bk', 'Cf', 'Es', 'Fm',
  'Md', 'No', 'Lr', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds',
  'Rg', 'Cn', 'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og'
]);

import { METAL_IONS } from '../data/flameColors';

export function validateSalt(name, formula) {
  const result = {
    isValid: false,
    error: null,
    isDangerous: false,
    dangerReason: null,
    dangerExplanation: null,
    metalIon: null,
    flameColor: null,
    hexCode: null,
  };

  if (!name || name.trim() === '') {
    result.error = "Salt name cannot be empty.";
    return result;
  }

  if (!formula || formula.trim() === '') {
    result.error = "Chemical formula cannot be empty.";
    return result;
  }

  // 1. Syntax Check
  // Match elements (e.g. Na, Cl) and optionally numbers/parentheses.
  // We'll extract all potential element symbols.
  const elementRegex = /([A-Z][a-z]*)/g;
  let match;
  let hasValidElement = false;
  const elementsFound = [];

  while ((match = elementRegex.exec(formula)) !== null) {
    const el = match[1];
    elementsFound.push(el);
    if (!VALID_ELEMENTS.has(el)) {
      result.error = `Invalid formula. Check element symbols and capitalization (found unknown "${el}").`;
      return result;
    }
    hasValidElement = true;
  }

  // Check if there are invalid lowercase letters not part of an element (like NaCll -> Cl, l is left over)
  // We can strip all valid elements, numbers, parentheses, and unicode sub/superscripts.
  const remainder = formula.replace(/[A-Z][a-z]?|\d+|[₀-₉]+|[⁺⁻²³]+|\(|\)/g, '');
  if (remainder.length > 0) {
    result.error = "Invalid formula. Check element symbols and capitalization.";
    return result;
  }

  if (!hasValidElement) {
    result.error = "Invalid formula. No recognizable elements found.";
    return result;
  }

  // 2. Danger Check
  if (formula.includes('NaOH')) {
    result.isDangerous = true;
    result.dangerReason = "Contains Na + OH (Sodium Hydroxide)";
    result.dangerExplanation = "Sodium hydroxide is extremely caustic. Heating it in a Bunsen burner flame can cause dangerous splattering of concentrated lye, leading to severe chemical burns or eye damage.";
    return result;
  }

  if (formula.includes('KClO3') || formula.includes('KClO4')) {
    result.isDangerous = true;
    result.dangerReason = "Contains Potassium Chlorate/Perchlorate";
    result.dangerExplanation = "These are powerful oxidizers. When heated, they decompose rapidly, releasing large amounts of oxygen gas which can easily trigger a massive explosion if any combustible material is present.";
    return result;
  }

  if (/(Na2|K2|Li2|Ba|Ca|Sr|H2)O2/.test(formula)) {
    result.isDangerous = true;
    result.dangerReason = "Contains Peroxide (O₂²⁻)";
    result.dangerExplanation = "Peroxides are highly unstable and reactive. Applying direct high heat causes violent decomposition, leading to explosive bursts of oxygen and thermal runaway.";
    return result;
  }

  if (formula.includes('NH4NO3')) {
    result.isDangerous = true;
    result.dangerReason = "Contains Ammonium Nitrate";
    result.dangerExplanation = "Ammonium nitrate is a well-known explosive compound. Exposing it to the extreme heat of a Bunsen flame can cause it to detonate catastrophically.";
    return result;
  }

  if (/F(?![a-z])/.test(formula)) {
    result.isDangerous = true;
    result.dangerReason = "Contains Fluorine (F)";
    result.dangerExplanation = "Heating fluorine compounds can release highly toxic and corrosive hydrogen fluoride gas or fluorine fumes. This requires a specialized fume hood, not an open lab bench.";
    return result;
  }

  if (/P(?![a-z])/.test(formula)) {
    result.isDangerous = true;
    result.dangerReason = "Contains Phosphorus (P)";
    result.dangerExplanation = "Many elemental phosphorus forms and compounds are highly flammable and toxic. They can spontaneously ignite or release deadly phosphine gas when heated improperly.";
    return result;
  }

  // 3. Metal Ion Extraction
  // Look for the first element in the formula that is a known metal ion
  let foundMetal = null;
  for (const el of elementsFound) {
    if (METAL_IONS[el]) {
      foundMetal = el;
      break;
    }
  }

  if (!foundMetal) {
    result.error = "⚠️ Metal ion not in our database. Flame color unknown.";
    return result;
  }

  // Valid salt!
  const metalData = METAL_IONS[foundMetal];
  result.isValid = true;
  result.metalIon = metalData.ion;
  result.flameColor = metalData.flameColor;
  result.hexCode = metalData.hexCode;

  return result;
}

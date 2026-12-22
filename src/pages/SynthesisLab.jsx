import { useState, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Wind, Plus, Pencil, Trash2 } from 'lucide-react';
import { validateSalt } from '../utils/validation';
import { useAuth } from '../contexts/AuthContext';
import { createNotebookEntryFromLab } from '../utils/notebookStorage';
import { upsertNotebookEntry, addCustomAcid, updateCustomAcid, deleteCustomAcid, addCustomBase, updateCustomBase, deleteCustomBase, updateUserProfile } from '../services/firestoreService';
import { useToast } from '../components/common/ToastProvider';
import BunsenBurner from '../components/BunsenBurner';
import BlastEffect from '../components/BlastEffect';
import ChemicalModal from '../components/ChemicalModal';
import { playExplosionSound } from '../utils/sound';
import { salts as defaultSalts } from '../data/salts';

const SpectroscopeView = lazy(() => import('../components/SpectroscopeView'));

const ACIDS = [
  { id: 'hcl', name: 'Hydrochloric Acid', formula: 'HCl', anion: 'Cl', aCharge: 1 },
  { id: 'hno3', name: 'Nitric Acid', formula: 'HNO₃', anion: 'NO₃', aCharge: 1 },
  { id: 'h2so4', name: 'Sulfuric Acid', formula: 'H₂SO₄', anion: 'SO₄', aCharge: 2 },
  { id: 'h3po4', name: 'Phosphoric Acid', formula: 'H₃PO₄', anion: 'PO₄', aCharge: 3 },
  { id: 'hf', name: 'Hydrofluoric Acid', formula: 'HF', anion: 'F', aCharge: 1 } // Dangerous!
];

const BASES = [
  { id: 'naoh', name: 'Sodium Hydroxide', formula: 'NaOH', cation: 'Na', cCharge: 1 },
  { id: 'koh', name: 'Potassium Hydroxide', formula: 'KOH', cation: 'K', cCharge: 1 },
  { id: 'caoh2', name: 'Calcium Hydroxide', formula: 'Ca(OH)₂', cation: 'Ca', cCharge: 2 },
  { id: 'cuoh2', name: 'Copper(II) Hydroxide', formula: 'Cu(OH)₂', cation: 'Cu', cCharge: 2 },
  { id: 'nh4oh', name: 'Ammonium Hydroxide', formula: 'NH₄OH', cation: 'NH₄', cCharge: 1 },
  { id: 'lioh', name: 'Lithium Hydroxide', formula: 'LiOH', cation: 'Li', cCharge: 1 },
  { id: 'baoh2', name: 'Barium Hydroxide', formula: 'Ba(OH)₂', cation: 'Ba', cCharge: 2 },
  { id: 'h2o2', name: 'Hydrogen Peroxide (Base substitute)', formula: 'H₂O₂', cation: 'H₂O₂', cCharge: 0 } // Fake for peroxide explosion
];

const unicodeSubscripts = { 1: '', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆' };
function getSubscript(num) { return num <= 1 ? '' : (unicodeSubscripts[num] || String(num)); }
function needsParens(ionStr) { return (ionStr.match(/[A-Z]/g) || []).length > 1 || ionStr.includes('₄') || ionStr.includes('₃'); }

function synthesizeFormula(acid, base) {
  if (base.id === 'h2o2') return `Na₂O₂`; // Just return a peroxide to trigger explosion
  
  let cMult = Math.abs(acid.aCharge);
  let aMult = Math.abs(base.cCharge);
  if (cMult === aMult) { cMult = 1; aMult = 1; }
  
  let cStr = base.cation;
  if (cMult > 1) {
    cStr = needsParens(base.cation) ? `(${base.cation})${getSubscript(cMult)}` : `${base.cation}${getSubscript(cMult)}`;
  }
  let aStr = acid.anion;
  if (aMult > 1) {
    aStr = needsParens(acid.anion) ? `(${acid.anion})${getSubscript(aMult)}` : `${acid.anion}${getSubscript(aMult)}`;
  }
  return `${cStr}${aStr}`;
}

function getAnionName(acidName) {
  const name = acidName.toLowerCase().replace(' acid', '').trim();
  if (name === 'hydrochloric') return 'Chloride';
  if (name === 'sulfuric') return 'Sulfate';
  if (name === 'nitric') return 'Nitrate';
  if (name === 'phosphoric') return 'Phosphate';
  if (name === 'hydrofluoric') return 'Fluoride';
  if (name === 'acetic') return 'Acetate';
  if (name === 'carbonic') return 'Carbonate';
  
  if (name.startsWith('hydro') && name.endsWith('ic')) return name.replace('hydro', '').replace('ic', 'ide').replace(/^./, c => c.toUpperCase());
  if (name.endsWith('ic')) return name.replace('ic', 'ate').replace(/^./, c => c.toUpperCase());
  if (name.endsWith('ous')) return name.replace('ous', 'ite').replace(/^./, c => c.toUpperCase());
  return acidName; 
}

function getCationName(baseName) {
  return baseName.replace(' Hydroxide', '').trim();
}

function generateSaltName(acid, base) {
  if (base.id === 'h2o2') return 'Sodium Peroxide';
  const cat = getCationName(base.name);
  const an = getAnionName(acid.name);
  return `${cat} ${an}`;
}

export default function SynthesisLab() {
  const { user, profile, setProfile, setNotebookEntries, customAcids, setCustomAcids, customBases, setCustomBases } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [selectedAcid, setSelectedAcid] = useState(null);
  const [selectedBase, setSelectedBase] = useState(null);
  
  const [synthesizedSalt, setSynthesizedSalt] = useState(null);
  const [blastData, setBlastData] = useState(null);
  
  const [gasFlow, setGasFlow] = useState(50);
  const [airFlow, setAirFlow] = useState(50);
  const [isIgnited, setIsIgnited] = useState(false);
  const [isSavingNotebook, setIsSavingNotebook] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState('acid'); // 'acid' or 'base'
  const [editingItem, setEditingItem] = useState(null);

  const [isSpectroscopeView, setIsSpectroscopeView] = useState(false);
  const [compareSalt, setCompareSalt] = useState(null);

  const hiddenAcidIds = profile?.hiddenAcidIds || [];
  const hiddenBaseIds = profile?.hiddenBaseIds || [];

  const customAcidIds = new Set(customAcids.map(a => a.id));
  const visibleDefaultAcids = ACIDS.filter(a => !customAcidIds.has(a.id) && !hiddenAcidIds.includes(a.id));
  const combinedAcids = [...visibleDefaultAcids, ...customAcids];

  const customBaseIds = new Set(customBases.map(b => b.id));
  const visibleDefaultBases = BASES.filter(b => !customBaseIds.has(b.id) && !hiddenBaseIds.includes(b.id));
  const combinedBases = [...visibleDefaultBases, ...customBases];

  const handleSynthesize = () => {
    if (!selectedAcid || !selectedBase) return;
    
    setIsIgnited(false);
    setIsSpectroscopeView(false);
    setCompareSalt(null);

    const formula = synthesizeFormula(selectedAcid, selectedBase);
    const saltName = generateSaltName(selectedAcid, selectedBase);
    const reactionString = `${selectedBase.formula} + ${selectedAcid.formula} → ${formula} + H₂O`;
    
    const validation = validateSalt(saltName, formula);
    
    if (validation.isDangerous) {
      playExplosionSound();
      setBlastData({
        reason: validation.dangerReason,
        explanation: validation.dangerExplanation
      });
      setSynthesizedSalt(null);
    } else if (!validation.isValid) {
      playExplosionSound();
      setBlastData({
        reason: "Invalid Chemical Synthesis",
        explanation: validation.error || "The combination resulted in an unstable or unknown compound that violently decomposed."
      });
      setSynthesizedSalt(null);
    } else {
      setSynthesizedSalt({
        id: 'synth_salt',
        name: saltName,
        formula: formula,
        reaction: reactionString,
        byproduct: 'H₂O (Water)',
        metalIon: validation.metalIon,
        flameColor: validation.flameColor,
        hexCode: validation.hexCode
      });
      setBlastData(null);
    }
  };

  const handleDismissBlast = () => {
    setBlastData(null);
    setSelectedAcid(null);
    setSelectedBase(null);
  };

  const canRecordNotebook = Boolean(synthesizedSalt && isIgnited);
  const canUseSpectroscope = Boolean(synthesizedSalt && isIgnited && !blastData);
  const showSpectroscope = isSpectroscopeView && canUseSpectroscope;

  const handleRecordNotebook = () => {
    if (!canRecordNotebook || isSavingNotebook) return;
    if (!user) {
      pushToast('❌ Please log in to record experiments', 'error');
      return;
    }

    setIsSavingNotebook(true);

    const flameSize = gasFlow <= 33 ? 'Small' : gasFlow <= 66 ? 'Medium' : 'Large';
    const flameType = airFlow <= 30 ? 'Dirty' : airFlow <= 70 ? 'Mixed' : 'Clean';

    const entry = createNotebookEntryFromLab({
      saltName: synthesizedSalt.name,
      formula: synthesizedSalt.formula,
      metalIon: synthesizedSalt.metalIon,
      flameColorName: synthesizedSalt.flameColor,
      flameHex: synthesizedSalt.hexCode,
      gasFlow,
      airFlow,
      flameSize,
      flameType,
    });

    // Optimistic UI update
    upsertNotebookEntry(user.uid, entry).catch((error) => {
      console.error('Failed to sync entry to cloud:', error);
    });

    setNotebookEntries((prev) => [entry, ...prev]);
    pushToast('✅ Synthesis experiment saved to notebook');
    navigate('/notebook', { state: { focusEntryId: entry.id, createdFromLab: true } });
    setIsSavingNotebook(false);
  };

  const handleOpenModal = (type, item = null) => {
    if (!user) {
      pushToast('❌ Please log in to add custom chemicals', 'error');
      return;
    }
    setModalType(type);
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleSaveChemical = (payload) => {
    if (!user) return;
    try {
      if (modalType === 'acid') {
        if (editingItem) {
          if (editingItem.isCustom) {
            setCustomAcids(prev => prev.map(a => a.id === editingItem.id ? { ...a, ...payload } : a));
            updateCustomAcid(user.uid, editingItem.id, payload).catch(err => console.error(err));
            pushToast('✅ Acid updated');
          } else {
            payload.id = `acid_${Date.now()}`;
            payload.isCustom = true;
            setCustomAcids(prev => [...prev, payload]);
            addCustomAcid(user.uid, payload).catch(err => console.error(err));
            const newHidden = [...hiddenAcidIds, editingItem.id];
            setProfile(p => ({ ...p, hiddenAcidIds: newHidden }));
            updateUserProfile(user.uid, { hiddenAcidIds: newHidden }).catch(console.warn);
            pushToast('✅ Custom acid created from built-in');
          }
        } else {
          payload.id = `acid_${Date.now()}`;
          payload.isCustom = true;
          setCustomAcids(prev => [...prev, payload]);
          addCustomAcid(user.uid, payload).catch(err => console.error(err));
          pushToast('✅ Custom acid added');
        }
      } else {
        if (editingItem) {
          if (editingItem.isCustom) {
            setCustomBases(prev => prev.map(b => b.id === editingItem.id ? { ...b, ...payload } : b));
            updateCustomBase(user.uid, editingItem.id, payload).catch(err => console.error(err));
            pushToast('✅ Base updated');
          } else {
            payload.id = `base_${Date.now()}`;
            payload.isCustom = true;
            setCustomBases(prev => [...prev, payload]);
            addCustomBase(user.uid, payload).catch(err => console.error(err));
            const newHidden = [...hiddenBaseIds, editingItem.id];
            setProfile(p => ({ ...p, hiddenBaseIds: newHidden }));
            updateUserProfile(user.uid, { hiddenBaseIds: newHidden }).catch(console.warn);
            pushToast('✅ Custom base created from built-in');
          }
        } else {
          payload.id = `base_${Date.now()}`;
          payload.isCustom = true;
          setCustomBases(prev => [...prev, payload]);
          addCustomBase(user.uid, payload).catch(err => console.error(err));
          pushToast('✅ Custom base added');
        }
      }
      setModalOpen(false);
    } catch (err) {
      console.error('Failed to save chemical error:', err);
      pushToast(`❌ Failed to save chemical: ${err.message}`, 'error');
    }
  };

  const handleDeleteChemical = (type, item, e) => {
    e.stopPropagation();

    if (!user) {
      pushToast(`❌ Please log in to remove ${type === 'acid' ? 'acids' : 'bases'}`, 'error');
      return;
    }

    const isCustom = Boolean(item.isCustom);
    const msg = isCustom ? `Delete this custom ${type}?` : `Remove this built-in ${type} from the list?`;
    if (!window.confirm(msg)) return;
    
    try {
      if (type === 'acid') {
        if (isCustom) {
          setCustomAcids(prev => prev.filter(a => a.id !== item.id));
          deleteCustomAcid(user.uid, item.id).catch(err => console.error(err));
        } else {
          const newHidden = [...hiddenAcidIds, item.id];
          setProfile(p => ({ ...p, hiddenAcidIds: newHidden }));
          updateUserProfile(user.uid, { hiddenAcidIds: newHidden }).catch(console.warn);
        }
        if (selectedAcid?.id === item.id) setSelectedAcid(null);
      } else {
        if (isCustom) {
          setCustomBases(prev => prev.filter(b => b.id !== item.id));
          deleteCustomBase(user.uid, item.id).catch(err => console.error(err));
        } else {
          const newHidden = [...hiddenBaseIds, item.id];
          setProfile(p => ({ ...p, hiddenBaseIds: newHidden }));
          updateUserProfile(user.uid, { hiddenBaseIds: newHidden }).catch(console.warn);
        }
        if (selectedBase?.id === item.id) setSelectedBase(null);
      }
      pushToast(`${type === 'acid' ? 'Acid' : 'Base'} removed`);
    } catch (err) {
      console.error('Delete error:', err);
      pushToast(`❌ Error removing item: ${err.message}`, 'error');
    }
  };

  const renderBasesSidebar = (isMobile) => (
      <div className={`w-full md:w-64 lg:w-80 border-t md:border-t-0 md:border-l border-brand-border bg-brand-panel flex-col shrink-0 z-20 ${isMobile ? 'flex md:hidden' : 'hidden md:flex'}`}>
        <div className="px-3 py-2 md:p-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 md:gap-3">
            <h2 className="text-base md:text-xl font-bold text-slate-100 tracking-wide">Bases</h2>
            <button onClick={() => handleOpenModal('base')} title="Add Custom Base" className="w-5 h-5 md:w-6 md:h-6 rounded-md bg-slate-900/5 hover:bg-slate-900/10 flex items-center justify-center border border-white/10 transition-colors">
              <Plus className="w-3 h-3 md:w-4 md:h-4 text-slate-300" />
            </button>
          </div>
          <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 font-bold text-xs md:text-base">OH⁻</div>
        </div>
        {/* MOBILE: 2-column grid — no overflow-x to avoid WebGL compositing glitch */}
        <div className="grid grid-cols-2 gap-2 px-3 pb-3 md:hidden">
          {combinedBases.map(base => (
            <div key={base.id} className="relative group">
              <div
                onClick={() => setSelectedBase(base)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                  selectedBase?.id === base.id
                    ? 'bg-blue-950 border-blue-500/50 text-blue-400'
                    : 'bg-[#0d1322] border-white/10 hover:border-white/20 text-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-1 mb-0.5">
                  <span className="font-semibold text-xs leading-tight line-clamp-2">{base.name}</span>
                  <span className="flex items-center gap-0.5 shrink-0">
                    <div onClick={(e) => { e.stopPropagation(); handleOpenModal('base', base); }} className="p-0.5 hover:text-brand-accent text-slate-400 transition-colors"><Pencil className="w-2.5 h-2.5" /></div>
                    <div onClick={(e) => handleDeleteChemical('base', base, e)} className="p-0.5 hover:text-red-400 text-slate-400 transition-colors"><Trash2 className="w-2.5 h-2.5" /></div>
                  </span>
                </div>
                <div className="text-[10px] opacity-60 font-mono">{base.formula}</div>
              </div>
            </div>
          ))}
        </div>
        {/* DESKTOP: vertical scroll list */}
        <div className="hidden md:flex flex-1 min-h-0 flex-col gap-2 p-6 pt-0 overflow-y-auto custom-scrollbar">
          {combinedBases.map(base => (
            <div key={base.id} className="relative group flex">
              <div
                onClick={() => setSelectedBase(base)}
                className={`flex-1 text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                  selectedBase?.id === base.id
                    ? 'bg-blue-950 border-blue-500/50 text-blue-400'
                    : 'bg-[#0d1322] border-white/10 hover:border-white/20 hover:bg-[#111a2e] text-slate-300'
                }`}
              >
                <div className="font-semibold flex items-center gap-2 flex-wrap text-base">
                  <span className="truncate">{base.name}</span>
                  {base.isCustom && <span className="text-[9px] bg-brand-accent/20 text-brand-accent px-1 py-0.5 rounded uppercase tracking-wider border border-brand-accent/30">CUSTOM</span>}
                  <span className="flex items-center gap-1 ml-auto">
                    <div onClick={(e) => { e.stopPropagation(); handleOpenModal('base', base); }} className="p-1 hover:text-brand-accent text-slate-400 transition-colors rounded hover:bg-brand-accent/10"><Pencil className="w-3.5 h-3.5" /></div>
                    <div onClick={(e) => handleDeleteChemical('base', base, e)} className="p-1 hover:text-red-400 text-slate-400 transition-colors rounded hover:bg-red-500/10"><Trash2 className="w-3.5 h-3.5" /></div>
                  </span>
                </div>
                <div className="text-xs opacity-70 font-mono mt-0.5">{base.formula}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
  );

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden bg-brand-bg relative">
      <ChemicalModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveChemical}
        type={modalType}
        initialData={editingItem}
      />
      {blastData && (
        <BlastEffect 
          reason={blastData.reason} 
          explanation={blastData.explanation} 
          onDismiss={handleDismissBlast} 
        />
      )}

      {/* LEFT SIDEBAR: Acid Selection */}
      <div className="w-full md:w-64 lg:w-80 border-b md:border-b-0 md:border-r border-brand-border bg-brand-panel flex flex-col shrink-0 z-20">
        <div className="px-3 py-2 md:p-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 md:gap-3">
            <h2 className="text-base md:text-xl font-bold text-slate-100 tracking-wide">Acids</h2>
            <button onClick={() => handleOpenModal('acid')} title="Add Custom Acid" className="w-5 h-5 md:w-6 md:h-6 rounded-md bg-slate-900/5 hover:bg-slate-900/10 flex items-center justify-center border border-white/10 transition-colors">
              <Plus className="w-3 h-3 md:w-4 md:h-4 text-slate-300" />
            </button>
          </div>
          <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 font-bold text-xs md:text-base">H⁺</div>
        </div>
        {/* MOBILE: 2-column grid — no overflow-x to avoid WebGL compositing glitch */}
        <div className="grid grid-cols-2 gap-2 px-3 pb-3 md:hidden">
          {combinedAcids.map(acid => (
            <div key={acid.id} className="relative group">
              <div
                onClick={() => setSelectedAcid(acid)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                  selectedAcid?.id === acid.id
                    ? 'bg-red-950 border-red-500/50 text-red-400'
                    : 'bg-[#0d1322] border-white/10 hover:border-white/20 text-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-1 mb-0.5">
                  <span className="font-semibold text-xs leading-tight line-clamp-2">{acid.name}</span>
                  <span className="flex items-center gap-0.5 shrink-0">
                    <div onClick={(e) => { e.stopPropagation(); handleOpenModal('acid', acid); }} className="p-0.5 hover:text-brand-accent text-slate-400 transition-colors"><Pencil className="w-2.5 h-2.5" /></div>
                    <div onClick={(e) => handleDeleteChemical('acid', acid, e)} className="p-0.5 hover:text-red-400 text-slate-400 transition-colors"><Trash2 className="w-2.5 h-2.5" /></div>
                  </span>
                </div>
                <div className="text-[10px] opacity-60 font-mono">{acid.formula}</div>
              </div>
            </div>
          ))}
        </div>
        {/* DESKTOP: vertical scroll list */}
        <div className="hidden md:flex flex-1 min-h-0 flex-col gap-2 p-6 pt-0 overflow-y-auto custom-scrollbar">
          {combinedAcids.map(acid => (
            <div key={acid.id} className="relative group flex">
              <div
                onClick={() => setSelectedAcid(acid)}
                className={`flex-1 text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                  selectedAcid?.id === acid.id
                    ? 'bg-red-950 border-red-500/50 text-red-400'
                    : 'bg-[#0d1322] border-white/10 hover:border-white/20 hover:bg-[#111a2e] text-slate-300'
                }`}
              >
                <div className="font-semibold flex items-center gap-2 flex-wrap text-base">
                  <span className="truncate">{acid.name}</span>
                  {acid.isCustom && <span className="text-[9px] bg-brand-accent/20 text-brand-accent px-1 py-0.5 rounded uppercase tracking-wider border border-brand-accent/30">CUSTOM</span>}
                  <span className="flex items-center gap-1 ml-auto">
                    <div onClick={(e) => { e.stopPropagation(); handleOpenModal('acid', acid); }} className="p-1 hover:text-brand-accent text-slate-400 transition-colors rounded hover:bg-brand-accent/10"><Pencil className="w-3.5 h-3.5" /></div>
                    <div onClick={(e) => handleDeleteChemical('acid', acid, e)} className="p-1 hover:text-red-400 text-slate-400 transition-colors rounded hover:bg-red-500/10"><Trash2 className="w-3.5 h-3.5" /></div>
                  </span>
                </div>
                <div className="text-xs opacity-70 font-mono mt-0.5">{acid.formula}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MOBILE BASES (Shown below Acids on mobile) */}
      {renderBasesSidebar(true)}

      {/* CENTER: Main Burner Area */}
      <div className="flex-1 relative flex flex-col min-w-[300px] min-h-[400px] md:min-h-0 bg-gradient-to-br from-brand-bg to-brand-panel shrink-0 md:shrink">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.02] pointer-events-none" />
        
        {/* Synthesis Status / Top Bar */}
        <div className="p-3 md:p-4 border-b border-brand-border bg-brand-panel/50 backdrop-blur-md flex flex-wrap items-center justify-between z-10 gap-3 shadow-sm">
          <div className="flex items-center gap-2 md:gap-4 flex-1">
             <div className={`px-2 md:px-4 py-1.5 md:py-2 flex-1 text-center rounded-lg font-mono text-xs md:text-sm border truncate ${selectedAcid ? 'bg-red-500/20 border-red-500/40 text-red-200' : 'bg-brand-panel border-white/10 text-slate-500'}`}>
                {selectedAcid ? selectedAcid.formula : 'Select Acid'}
             </div>
             <div className="text-slate-400 font-bold text-sm">+</div>
             <div className={`px-2 md:px-4 py-1.5 md:py-2 flex-1 text-center rounded-lg font-mono text-xs md:text-sm border truncate ${selectedBase ? 'bg-blue-500/20 border-blue-500/40 text-blue-200' : 'bg-brand-panel border-white/10 text-slate-500'}`}>
                {selectedBase ? selectedBase.formula : 'Select Base'}
             </div>
          </div>
          
          <button
            onClick={handleSynthesize}
            disabled={!selectedAcid || !selectedBase}
            className="w-full md:w-auto px-6 py-2.5 bg-brand-accent hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-100 font-bold rounded-xl transition-all duration-300 shadow-lg shadow-brand-accent/20"
          >
            Synthesize
          </button>
        </div>


        {/* Spectroscope toggle */}
        <div className="shrink-0 px-4 pt-4 pb-0 flex justify-center z-30 relative">
          <button
            type="button"
            disabled={!canUseSpectroscope}
            title={canUseSpectroscope ? undefined : 'Ignite the burner first'}
            onClick={() => canUseSpectroscope && setIsSpectroscopeView((v) => !v)}
            className={`px-5 py-2 rounded-xl text-sm font-semibold border transition-all duration-300 ${
              canUseSpectroscope
                ? isSpectroscopeView
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-brand-panel-light/40 border-brand-border text-slate-200 hover:border-brand-accent/40 hover:text-slate-100'
                : 'bg-brand-panel-light/20 border-brand-border/60 text-slate-400 cursor-not-allowed opacity-50'
            }`}
          >
            {isSpectroscopeView ? '🔥 Back to Burner' : '🔬 Spectroscope View'}
          </button>
        </div>
        
        {/* Burner Rendering */}
        <div className="flex-1 relative flex flex-col md:block p-4 md:p-8">
          {synthesizedSalt ? (
             <div className={`relative md:absolute md:top-4 md:right-4 text-center md:text-right bg-brand-panel/80 backdrop-blur-md p-3 md:p-4 rounded-xl border border-white/10 shadow-xl z-20 transition-opacity duration-300 w-full md:w-auto mb-4 md:mb-0 shrink-0 ${showSpectroscope ? 'opacity-0 pointer-events-none hidden md:block' : 'opacity-100 block'}`}>
                <div className="text-[10px] md:text-xs text-slate-400 uppercase tracking-widest font-bold mb-1">Synthesized Salt</div>
                <div className="text-xs md:text-sm font-bold text-slate-200 mb-1">{synthesizedSalt.name}</div>
                <div className="text-xl md:text-2xl font-mono font-bold text-slate-100 mb-2 bg-slate-900/50 inline-block px-3 py-1 rounded-lg border border-white/5">
                  {synthesizedSalt.formula}
                </div>
                
                <div className="text-[9px] md:text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-1 mt-2">Chemical Reaction</div>
                <div className="text-[10px] md:text-xs font-mono text-emerald-400 bg-emerald-400/10 inline-block px-2 py-1 rounded border border-emerald-400/20 mb-1">
                  {synthesizedSalt.reaction}
                </div>
                <div className="text-[9px] md:text-[10px] text-slate-400 mb-2">Byproduct: {synthesizedSalt.byproduct}</div>

                <div className="text-[10px] md:text-xs text-slate-400 uppercase tracking-widest font-bold mb-1 mt-2">Solution Color</div>
                <div className="text-base md:text-lg font-bold" style={{ color: synthesizedSalt.hexCode || '#fff', textShadow: `0 0 10px ${synthesizedSalt.hexCode || '#fff'}40` }}>
                  {synthesizedSalt.flameColor || 'Unknown'}
                </div>
             </div>
          ) : null}

          <div className={`relative min-h-[350px] md:min-h-0 flex-1 md:absolute md:inset-0 w-full transition-opacity duration-300 ${showSpectroscope ? 'opacity-0 pointer-events-none hidden md:block' : 'opacity-100 block'}`}>
            <BunsenBurner
              gasFlow={gasFlow}
              airFlow={airFlow}
              isIgnited={isIgnited}
              vesselType="flask"
              liquidColor={synthesizedSalt?.hexCode || null}
            />
          </div>

          <div className={`absolute inset-2 md:inset-4 flex flex-col rounded-2xl overflow-hidden border border-brand-border transition-opacity duration-300 bg-brand-bg ${showSpectroscope ? 'opacity-100 z-30' : 'opacity-0 pointer-events-none'}`}>
            {synthesizedSalt && showSpectroscope && (
              <Suspense fallback={<div className="flex items-center justify-center h-full text-slate-400">Loading Spectroscope...</div>}>
                <SpectroscopeView
                  salt={synthesizedSalt}
                  allSalts={defaultSalts}
                  compareSalt={compareSalt}
                  onCompareSaltChange={setCompareSalt}
                />
              </Suspense>
            )}
          </div>
        </div>

        {/* Bottom Controls Panel */}
        <div className="shrink-0 border-t border-brand-border bg-brand-panel/80 backdrop-blur-md px-4 md:px-6 py-4 md:pb-3 flex flex-col gap-3 relative md:sticky md:bottom-0 z-10 mt-auto">
          {/* Top Row: Ignite + Notebook + Status */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-0">
            <button
              onClick={() => {
                setIsIgnited((prev) => {
                  if (prev) {
                    setIsSpectroscopeView(false);
                    setCompareSalt(null);
                  }
                  return !prev;
                });
              }}
              className={`group flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl font-semibold text-sm border transition-all duration-300 ${
                isIgnited
                  ? 'bg-red-500/15 border-red-500/50 text-red-400 hover:bg-red-500/25 shadow-[0_0_15px_rgba(239,68,68,0.15)]'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]'
              }`}
            >
              <Flame className={`w-4 h-4 transition-transform duration-300 ${isIgnited ? 'animate-pulse' : 'group-hover:scale-110'}`} />
              {isIgnited ? 'Extinguish' : '🔥 Ignite'}
            </button>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={!canRecordNotebook || isSavingNotebook}
                title={canRecordNotebook ? undefined : 'Synthesize a salt and ignite the burner first'}
                onClick={handleRecordNotebook}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                  canRecordNotebook && !isSavingNotebook
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-brand-panel-light/20 border-brand-border/60 text-slate-400 cursor-not-allowed opacity-50'
                }`}
              >
                {isSavingNotebook ? '⏳ Saving...' : '📓 Record in Notebook'}
              </button>
              <div className={`w-2.5 h-2.5 rounded-full transition-colors duration-300 ${
                isIgnited ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]' : 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.4)]'
              }`} />
              <span className="text-xs font-medium text-slate-400 tracking-wide">
                Burner {isIgnited ? 'ON' : 'OFF'} {isIgnited ? '🟢' : '🔴'}
              </span>
            </div>
          </div>

          {/* Sliders Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
            {/* Gas Flow Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Gas Flow
                </label>
                <span className="text-xs font-mono font-bold text-slate-200 bg-brand-bg px-2 py-0.5 rounded border border-brand-border min-w-[42px] text-center">
                  {gasFlow}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={gasFlow}
                onChange={(e) => setGasFlow(Number(e.target.value))}
                className="lab-slider lab-slider--gas w-full"
              />
              <div className="flex justify-between px-1">
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Off</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Low</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Medium</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">High</span>
              </div>
            </div>

            {/* Air Flow Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-cyan-400" />
                  Air Flow
                </label>
                <span className="text-xs font-mono font-bold text-slate-200 bg-brand-bg px-2 py-0.5 rounded border border-brand-border min-w-[42px] text-center">
                  {airFlow}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={airFlow}
                onChange={(e) => setAirFlow(Number(e.target.value))}
                className="lab-slider lab-slider--air w-full"
              />
              <div className="flex justify-between px-1">
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Closed</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Partial</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase tracking-widest">Open</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP BASES (Shown on right on desktop) */}
      {renderBasesSidebar(false)}

    </div>
  );
}

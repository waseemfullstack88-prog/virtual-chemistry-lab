import { useState, useMemo, useEffect, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, FlaskConical, HelpCircle, Search, X, PlusCircle, BookOpen, Flame, Wind, Trash2, Pencil } from 'lucide-react';
import { salts as defaultSalts } from '../data/salts';
const BunsenBurner = lazy(() => import('../components/BunsenBurner'));
const SpectroscopeView = lazy(() => import('../components/SpectroscopeView'));
import ErrorBoundary, { CanvasErrorFallback } from '../components/common/ErrorBoundary';
import CustomSaltModal from '../components/CustomSaltModal';
import SafetyWarningModal from '../components/SafetyWarningModal';
import { createNotebookEntryFromLab } from '../utils/notebookStorage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/common/ToastProvider';
import { addCustomSalt, removeCustomSalt, upsertNotebookEntry, updateUserProfile } from '../services/firestoreService';

/** Blends one or more #rrggbb hex colours by averaging their RGB channels. */
function blendHexColors(hexColors) {
  if (!hexColors || hexColors.length === 0) return null;
  if (hexColors.length === 1) return hexColors[0];

  let r = 0, g = 0, b = 0;
  for (const hex of hexColors) {
    const clean = hex.replace('#', '');
    r += parseInt(clean.slice(0, 2), 16);
    g += parseInt(clean.slice(2, 4), 16);
    b += parseInt(clean.slice(4, 6), 16);
  }
  const n = hexColors.length;
  const toHex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function CanvasSkeleton() {
  return (
    <div className="w-full h-full min-h-[200px] md:min-h-[220px] rounded-2xl bg-brand-panel border border-brand-border flex items-center justify-center animate-pulse shadow-inner relative overflow-hidden">
      <div className="flex flex-col items-center gap-4 z-10">
        <Flame className="w-8 h-8 text-brand-accent/40 animate-bounce" />
        <span className="text-sm font-semibold tracking-widest text-slate-400 uppercase">Loading Lab...</span>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-brand-accent/5 to-transparent opacity-50" />
    </div>
  );
}

export default function Lab() {
  const navigate = useNavigate();
  const { user, profile, setProfile, customSalts, setCustomSalts, setNotebookEntries } = useAuth();
  const { pushToast } = useToast();

  // Salts currently mixed into the vessel's solution (order = insertion order).
  // The "primary" salt (most recently added) drives the spectroscope and the
  // single-salt detail view; the blended colour of ALL of them drives the
  // solution colour shown in the 3D scene.
  const [beakerSalts, setBeakerSalts] = useState([]);
  const [vesselType, setVesselType] = useState('beaker'); // 'beaker' | 'flask'
  const selectedSalt = beakerSalts.length > 0 ? beakerSalts[beakerSalts.length - 1] : null;
  const liquidColor = useMemo(
    () => blendHexColors(beakerSalts.map((s) => s.hexCode)),
    [beakerSalts]
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [gasFlow, setGasFlow] = useState(50);
  const [airFlow, setAirFlow] = useState(50);
  const [isIgnited, setIsIgnited] = useState(false);
  const [isSpectroscopeView, setIsSpectroscopeView] = useState(false);
  const [compareSalt, setCompareSalt] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSalt, setEditingSalt] = useState(null);
  const [dangerInfo, setDangerInfo] = useState(null);
  const [explosionTrigger, setExplosionTrigger] = useState(0);
  const [isExploding, setIsExploding] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [infoSidebarOpen, setInfoSidebarOpen] = useState(false);
  const hiddenSaltIds = profile?.hiddenSaltIds || [];
  const [isSavingNotebook, setIsSavingNotebook] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (typeof window === 'undefined') return;
      if (window.innerWidth > 768) {
        setSidebarOpen(false);
        setInfoSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleAddCustomSalt = async (newSalt) => {
    if (!user) {
      pushToast('❌ Please log in to add custom salts', 'error');
      return;
    }
    try {
      await addCustomSalt(user.uid, newSalt);
      setCustomSalts((prev) => [newSalt, ...prev]);
      toggleBeakerSalt(newSalt);
      pushToast('✅ Custom salt added to your library');
    } catch (error) {
      console.error(error);
      pushToast('❌ Failed to save — please check your connection', 'error');
    }
  };

  const handleEditClick = (e, salt) => {
    e.stopPropagation();
    if (!user) {
      pushToast('❌ Please log in to update salts', 'error');
      return;
    }
    setEditingSalt(salt);
    setIsModalOpen(true);
  };

  const handleEditCustomSalt = async (updatedSalt) => {
    if (!user) {
      pushToast('❌ Please log in to update salts', 'error');
      return;
    }
    try {
      const saltToSave = { ...updatedSalt, isCustom: true };
      await addCustomSalt(user.uid, saltToSave);
      setCustomSalts((prev) => {
        const exists = prev.some((s) => s.id === saltToSave.id);
        if (exists) {
          return prev.map((s) => s.id === saltToSave.id ? saltToSave : s);
        }
        return [saltToSave, ...prev];
      });
      setBeakerSalts((prev) => prev.map((s) => (s.id === saltToSave.id ? saltToSave : s)));
      setHiddenSaltIds((prev) => prev.filter((id) => id !== saltToSave.id));
      pushToast('✅ Custom salt updated successfully');
    } catch (error) {
      console.error(error);
      pushToast('❌ Failed to update salt — please check your connection', 'error');
    }
  };

  const handleDeleteCustomSalt = (e, id) => {
    e.stopPropagation();
    if (!user) {
      pushToast('❌ Please log in to delete custom salts', 'error');
      return;
    }
    if (!window.confirm('Delete this custom salt? This cannot be undone.')) return;

    setCustomSalts((prev) => prev.filter((s) => s.id !== id));
    setBeakerSalts((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        setIsSpectroscopeView(false);
        setCompareSalt(null);
      }
      return next;
    });

    removeCustomSalt(user.uid, id).catch((error) => {
      console.error(error);
      pushToast('❌ Failed to save — please check your connection', 'error');
    });
  };

  const handleDeleteSalt = (e, salt) => {
    e.stopPropagation();

    if (Boolean(salt.isCustom)) {
      handleDeleteCustomSalt(e, salt.id);
      return;
    }

    if (!user) {
      pushToast('❌ Please log in to remove built-in salts', 'error');
      return;
    }

    if (!window.confirm('Remove this built-in salt from the lab list?')) return;

    const newHidden = hiddenSaltIds.includes(salt.id) ? hiddenSaltIds : [...hiddenSaltIds, salt.id];
    setProfile((prev) => prev ? { ...prev, hiddenSaltIds: newHidden } : null);
    updateUserProfile(user.uid, { hiddenSaltIds: newHidden }).catch((error) => {
      console.error('Failed to sync hidden salts', error);
      pushToast('Failed to save to database', 'error');
    });

    setBeakerSalts((prev) => {
      const next = prev.filter((s) => s.id !== salt.id);
      if (next.length === 0) {
        setIsSpectroscopeView(false);
        setCompareSalt(null);
      }
      return next;
    });
  };

  const handleTriggerExplosion = (info) => {
    setIsIgnited(false);
    setIsSpectroscopeView(false);
    setCompareSalt(null);
    setIsExploding(true);
    setExplosionTrigger(Date.now()); // Send trigger to Three.js
    
    // Show safety warning after explosion finishes
    setTimeout(() => {
      setIsExploding(false);
      setDangerInfo(info);
    }, 1500);
  };

  // Normalize helper to perform case-insensitive and subscript-insensitive search
  const normalizeText = (str) => {
    return str
      .toLowerCase()
      .replace(/₂/g, '2')
      .replace(/₃/g, '3');
  };

  const allSalts = useMemo(
    () => {
      const customIds = new Set(customSalts.map((salt) => salt.id));
      const visibleDefaultSalts = defaultSalts.filter(
        (salt) => !customIds.has(salt.id) && !hiddenSaltIds.includes(salt.id)
      );
      return [...customSalts, ...visibleDefaultSalts];
    },
    [customSalts, hiddenSaltIds]
  );

  const filteredSalts = useMemo(() => {
    const query = normalizeText(searchQuery.trim());
    if (!query) return allSalts;
    return allSalts.filter(
      (salt) =>
        normalizeText(salt.name).includes(query) ||
        normalizeText(salt.formula).includes(query)
    );
  }, [searchQuery, allSalts]);

  const canUseSpectroscope = Boolean(selectedSalt && isIgnited);
  const showSpectroscope = isSpectroscopeView && canUseSpectroscope;

  // Adds/removes a salt from the vessel's solution (multi-salt mixing).
  const toggleBeakerSalt = (salt) => {
    setBeakerSalts((prev) => {
      const exists = prev.some((s) => s.id === salt.id);
      return exists ? prev.filter((s) => s.id !== salt.id) : [...prev, salt];
    });
    setCompareSalt(null);
    setSidebarOpen(false);
    setInfoSidebarOpen(false);
  };

  const clearBeaker = () => {
    setBeakerSalts([]);
    setCompareSalt(null);
    setIsSpectroscopeView(false);
  };

  const canRecordNotebook = Boolean(selectedSalt && isIgnited);

  const handleRecordNotebook = async () => {
    if (!selectedSalt || !isIgnited || isSavingNotebook) return;

    if (!user) {
      pushToast('❌ Please log in to record experiments', 'error');
      return;
    }

    setIsSavingNotebook(true);

    const flameSize = gasFlow <= 33 ? 'Small' : gasFlow <= 66 ? 'Medium' : 'Large';
    const flameType = airFlow <= 30 ? 'Dirty' : airFlow <= 70 ? 'Mixed' : 'Clean';
    const isMixed = beakerSalts.length > 1;

    const entry = createNotebookEntryFromLab({
      saltName: beakerSalts.map((s) => s.name).join(' + '),
      formula: beakerSalts.map((s) => s.formula).join(' + '),
      metalIon: beakerSalts.map((s) => s.metalIon).join(', '),
      flameColorName: isMixed ? 'Mixed Solution' : beakerSalts[0].flameColor,
      flameHex: liquidColor,
      gasFlow,
      airFlow,
      flameSize,
      flameType,
    });

    // Optimistic UI update - save to Firestore in the background
    upsertNotebookEntry(user.uid, entry).catch((error) => {
      console.error('Failed to sync entry to cloud:', error);
    });

    setNotebookEntries((prev) => [entry, ...prev]);
    pushToast('✅ Experiment saved to notebook');
    navigate('/notebook', { state: { focusEntryId: entry.id, createdFromLab: true } });
    setIsSavingNotebook(false);
  };

  // Subscript formatter for chemical formulas and metal ions
  const formatFormula = (str) => {
    return str.split('').map((char, index) => {
      if (char === '₂') return <sub key={index} className="text-[10px] select-none font-sans">2</sub>;
      if (char === '₃') return <sub key={index} className="text-[10px] select-none font-sans">3</sub>;
      if (char === '⁺') return <sup key={index} className="text-[10px] select-none font-sans">+</sup>;
      if (char === '²') return <sup key={index} className="text-[10px] select-none font-sans">2</sup>;
      if (char === '³') return <sup key={index} className="text-[10px] select-none font-sans">3</sup>;
      return char;
    });
  };

  return (<div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden min-h-0">
      {/* Mobile drawer toggles */}
      <div className="md:hidden fixed bottom-4 left-4 right-4 z-40 flex justify-between items-center gap-2 bg-brand-panel/95 border border-brand-border rounded-2xl p-2 shadow-2xl shadow-black/20">
        <button
          type="button"
          onClick={() => { setSidebarOpen((open) => !open); setInfoSidebarOpen(false); }}
          className="flex-1 py-2 rounded-xl bg-brand-panel-light/40 text-slate-200 font-semibold hover:bg-brand-panel-light/60 transition text-sm flex items-center justify-center gap-2"
        >
          <FlaskConical className="w-4 h-4" /> Salts
        </button>
        <button
          type="button"
          onClick={() => { setInfoSidebarOpen((open) => !open); setSidebarOpen(false); }}
          className="flex-1 py-2 rounded-xl bg-brand-accent/10 border border-brand-accent/50 text-brand-accent font-semibold hover:bg-brand-accent/20 transition text-sm flex items-center justify-center gap-2"
        >
          <Info className="w-4 h-4" /> Flame Info
        </button>
      </div>

        <aside className={`w-full md:w-80 bg-brand-panel border-brand-border flex flex-col min-h-0 h-full overflow-hidden md:static md:z-auto fixed top-0 bottom-0 left-0 right-0 z-50 transition-transform duration-300 ease-out ${sidebarOpen ? 'translate-y-0' : 'translate-y-full'} md:translate-y-0 md:shadow-none shadow-2xl`}
        aria-label="Salt selection sidebar"
      >
        <div className="pt-[max(1rem,env(safe-area-inset-top))] px-4 pb-4 border-b border-brand-border bg-brand-panel-light/30 flex items-center justify-between gap-3">
          <div className="text-sm font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-brand-accent" />
            Chemical Salts
          </div>
          <button
            type="button"
            className="md:hidden px-4 py-2.5 rounded-xl border border-brand-border text-slate-300 hover:text-slate-100 hover:border-white/30"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close salt sidebar"
          >
            Close
          </button>
        </div>

        {/* Search input container */}
        <div className="p-4 border-b border-brand-border bg-brand-panel-light/10">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search salts or formulas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-brand-bg text-slate-100 text-sm pl-9 pr-8 py-2 rounded-xl border border-brand-border focus:border-brand-accent/50 focus:outline-none transition-all duration-300 placeholder-slate-500 shadow-inner focus:shadow-[0_0_10px_rgba(16,185,129,0.1)]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Salts list */}
        <div className="flex-1 min-h-0 overflow-y-scroll p-4 space-y-2.5 custom-scrollbar salt-list-scroll">
          {filteredSalts.length > 0 ? (
            filteredSalts.map((salt) => {
              const isSelected = beakerSalts.some((s) => s.id === salt.id);
              return (
                <div
                  key={salt.id}
                  onClick={() => toggleBeakerSalt(salt)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleBeakerSalt(salt);
                    }
                  }}
                  role="button"
                  aria-pressed={isSelected}
                  tabIndex={0}
                  className={`w-full text-left p-4 rounded-xl border cursor-pointer transition-all duration-300 flex items-center justify-between group relative overflow-hidden focus:outline-none focus:ring-1 focus:ring-brand-accent/50 ${
                    isSelected
                      ? 'bg-brand-panel-light/60 border-brand-accent shadow-md'
                      : 'bg-brand-panel-light/20 border-brand-border hover:border-slate-700 hover:bg-brand-panel-light/40'
                  }`}
                  style={
                    isSelected
                      ? {
                          boxShadow: `0 0 12px ${salt.hexCode}25`,
                          borderColor: salt.hexCode,
                        }
                      : {}
                  }
                >
                  {/* Left side: Salt name & formula */}
                  <div className="space-y-1 z-10">
                    <div className="font-semibold text-slate-200 group-hover:text-slate-100 transition-colors duration-200 text-sm flex items-center gap-2">
                      {salt.name}
                      {salt.isCustom && (
                        <span className="text-[9px] bg-brand-accent/20 text-brand-accent px-1.5 py-0.5 rounded border border-brand-accent/30 uppercase tracking-wider">
                          Custom
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => handleEditClick(e, salt)}
                          className="text-slate-400 hover:text-brand-accent transition-colors p-1 rounded hover:bg-brand-accent/10"
                          aria-label={`Update ${salt.name}`}
                          title="Update salt"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSalt(e, salt)}
                          className="text-slate-400 hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10"
                          aria-label={`Delete ${salt.name}`}
                          title="Delete salt"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono tracking-wide bg-brand-bg/50 px-2 py-0.5 rounded w-fit border border-brand-border/40">
                      {formatFormula(salt.formula)}
                    </div>
                  </div>
                  
                  {/* Right side: Flame color indicator & update/delete options */}
                  <div className="flex items-center gap-3 z-10">
                    <span className="text-xs text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300 hidden sm:inline">
                      {salt.flameColor}
                    </span>
                    <div 
                      className="w-4.5 h-4.5 rounded-full border border-white/20 transition-all duration-300 relative flex items-center justify-center"
                      style={{
                        backgroundColor: salt.hexCode,
                        boxShadow: `0 0 8px ${salt.hexCode}80`,
                      }}
                    >
                      {isSelected && (
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-900 animate-pulse" />
                      )}
                    </div>
                  </div>
                  
                  {/* Background interactive gradient overlay */}
                  <div 
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${salt.hexCode}03 70%, ${salt.hexCode}0d)`,
                    }}
                  />
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-slate-500 text-sm space-y-2">
              <p>No salts found matching "{searchQuery}"</p>
              <button 
                onClick={() => setSearchQuery('')}
                className="text-xs text-brand-accent hover:underline font-medium"
              >
                Clear search query
              </button>
            </div>
          )}
        </div>

        {/* Custom Salt Button */}
        <div className="shrink-0 p-3 border-t border-brand-border bg-brand-panel-light/10 flex flex-col gap-2">
          <button
            onClick={() => {
              if (!user) {
                pushToast('❌ Please log in to add custom salts', 'error');
                return;
              }
              setEditingSalt(null);
              setIsModalOpen(true);
            }}
            className="w-full py-2.5 px-3 rounded-xl border border-dashed border-brand-accent/50 text-brand-accent hover:text-slate-100 hover:bg-brand-accent/10 flex items-center justify-center gap-2 text-sm font-medium transition-all duration-300 shadow-[0_0_10px_rgba(16,185,129,0.05)] hover:shadow-[0_0_15px_rgba(16,185,129,0.15)]"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Custom Salt</span>
          </button>
          {/* Update/Delete buttons removed as requested */}
        </div>
      </aside>

      {/* Center Canvas Area - 3D Simulation + Controls */}
      <main className="flex-1 bg-brand-bg flex flex-col overflow-hidden relative">
        {/* Explosion Flash Overlay */}
        <div 
          className={`absolute inset-0 bg-red-600/30 backdrop-blur-[2px] z-20 pointer-events-none transition-opacity duration-300 ${
            isExploding ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Spectroscope toggle */}
        <div className="shrink-0 px-4 pt-3 pb-1 flex justify-center">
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

        {/* Beaker contents bar: vessel type toggle + salts currently mixed in */}
        <div className="shrink-0 px-4 pt-2 flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center rounded-lg border border-brand-border overflow-hidden text-xs font-semibold">
            <button
              type="button"
              onClick={() => setVesselType('beaker')}
              className={`px-3 py-1.5 transition-colors ${vesselType === 'beaker' ? 'bg-brand-accent/20 text-brand-accent' : 'bg-brand-panel-light/30 text-slate-400 hover:text-slate-200'}`}
            >
              Beaker
            </button>
            <button
              type="button"
              onClick={() => setVesselType('flask')}
              className={`px-3 py-1.5 transition-colors border-l border-brand-border ${vesselType === 'flask' ? 'bg-brand-accent/20 text-brand-accent' : 'bg-brand-panel-light/30 text-slate-400 hover:text-slate-200'}`}
            >
              Flask
            </button>
          </div>

          {beakerSalts.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {beakerSalts.map((salt) => (
                <button
                  key={salt.id}
                  type="button"
                  onClick={() => toggleBeakerSalt(salt)}
                  title={`Remove ${salt.name} from the solution`}
                  className="flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full border border-brand-border bg-brand-panel-light/40 text-xs text-slate-200 hover:border-red-400/50 hover:text-red-300 transition-colors"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/20"
                    style={{ backgroundColor: salt.hexCode }}
                  />
                  {salt.name}
                  <X className="w-3 h-3" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearBeaker}
                className="text-xs text-slate-400 hover:text-red-400 underline decoration-dotted px-1"
              >
                Clear
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-500">No salts mixed in yet — select one or more from the library</span>
          )}
        </div>

        {/* Info panel below canvas on mobile */}
        <div className="block md:hidden px-4 py-2 bg-brand-panel-light/30 border-b border-brand-border text-center text-xs text-slate-400">
          {beakerSalts.length > 0
            ? `In solution: ${beakerSalts.map((s) => s.name).join(' + ')}`
            : 'Select a salt to begin'}
        </div>
        {/* Viewport: 3D burner ↔ spectroscope */}
        <div className="flex-1 flex flex-col overflow-hidden relative mx-4 mb-2">
          <div
            className={`absolute inset-0 transition-opacity duration-300 ${
              showSpectroscope ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <ErrorBoundary fallback={<CanvasErrorFallback />}>
              <Suspense fallback={<CanvasSkeleton />}>
                <BunsenBurner
                  gasFlow={gasFlow}
                  airFlow={airFlow}
                  isIgnited={isIgnited}
                  vesselType={vesselType}
                  liquidColor={liquidColor}
                  explosionTrigger={explosionTrigger}
                />
              </Suspense>
            </ErrorBoundary>
          </div>
          <div
            className={`absolute inset-0 flex flex-col rounded-2xl overflow-hidden border border-brand-border transition-opacity duration-300 ${
              showSpectroscope ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {selectedSalt && showSpectroscope && (
              <Suspense fallback={<CanvasSkeleton />}>
                <SpectroscopeView
                  salt={selectedSalt}
                  allSalts={allSalts}
                  compareSalt={compareSalt}
                  onCompareSaltChange={setCompareSalt}
                />
              </Suspense>
            )}
          </div>
        </div>

        {/* Controls Panel: stack vertically on mobile */}
        {/* Make controls panel sticky so it stays visible without scrolling */}
        <div className="shrink-0 border-t border-brand-border bg-brand-panel/80 backdrop-blur-md px-4 md:px-6 py-3 pb-20 md:pb-3 flex flex-col gap-3 md:block sticky bottom-0 z-10">

          {/* Top Row: Ignite + Notebook + Status */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-0 gap-3 md:gap-0">
            <button
              id="ignite-button"
              onClick={() => {
                setIsIgnited((prev) => {
                  if (prev) {
                    setIsSpectroscopeView(false);
                    setCompareSalt(null);
                  }
                  return !prev;
                });
              }}
              className={`group flex items-center gap-2.5 px-5 py-2.5 rounded-xl font-semibold text-sm border transition-all duration-300 ${
                isIgnited
                  ? 'bg-red-500/15 border-red-500/50 text-red-400 hover:bg-red-500/25 shadow-[0_0_15px_rgba(239,68,68,0.15)]'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]'
              }`}
            >
              <Flame className={`w-4 h-4 transition-transform duration-300 ${isIgnited ? 'animate-pulse' : 'group-hover:scale-110'}`} />
              {isIgnited ? 'Extinguish' : '🔥 Ignite'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canRecordNotebook || isSavingNotebook}
                title={canRecordNotebook ? undefined : 'Select a salt and ignite the burner first'}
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
                <label htmlFor="gas-flow" className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Gas Flow
                </label>
                <span className="text-xs font-mono font-bold text-slate-200 bg-brand-bg px-2 py-0.5 rounded border border-brand-border min-w-[42px] text-center">
                  {gasFlow}%
                </span>
              </div>
              <input
                id="gas-flow"
                type="range"
                min="0"
                max="100"
                value={gasFlow}
                onChange={(e) => setGasFlow(Number(e.target.value))}
                className="lab-slider lab-slider--gas w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                <span>Off</span>
                <span className={gasFlow >= 1 && gasFlow <= 40 ? 'text-amber-400' : ''}>Low</span>
                <span className={gasFlow >= 41 && gasFlow <= 70 ? 'text-orange-400' : ''}>Medium</span>
                <span className={gasFlow >= 71 ? 'text-red-400' : ''}>High</span>
              </div>
            </div>

            {/* Air Flow Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="air-flow" className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-sky-400" />
                  Air Flow
                </label>
                <span className="text-xs font-mono font-bold text-slate-200 bg-brand-bg px-2 py-0.5 rounded border border-brand-border min-w-[42px] text-center">
                  {airFlow}%
                </span>
              </div>
              <input
                id="air-flow"
                type="range"
                min="0"
                max="100"
                value={airFlow}
                onChange={(e) => setAirFlow(Number(e.target.value))}
                className="lab-slider lab-slider--air w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                <span className={airFlow <= 30 ? 'text-yellow-400' : ''}>Closed</span>
                <span className={airFlow >= 31 && airFlow <= 70 ? 'text-sky-400' : ''}>Partial</span>
                <span className={airFlow >= 71 ? 'text-blue-400' : ''}>Open</span>
              </div>
            </div>
          </div>
        </div>
      </main>


      {/* Right Panel - Flame Info */}
      <aside className={`w-full md:w-80 bg-brand-panel border-l border-brand-border flex flex-col min-h-0 h-full overflow-hidden md:static md:z-auto fixed top-0 bottom-0 left-0 right-0 z-50 transition-transform duration-300 ease-out ${infoSidebarOpen ? 'translate-y-0' : 'translate-y-full'} md:translate-y-0 md:shadow-none shadow-2xl`} aria-label="Flame Info sidebar">
        <div className="pt-[max(1rem,env(safe-area-inset-top))] px-4 pb-4 border-b border-brand-border bg-brand-panel-light/30 flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-2">
            <Info className="w-4 h-4 text-brand-accent" />
            Spectrograph & Info
          </h2>
          <button
            type="button"
            className="md:hidden px-4 py-2.5 rounded-xl border border-brand-border text-slate-300 hover:text-slate-100 hover:border-white/30"
            onClick={() => setInfoSidebarOpen(false)}
            aria-label="Close info sidebar"
          >
            Close
          </button>
        </div>

        {selectedSalt ? (
          <div className="flex-1 p-6 flex flex-col justify-start text-left space-y-6 overflow-y-auto">
            <div className="space-y-3">
              <span className="text-[10px] font-bold tracking-widest text-brand-accent uppercase bg-brand-accent/5 px-2.5 py-1 rounded-full border border-brand-accent/15 w-fit block">
                {beakerSalts.length > 1 ? 'Solution Contents' : 'Dissolved Compound'}
              </span>
              <div className="space-y-2">
                {beakerSalts.map((salt) => (
                  <div key={salt.id} className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-100 leading-tight">{salt.name}</h3>
                    <span
                      className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: salt.hexCode, boxShadow: `0 0 6px ${salt.hexCode}` }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="text-xs text-slate-300 font-mono tracking-wide bg-brand-bg px-2.5 py-1 rounded border border-brand-border">
                  Formula: <span className="font-semibold text-slate-100">
                    {beakerSalts.map((s, i) => <span key={s.id}>{i > 0 && ' + '}{formatFormula(s.formula)}</span>)}
                  </span>
                </div>
                <div className="text-xs text-slate-300 font-mono tracking-wide bg-brand-bg px-2.5 py-1 rounded border border-brand-border">
                  Metal Ion: <span className="font-semibold text-slate-100">
                    {beakerSalts.map((s, i) => <span key={s.id}>{i > 0 && ', '}{formatFormula(s.metalIon)}</span>)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-brand-border/60" />

            {/* Solution color visualizer — the vessel's liquid, not the flame */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                {beakerSalts.length > 1 ? 'Resulting Solution Color' : 'Solution Color'}
              </h4>
              <div className="flex items-center gap-2.5">
                <div
                  className="w-3.5 h-3.5 rounded-full border border-white/20"
                  style={{
                    backgroundColor: liquidColor,
                    boxShadow: `0 0 8px ${liquidColor}`,
                  }}
                />
                <span className="text-base font-semibold text-slate-200">
                  {beakerSalts.length > 1 ? 'Blended from all salts in the vessel' : selectedSalt.flameColor}
                </span>
              </div>

              {/* Solution color rectangle */}
              <div
                className="w-full h-24 rounded-xl relative overflow-hidden flex items-center justify-center border border-white/10 group transition-all duration-500"
                style={{
                  background: `linear-gradient(135deg, ${liquidColor}dd, ${liquidColor}aa)`,
                  boxShadow: `0 6px 20px ${liquidColor}20, inset 0 1px 1px rgba(255,255,255,0.15)`,
                }}
              >
                <div className="absolute inset-0 bg-radial-gradient from-white/20 to-transparent pointer-events-none mix-blend-overlay" />
                <span className="text-xs font-semibold text-slate-100 tracking-wider px-2.5 py-1 rounded-full bg-slate-950/50 backdrop-blur-md border border-white/10 shadow-lg">
                  {liquidColor}
                </span>
              </div>
            </div>

            <div className="border-t border-brand-border/60" />

            {/* Educational info */}
            <div className="space-y-2.5 bg-brand-panel-light/20 border border-brand-border/60 p-4 rounded-xl relative overflow-hidden">
              <div className="flex items-center gap-2 text-brand-accent">
                <BookOpen className="w-4 h-4" />
                <h4 className="text-xs font-semibold tracking-wider uppercase">
                  Chemical Insights
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-light">
                {selectedSalt.note}
              </p>
              {beakerSalts.length > 1 && (
                <p className="text-[11px] text-slate-400 leading-relaxed font-light italic">
                  Shown above is the note for the most recently added compound. The vessel's colour reflects all {beakerSalts.length} salts currently mixed into the solution.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 p-6 flex flex-col justify-center items-center text-center text-slate-500 space-y-3">
            <HelpCircle className="w-10 h-10 text-brand-accent/20" />
            <span className="text-sm font-medium text-slate-400">Select a salt to begin</span>
            <p className="text-xs text-slate-500 max-w-[200px] leading-relaxed">
              Select one or more salts from the left sidebar to dissolve them into the {vesselType} and inspect their formulas, ionization and resulting solution colour.
            </p>
          </div>
        )}
      </aside>

      <CustomSaltModal 
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingSalt(null);
        }}
        onAddSalt={handleAddCustomSalt}
        onTriggerExplosion={handleTriggerExplosion}
        saltToEdit={editingSalt}
        onEditSalt={handleEditCustomSalt}
      />

      <SafetyWarningModal 
        isOpen={!!dangerInfo}
        dangerInfo={dangerInfo}
        onClose={() => setDangerInfo(null)}
      />
    </div>
  );
}

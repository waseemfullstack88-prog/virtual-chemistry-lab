import { useEffect, useState } from 'react';
import { X, AlertTriangle, PlusCircle, CheckCircle, Pencil } from 'lucide-react';
import { validateSalt } from '../utils/validation';

export default function CustomSaltModal({ isOpen, onClose, onAddSalt, onTriggerExplosion, saltToEdit, onEditSalt }) {
  const [name, setName] = useState('');
  const [formula, setFormula] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setName(saltToEdit ? saltToEdit.name : '');
      setFormula(saltToEdit ? saltToEdit.formula : '');
      setError(null);
    }
  }, [isOpen, saltToEdit]);

  if (!isOpen) return null;

  const handleValidateAndSubmit = () => {
    setError(null);
    const result = validateSalt(name, formula);

    if (result.isDangerous) {
      onTriggerExplosion({
        reason: result.dangerReason,
        explanation: result.dangerExplanation
      });
      onClose(); // Close the modal before exploding
      return;
    }

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.isValid) {
      if (saltToEdit) {
        // Edit mode
        const updatedSalt = {
          ...saltToEdit,
          name: name.trim(),
          formula: formula.trim(),
          metalIon: result.metalIon,
          flameColor: result.flameColor,
          hexCode: result.hexCode,
        };
        onEditSalt(updatedSalt);
      } else {
        // Create mode
        const newSalt = {
          id: `custom-${Date.now()}`,
          name: name.trim(),
          formula: formula.trim(),
          metalIon: result.metalIon,
          flameColor: result.flameColor,
          hexCode: result.hexCode,
          isCustom: true
        };
        onAddSalt(newSalt);
      }
      setName('');
      setFormula('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-brand-panel w-full max-w-md rounded-2xl border border-brand-border shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-brand-border flex items-center justify-between bg-brand-panel-light/30">
          <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
            {saltToEdit ? (
              <>
                <Pencil className="w-5 h-5 text-brand-accent" />
                Edit Custom Salt
              </>
            ) : (
              <>
                <PlusCircle className="w-5 h-5 text-brand-accent" />
                Add Custom Salt
              </>
            )}
          </h2>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-slate-100 transition-colors p-1"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Salt Name</label>
            <input 
              type="text" 
              placeholder="e.g. Potassium Bromide" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-brand-bg text-slate-100 px-4 py-2.5 rounded-xl border border-brand-border focus:border-brand-accent/50 focus:outline-none focus:shadow-[0_0_10px_rgba(16,185,129,0.1)] transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Chemical Formula</label>
            <input 
              type="text" 
              placeholder="e.g. KBr" 
              value={formula}
              onChange={(e) => setFormula(e.target.value)}
              className="w-full bg-brand-bg text-slate-100 px-4 py-2.5 rounded-xl border border-brand-border focus:border-brand-accent/50 focus:outline-none focus:shadow-[0_0_10px_rgba(16,185,129,0.1)] transition-all"
            />
            <p className="text-[10px] text-slate-500">Use proper capitalization for elements (e.g., Na, not na or NA).</p>
          </div>

          {/* Validation Feedback Area */}
          {error && (
            <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <p className="text-sm text-red-300 leading-snug">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-brand-border bg-brand-panel-light/10 flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-900/5 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleValidateAndSubmit}
            disabled={!name.trim() || !formula.trim()}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-brand-accent text-slate-900 hover:bg-brand-accent-hover focus:ring-2 focus:ring-brand-accent/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
          >
            <CheckCircle className="w-4 h-4" />
            {saltToEdit ? 'Validate & Update' : 'Validate & Add'}
          </button>
        </div>

      </div>
    </div>
  );
}

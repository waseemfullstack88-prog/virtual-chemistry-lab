import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export default function ChemicalModal({ isOpen, onClose, onSave, initialData, type }) {
  const [name, setName] = useState('');
  const [formula, setFormula] = useState('');
  const [ion, setIon] = useState('');
  const [charge, setCharge] = useState(1);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setFormula(initialData.formula || '');
      setIon(type === 'acid' ? initialData.anion : initialData.cation);
      setCharge(type === 'acid' ? initialData.aCharge : initialData.cCharge);
    } else {
      setName('');
      setFormula('');
      setIon('');
      setCharge(1);
    }
  }, [initialData, type, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const numCharge = Number(charge);
    if (!name || !formula || !ion || isNaN(numCharge) || numCharge === 0) return;
    
    const payload = {
      name,
      formula,
      [type === 'acid' ? 'anion' : 'cation']: ion,
      [type === 'acid' ? 'aCharge' : 'cCharge']: numCharge,
    };
    onSave(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-brand-panel border border-brand-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-4 border-b border-brand-border bg-slate-900/5">
          <h2 className="text-lg font-bold text-slate-100">
            {initialData ? `Edit ${type === 'acid' ? 'Acid' : 'Base'}` : `Add Custom ${type === 'acid' ? 'Acid' : 'Base'}`}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={type === 'acid' ? 'e.g. Hydrofluoric Acid' : 'e.g. Magnesium Hydroxide'}
              className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-brand-accent focus:ring-1 focus:ring-brand-accent"
            />
          </div>
          
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Full Formula</label>
            <input
              type="text"
              required
              value={formula}
              onChange={e => setFormula(e.target.value)}
              placeholder={type === 'acid' ? 'e.g. HF' : 'e.g. Mg(OH)₂'}
              className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-slate-100 font-mono focus:outline-none focus:border-brand-accent focus:ring-1 focus:ring-brand-accent"
            />
            <p className="text-xs text-slate-500 mt-1">You can copy-paste unicode subscripts like ₂, ₃, ₄</p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                {type === 'acid' ? 'Anion Symbol' : 'Cation Symbol'}
              </label>
              <input
                type="text"
                required
                value={ion}
                onChange={e => setIon(e.target.value)}
                placeholder={type === 'acid' ? 'e.g. F' : 'e.g. Mg'}
                className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-slate-100 font-mono focus:outline-none focus:border-brand-accent focus:ring-1 focus:ring-brand-accent"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Charge Value
              </label>
              <input
                type="number"
                min="-4"
                max="4"
                required
                value={charge}
                onChange={e => setCharge(e.target.value)}
                className="w-full bg-brand-bg border border-brand-border rounded-lg px-4 py-2.5 text-slate-100 font-mono focus:outline-none focus:border-brand-accent focus:ring-1 focus:ring-brand-accent"
              />
            </div>
          </div>
          
          <div className="pt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-900/5 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-lg font-bold bg-brand-accent hover:bg-cyan-400 text-slate-100 transition-colors shadow-lg shadow-brand-accent/20"
            >
              Save {type === 'acid' ? 'Acid' : 'Base'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

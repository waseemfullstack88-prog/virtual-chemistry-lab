import { AlertOctagon, Info } from 'lucide-react';

export default function SafetyWarningModal({ isOpen, dangerInfo, onClose }) {
  if (!isOpen || !dangerInfo) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-red-950/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-slate-900 w-full max-w-lg rounded-2xl border border-red-500/50 shadow-[0_0_50px_rgba(239,68,68,0.3)] overflow-hidden flex flex-col animate-in zoom-in-90 duration-300">
        
        {/* Header - Danger Warning */}
        <div className="px-6 py-5 bg-red-500/20 border-b border-red-500/30 flex items-center gap-3">
          <AlertOctagon className="w-8 h-8 text-red-500 animate-pulse" />
          <div>
            <h2 className="text-xl font-bold text-red-400 uppercase tracking-widest">Lab Accident!</h2>
            <p className="text-red-300/80 text-sm font-medium">{dangerInfo.reason}</p>
          </div>
        </div>

        {/* Body - Educational Explanation */}
        <div className="p-6 space-y-4">
          <div className="flex gap-4 items-start">
            <div className="bg-blue-500/10 p-2 rounded-full border border-blue-500/20 shrink-0">
              <Info className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h3 className="text-slate-200 font-semibold mb-2">What just happened?</h3>
              <p className="text-slate-400 text-sm leading-relaxed">
                {dangerInfo.explanation}
              </p>
            </div>
          </div>
          
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700 mt-4">
            <p className="text-xs text-slate-500 font-medium">
              <span className="text-amber-500 font-bold">Safety Rule:</span> Always research the thermal stability and reactivity of a chemical before heating it in a Bunsen burner. Never assume a random compound is safe to heat.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/50 flex justify-end">
          <button 
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl text-sm font-bold bg-slate-800 text-slate-300 hover:text-slate-100 hover:bg-slate-700 border border-slate-600 hover:border-slate-500 transition-all focus:outline-none focus:ring-2 focus:ring-slate-500"
          >
            I understand
          </button>
        </div>

      </div>
    </div>
  );
}

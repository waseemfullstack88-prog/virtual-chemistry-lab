import { useEffect, useState } from 'react';

export default function BlastEffect({ reason, explanation, onDismiss }) {
  const [stage, setStage] = useState('flash'); // flash -> blast -> fade -> text

  useEffect(() => {
    // 1. Initial blinding flash (0ms)
    // 2. Expanding fireball (100ms)
    const t1 = setTimeout(() => setStage('blast'), 100);
    // 3. Fireball dissipates (600ms)
    const t2 = setTimeout(() => setStage('fade'), 600);
    // 4. Warning text appears (1200ms)
    const t3 = setTimeout(() => setStage('text'), 1200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden pointer-events-auto">
      {/* Background dark overlay for final state */}
      <div className={`absolute inset-0 bg-slate-950 transition-opacity duration-1000 ${stage === 'text' ? 'opacity-90' : 'opacity-0'}`} />

      {/* The Blinding Flash */}
      <div className={`absolute inset-0 bg-slate-900 transition-opacity duration-200 z-10 ${stage === 'flash' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} />

      {/* The Fireball */}
      <div 
        className={`absolute rounded-full bg-gradient-to-r from-yellow-400 via-orange-500 to-red-600 blur-2xl mix-blend-screen transition-all duration-700 ease-out z-20 pointer-events-none`}
        style={{
          width: stage === 'blast' || stage === 'fade' ? '150vw' : '10vw',
          height: stage === 'blast' || stage === 'fade' ? '150vw' : '10vw',
          opacity: stage === 'blast' ? 1 : 0,
          transform: stage === 'flash' ? 'scale(0.1)' : 'scale(1)'
        }}
      />

      {/* The Error Text Dialog */}
      <div className={`relative z-30 max-w-lg w-full mx-4 bg-slate-900 border-2 border-red-500/50 rounded-2xl p-8 shadow-2xl transition-all duration-500 transform ${stage === 'text' ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-10 opacity-0 scale-95 pointer-events-none'}`}>
        <div className="flex items-center justify-center w-20 h-20 mx-auto mb-6 bg-red-500/20 rounded-full border border-red-500/30 animate-pulse">
          <svg className="w-10 h-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-3xl font-extrabold text-center text-slate-100 mb-2 tracking-tight">CATASTROPHIC FAILURE</h2>
        <h3 className="text-xl font-semibold text-red-400 text-center mb-6">{reason}</h3>
        <div className="bg-red-500/10 rounded-xl p-4 mb-8">
          <p className="text-red-200/90 text-center leading-relaxed">
            {explanation}
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="w-full py-4 px-6 bg-red-600 hover:bg-red-500 text-slate-100 font-bold rounded-xl shadow-lg hover:shadow-red-500/25 transition-all duration-200 transform hover:-translate-y-0.5"
        >
          Acknowledge & Clean Up Lab
        </button>
      </div>
    </div>
  );
}

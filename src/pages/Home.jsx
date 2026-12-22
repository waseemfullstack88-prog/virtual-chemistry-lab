import { Link } from 'react-router-dom';
import { Flame, Rainbow, GraduationCap, ArrowRight, BookOpen, Search, CheckCircle } from 'lucide-react';
import LogoSrc from '../assets/logo.png';
import { useAuth } from '../contexts/AuthContext';

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="relative w-full min-h-[calc(100dvh-73px)] overflow-x-hidden bg-brand-bg font-sans flex flex-col">
      {/* Animated Background Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-brand-accent/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[-5%] w-[500px] h-[500px] bg-gray-500/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute top-[40%] left-[50%] -translate-x-1/2 w-[800px] h-[300px] bg-brand-accent/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center px-6 py-12 md:py-20 max-w-7xl mx-auto w-full flex-grow">
        
        {/* Hero Section */}
        <section className="text-center max-w-4xl space-y-8 mb-24 mt-4 md:mt-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-accent/10 border border-brand-accent/20 text-brand-accent text-sm font-semibold mb-2 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-accent opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-brand-accent"></span>
            </span>
            Interactive 3D Experience
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-slate-100 leading-tight animate-in fade-in zoom-in-95 duration-700">
            Virtual <span className="bg-gradient-to-r from-brand-accent to-blue-400 bg-clip-text text-transparent">Chemistry Lab</span>
          </h1>
          
          <p className="text-lg md:text-2xl text-slate-300 font-light leading-relaxed max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 delay-150">
            Perform safe, realistic flame test experiments right on your device. Discover the unique emission spectra of chemical elements.
          </p>
          
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-10 duration-700 delay-300">
            <Link
              to="/lab"
              className="group flex items-center justify-center gap-2 bg-brand-accent text-slate-900 hover:bg-brand-accent-hover font-bold px-8 py-4 rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.3)] hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] hover:-translate-y-0.5 transition-all duration-300 w-full sm:w-auto"
            >
              Start Experimenting
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              to="/quiz"
              className="flex items-center justify-center gap-2 bg-brand-panel-light hover:bg-brand-panel-light/80 border border-brand-border text-slate-200 font-bold px-8 py-4 rounded-xl hover:-translate-y-0.5 transition-all duration-300 w-full sm:w-auto"
            >
              Take a Quiz
            </Link>
          </div>
        </section>

        {/* How It Works Section */}
        <section className="w-full mb-24 relative">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-100 mb-4">How It Works</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">Master chemical analysis in three simple steps.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative before:absolute before:inset-0 before:top-12 before:-translate-y-1/2 before:h-0.5 before:w-full before:bg-brand-border before:hidden md:before:block z-0">
            {[
              { icon: Flame, title: "1. Ignite & Test", desc: "Select a chemical salt and hold it in the interactive 3D Bunsen burner flame." },
              { icon: Search, title: "2. Analyze Spectra", desc: "Use the built-in digital spectroscope to identify unique emission lines." },
              { icon: BookOpen, title: "3. Record Data", desc: "Log your observations in the Lab Notebook and export comprehensive PDF reports." }
            ].map((step, idx) => (
              <div key={idx} className="relative z-10 flex flex-col items-center text-center bg-brand-bg md:bg-transparent px-4">
                <div className="w-16 h-16 rounded-2xl bg-brand-panel border border-brand-border flex items-center justify-center mb-6 shadow-xl text-brand-accent shadow-brand-accent/5">
                  <step.icon className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-100 mb-3">{step.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Cards Section */}
        <section className="w-full mb-16">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-100 mb-4">Powerful Features</h2>
            <p className="text-slate-400 max-w-2xl mx-auto">Everything you need in a modern, virtual laboratory.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-brand-panel hover:bg-brand-panel-light border border-brand-border hover:border-brand-accent/30 rounded-2xl p-8 hover:shadow-xl hover:shadow-gray-900/10 hover:-translate-y-1 transition-all duration-300 group flex flex-col h-full">
              <div className="bg-brand-accent/10 w-12 h-12 rounded-xl flex items-center justify-center border border-brand-accent/20 group-hover:border-brand-accent/40 group-hover:bg-brand-accent/20 transition-colors duration-300 mb-6">
                <Flame className="w-6 h-6 text-brand-accent" />
              </div>
              <h3 className="text-xl font-bold text-slate-100 mb-3">Interactive Burner</h3>
              <p className="text-slate-400 leading-relaxed text-sm flex-grow">
                Adjust airflow and gas controls to see realistic flame colors produced by different chemical salts in real-time 3D.
              </p>
            </article>

            <article className="bg-brand-panel hover:bg-brand-panel-light border border-brand-border hover:border-brand-accent/30 rounded-2xl p-8 hover:shadow-xl hover:shadow-gray-900/10 hover:-translate-y-1 transition-all duration-300 group flex flex-col h-full">
              <div className="bg-brand-accent/10 w-12 h-12 rounded-xl flex items-center justify-center border border-brand-accent/20 group-hover:border-brand-accent/40 group-hover:bg-brand-accent/20 transition-colors duration-300 mb-6">
                <Rainbow className="w-6 h-6 text-brand-accent" />
              </div>
              <h3 className="text-xl font-bold text-slate-100 mb-3">Spectroscope View</h3>
              <p className="text-slate-400 leading-relaxed text-sm flex-grow">
                Analyze the distinct emission spectra of burning elements. View spectral bands through a high-precision digital spectroscope.
              </p>
            </article>

            <article className="bg-brand-panel hover:bg-brand-panel-light border border-brand-border hover:border-brand-accent/30 rounded-2xl p-8 hover:shadow-xl hover:shadow-gray-900/10 hover:-translate-y-1 transition-all duration-300 group flex flex-col h-full">
              <div className="bg-brand-accent/10 w-12 h-12 rounded-xl flex items-center justify-center border border-brand-accent/20 group-hover:border-brand-accent/40 group-hover:bg-brand-accent/20 transition-colors duration-300 mb-6">
                <GraduationCap className="w-6 h-6 text-brand-accent" />
              </div>
              <h3 className="text-xl font-bold text-slate-100 mb-3">Quiz Mode</h3>
              <p className="text-slate-400 leading-relaxed text-sm flex-grow">
                Test your knowledge on chemistry safety, flame tests, emission spectra, and identify unknown salts based on flame color.
              </p>
            </article>
          </div>
        </section>

      </div>

      {/* Footer */}
      <footer className="w-full border-t border-brand-border bg-brand-panel/50 backdrop-blur-sm mt-auto relative z-10 pb-[max(0rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto px-4 py-4 md:px-6 md:py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-3">
            <img src={LogoSrc} alt="Virtual Chemistry Lab Logo" className="w-8 h-8 md:w-12 md:h-12 object-contain drop-shadow-md" />
            <div className="text-left">
              <h3 className="text-slate-200 font-bold tracking-wider text-xs md:text-sm">VIRTUAL CHEMISTRY LAB</h3>
              <p className="text-slate-500 text-[10px] md:text-xs mt-0.5">Interactive 3D Flame Test Simulator</p>
            </div>
          </div>
          <div className="flex flex-col items-center md:items-end gap-2">
            <div className="flex items-center gap-1.5 text-[10px] md:text-xs text-brand-accent font-medium bg-brand-accent/10 px-2 py-1 md:px-3 md:py-1.5 rounded-full border border-brand-accent/20">
              <CheckCircle className="w-3 h-3 md:w-3.5 md:h-3.5" /> Systems Operational
            </div>
            <p className="text-slate-500 text-[10px] md:text-xs">© {new Date().getFullYear()} Virtual Chemistry Lab.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

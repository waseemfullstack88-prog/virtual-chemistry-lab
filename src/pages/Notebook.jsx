import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { BookOpen, Copy, Download, Eraser, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { createNotebookEntryFromLab } from '../utils/notebookStorage';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/common/ToastProvider';
import { deleteNotebookEntry, upsertNotebookEntry } from '../services/firestoreService';
import LogoSrc from '../assets/logo.png';

const COLORS = ['#111111', '#ef4444', '#3b82f6', '#22c55e', '#f97316', '#ffffff'];
const THICKNESS = { thin: 2, medium: 4, thick: 7 };
const AUTO_SAVE_MS = 30000;

/**
 * jsPDF's doc.save() triggers a blob-URL download, which the Android
 * WebView (Capacitor) silently ignores — there's no download manager
 * wired up for blob: URLs there. On native, write the PDF to the app
 * cache and hand it to the OS share sheet instead; on web, keep the
 * normal browser download.
 */
async function savePdf(doc, filename) {
  if (Capacitor.isNativePlatform()) {
    const base64 = doc.output('datauristring').split(',')[1];
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: filename,
      url: uri,
      dialogTitle: 'Save or share PDF',
    });
  } else {
    doc.save(filename);
  }
}

async function getLogoDataUrl() {
  try {
    const res = await fetch(LogoSrc);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch(e) {
    console.error('Failed to load logo', e);
    return null;
  }
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString();
}

function fileSafeDate(iso) {
  return new Date(iso).toISOString().slice(0, 10);
}

function createBlankEntry() {
  return createNotebookEntryFromLab({
    saltName: 'Manual Entry',
    formula: '-',
    metalIon: '-',
    flameColorName: '-',
    flameHex: '#9ca3af',
    gasFlow: 0,
    airFlow: 0,
    flameSize: 'Small',
    flameType: 'Mixed',
  });
}

function TextAreaField({ label, value, onChange }) {
  return (
    <label className="space-y-1.5 block">
      <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">{label}</span>
      <textarea
        value={value}
        onChange={onChange}
        rows={4}
        className="w-full rounded-xl bg-brand-bg border border-brand-border px-3 py-2.5 text-sm leading-relaxed text-slate-100 focus:border-brand-accent/50 focus:outline-none"
      />
    </label>
  );
}

function SketchCanvas({ value, onChange }) {
  const canvasRef = useRef(null);
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(COLORS[0]);
  const [thickness, setThickness] = useState('medium');
  const isDrawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = value;
    }
  }, [value]);

  const pointerPos = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const handleDown = (event) => {
    const ctx = canvasRef.current.getContext('2d');
    isDrawingRef.current = true;
    const p = pointerPos(event);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const handleMove = (event) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const p = pointerPos(event);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = THICKNESS[thickness];
    ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handleUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    onChange(canvasRef.current.toDataURL('image/png'));
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    onChange(canvas.toDataURL('image/png'));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-lg border border-brand-border bg-brand-bg/50 p-2">
        <button type="button" onClick={() => setTool('pen')} className={`px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 ${tool === 'pen' ? 'border-brand-accent text-brand-accent bg-brand-accent/10' : 'border-brand-border text-slate-300'}`}>
          <Pencil className="w-3 h-3" /> Pen
        </button>
        <button type="button" onClick={() => setTool('eraser')} className={`px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 ${tool === 'eraser' ? 'border-brand-accent text-brand-accent bg-brand-accent/10' : 'border-brand-border text-slate-300'}`}>
          <Eraser className="w-3 h-3" /> Eraser
        </button>
        <div className="flex items-center gap-1">
          {COLORS.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} className={`w-5 h-5 rounded-full border ${color === c ? 'border-brand-accent ring-1 ring-brand-accent/60' : 'border-slate-500'}`} style={{ backgroundColor: c }} />
          ))}
        </div>
        <select value={thickness} onChange={(e) => setThickness(e.target.value)} className="text-xs bg-brand-bg border border-brand-border rounded px-2 py-1.5 text-slate-200">
          <option value="thin">Thin</option>
          <option value="medium">Medium</option>
          <option value="thick">Thick</option>
        </select>
        <button type="button" onClick={clearCanvas} className="text-xs px-2.5 py-1.5 rounded border border-red-500/40 text-red-300 hover:bg-red-500/10">Clear</button>
      </div>
      <canvas ref={canvasRef} width={300} height={200} className="rounded-lg border border-brand-border bg-slate-900 w-full max-w-[300px] touch-none shadow-sm" onPointerDown={handleDown} onPointerMove={handleMove} onPointerUp={handleUp} onPointerLeave={handleUp} />
    </div>
  );
}

function addEntryPage(doc, entry, pageNumber, totalPages, logoDataUrl) {
  if (logoDataUrl) {
    // Add logo to top right corner
    doc.addImage(logoDataUrl, 'PNG', 175, 8, 20, 20);
  }
  doc.setFontSize(16);
  doc.text('Virtual Chemistry Lab – Experiment Report', 14, 18);
  doc.setFontSize(10);
  doc.text('Virtual Chemistry Lab – Experiment Report', 14, 24);
  doc.line(14, 27, 196, 27);
  let y = 35;
  const row = (label, value) => {
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(value ?? '-'), 64, y);
    y += 7;
  };
  row('Title', entry.title || 'Untitled Experiment');
  row('Date & Time', formatDateTime(entry.createdAt));
  row('Salt Name', entry.saltName);
  row('Formula', entry.formula);
  row('Metal Ion', entry.metalIon);
  row('Gas Flow', `${entry.gasFlow}%`);
  row('Air Flow', `${entry.airFlow}%`);
  row('Flame Size', entry.flameSize);
  row('Flame Type', entry.flameType);
  doc.setFont('helvetica', 'bold');
  doc.text('Flame Color:', 14, y);
  doc.setFillColor(entry.flameHex || '#999999');
  doc.rect(64, y - 4, 14, 6, 'F');
  doc.setFont('helvetica', 'normal');
  doc.text(entry.flameColorName || '-', 82, y);
  y += 10;
  const section = (title, text) => {
    doc.setFont('helvetica', 'bold');
    doc.text(title, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(text || '-', 180);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 4;
  };
  section('Observation Notes', entry.observationNotes);
  section('Hypothesis', entry.hypothesis);
  section('Conclusion', entry.conclusion);
  if (entry.diagramDataUrl) {
    doc.setFont('helvetica', 'bold');
    doc.text('Diagram Sketch', 14, y);
    y += 4;
    doc.addImage(entry.diagramDataUrl, 'PNG', 14, y, 90, 60);
  }
  doc.setFontSize(9);
  doc.text(`Generated by Virtual Chemistry Lab Web App – ${new Date().toLocaleDateString()}`, 14, 288);
  doc.text(`Page ${pageNumber} / ${totalPages}`, 170, 288);
}

export default function Notebook() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, notebookEntries: entries, setNotebookEntries: setEntries } = useAuth();
  const { pushToast } = useToast();
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [saveState, setSaveState] = useState('saved');
  const [dirty, setDirty] = useState(false);

  const sortedEntries = useMemo(() => [...entries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [entries]);
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedEntries;
    return sortedEntries.filter((entry) => `${entry.title} ${entry.saltName}`.toLowerCase().includes(q));
  }, [search, sortedEntries]);
  const selectedEntry = entries.find((entry) => entry.id === selectedId) || null;

  useEffect(() => {
    const timer = setTimeout(() => {
      if (location.state?.focusEntryId) {
        const focusId = location.state.focusEntryId;
        setSelectedId(focusId);
        navigate(location.pathname, { replace: true, state: {} });
        return;
      }

      if (!entries.length) {
        setSelectedId(null);
        return;
      }

      if (!selectedId || !entries.some((e) => e.id === selectedId)) {
        setSelectedId(sortedEntries[0].id);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [entries, selectedId, sortedEntries, location, navigate]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (!dirty || !selectedEntry || !user) return;
      try {
        setSaveState('saving');
        await upsertNotebookEntry(user.uid, selectedEntry);
        setDirty(false);
        setSaveState('saved');
      } catch (error) {
        console.error(error);
        setSaveState('unsaved');
      }
    }, AUTO_SAVE_MS);
    return () => clearInterval(timer);
  }, [dirty, selectedEntry, user]);

  const updateSelectedEntry = (updates) => {
    if (!selectedEntry) return;
    setEntries((prev) => prev.map((entry) => (entry.id === selectedEntry.id ? { ...entry, ...updates } : entry)));
    setDirty(true);
    setSaveState('unsaved');
  };

  const createNew = () => {
    if (!user) {
      pushToast('❌ Please log in to create entries', 'error');
      return;
    }
    const entry = createBlankEntry();
    setEntries((prev) => [entry, ...prev]);
    setSelectedId(entry.id);
    upsertNotebookEntry(user.uid, entry).catch((error) => {
      console.error(error);
      pushToast('❌ Failed to save to cloud', 'error');
    });
  };

  const duplicateEntry = () => {
    if (!selectedEntry || !user) {
      if (!user) pushToast('❌ Please log in to duplicate entries', 'error');
      return;
    }
    const copy = { ...selectedEntry, id: `entry-${Date.now()}`, createdAt: new Date().toISOString(), title: `${selectedEntry.title || 'Untitled Experiment'} (Copy)` };
    setEntries((prev) => [copy, ...prev]);
    setSelectedId(copy.id);
    upsertNotebookEntry(user.uid, copy).catch((error) => {
      console.error(error);
      pushToast('❌ Failed to save to cloud', 'error');
    });
  };

  const deleteEntry = (entryId) => {
    if (!user) {
      pushToast('❌ Please log in to delete entries', 'error');
      return;
    }
    if (!window.confirm('Delete this experiment? This cannot be undone.')) return;
    setEntries((prev) => prev.filter((e) => e.id !== entryId));
    deleteNotebookEntry(user.uid, entryId).catch((error) => {
      console.error(error);
      pushToast('❌ Failed to delete from cloud', 'error');
    });
  };

  const manualSave = () => {
    if (!selectedEntry || !user) {
      if (!user) pushToast('❌ Please log in to save', 'error');
      return;
    }
    setSaveState('saving');
    upsertNotebookEntry(user.uid, selectedEntry).then(() => {
      setDirty(false);
      setSaveState('saved');
      pushToast('✅ Experiment saved to notebook');
    }).catch((error) => {
      console.error(error);
      setSaveState('unsaved');
      pushToast('❌ Failed to save — please check your connection', 'error');
    });
  };

  const exportSinglePdf = async (entry) => {
    const doc = new jsPDF();
    const logoUrl = await getLogoDataUrl();
    addEntryPage(doc, entry, 1, 1, logoUrl);
    const filename = `${entry.formula || entry.saltName}_Experiment_${fileSafeDate(entry.createdAt)}.pdf`.replace(/\s+/g, '_');
    try {
      await savePdf(doc, filename);
    } catch (error) {
      console.error(error);
      pushToast('❌ Failed to export PDF', 'error');
    }
  };

  const exportAllPdf = async () => {
    if (!entries.length) return;
    const studentName = profile?.name || user?.displayName || 'Student';
    const logoUrl = await getLogoDataUrl();
    const sorted = [...sortedEntries].reverse();
    const totalPages = 2 + sorted.length;
    const doc = new jsPDF();
    if (logoUrl) {
      doc.addImage(logoUrl, 'PNG', 95, 15, 20, 20);
    }
    doc.setFontSize(24);
    doc.text('Lab Notebook Report', 105, 45, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Student: ${studentName}`, 105, 60, { align: 'center' });
    doc.text('Virtual Chemistry Lab – Experiment Report', 105, 68, { align: 'center' });
    doc.text(`Date range: ${fileSafeDate(sorted[0].createdAt)} – ${fileSafeDate(sorted[sorted.length - 1].createdAt)}`, 105, 76, { align: 'center' });
    doc.text(`Total experiments: ${sorted.length}`, 105, 84, { align: 'center' });
    doc.text(`Page 1 / ${totalPages}`, 170, 288);
    doc.addPage();
    doc.setFontSize(18);
    doc.text('Table of Contents', 14, 20);
    doc.setFontSize(11);
    sorted.forEach((entry, i) => {
      const pageNo = i + 3;
      const title = entry.title || 'Untitled Experiment';
      doc.text(`${i + 1}. ${title} (${entry.saltName})`, 14, 34 + i * 8);
      doc.text(String(pageNo), 190, 34 + i * 8, { align: 'right' });
    });
    doc.text(`Page 2 / ${totalPages}`, 170, 288);
    sorted.forEach((entry, index) => {
      doc.addPage();
      addEntryPage(doc, entry, index + 3, totalPages, logoUrl);
    });
    try {
      await savePdf(doc, `Lab_Notebook_Report_${fileSafeDate(new Date().toISOString())}.pdf`);
    } catch (error) {
      console.error(error);
      pushToast('❌ Failed to export PDF', 'error');
    }
  };

  const stats = useMemo(() => {
    const total = entries.length;
    const counts = entries.reduce((acc, entry) => {
      acc[entry.formula] = (acc[entry.formula] || 0) + 1;
      return acc;
    }, {});
    const most = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return { total, mostSalt: most ? `${most[0]} x ${most[1]}` : '-', lastDate: total ? formatDateTime(sortedEntries[0].createdAt) : '-' };
  }, [entries, sortedEntries]);

  // ── Mobile tab state: 'list' | 'editor' ──────────────────────────────────
  const [mobileTab, setMobileTab] = useState('list');

  // When an entry is selected on mobile, auto-switch to editor tab
  const selectEntry = (id) => {
    setSelectedId(id);
    setMobileTab('editor');
  };

  if (!entries.length) {
    return (
      <div className="flex-1 p-4 md:p-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-xl font-bold text-slate-100">
              {profile?.name ? `${profile.name}'s Lab Notebook` : 'My Lab Notebook'}
            </h1>
            <div className="flex gap-2 w-full sm:w-auto">
              <button onClick={createNew} className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-brand-accent text-slate-900 font-semibold flex items-center justify-center gap-2 text-sm"><Plus className="w-4 h-4" />New Entry</button>
              <button disabled className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-sky-500/30 text-sky-200 font-semibold opacity-60 cursor-not-allowed text-sm">Export All as PDF</button>
            </div>
          </div>
          <div className="min-h-[60vh] rounded-2xl border border-brand-border bg-brand-panel flex flex-col items-center justify-center text-center p-8">
            <BookOpen className="w-14 h-14 text-brand-accent/40 mb-3" />
            <p className="text-slate-200 font-semibold mb-1">No experiments recorded yet. Go to the Lab and start experimenting!</p>
            <Link to="/lab" className="text-brand-accent hover:underline mt-2">Go to Lab →</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">

      {/* ── Top header ─────────────────────────────────────────────────────── */}
      <div className="px-4 pt-4 pb-2 md:px-6 md:pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <h1 className="text-xl font-bold text-slate-100">
          {profile?.name ? `${profile.name}'s Lab Notebook` : 'My Lab Notebook'}
        </h1>
        <div className="flex gap-2 w-full sm:w-auto">
          <button onClick={createNew} className="flex-1 sm:flex-none px-3 py-2 rounded-lg bg-brand-accent text-slate-900 font-semibold flex items-center justify-center gap-2 text-sm">
            <Plus className="w-4 h-4" />New Entry
          </button>
          <button onClick={exportAllPdf} className="flex-1 sm:flex-none px-3 py-2 rounded-lg bg-sky-500 text-slate-900 font-semibold flex items-center justify-center gap-2 text-sm">
            <Download className="w-4 h-4" />Export PDF
          </button>
        </div>
      </div>

      {/* ── Mobile tab switcher (hidden on lg+) ────────────────────────────── */}
      <div className="lg:hidden flex shrink-0 mx-4 mb-2 rounded-xl bg-brand-panel border border-brand-border p-1 gap-1">
        <button
          type="button"
          onClick={() => setMobileTab('list')}
          className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${mobileTab === 'list' ? 'bg-brand-accent text-slate-900 shadow' : 'text-slate-400 hover:text-slate-200'}`}
        >
          📋 Experiments ({filteredEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('editor')}
          className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${mobileTab === 'editor' ? 'bg-brand-accent text-slate-900 shadow' : 'text-slate-400 hover:text-slate-200'}`}
        >
          ✏️ Editor
        </button>
      </div>

      {/* ── Main content area ──────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 px-4 pb-4 md:px-6 md:pb-6">

        {/* Desktop: side-by-side grid */}
        <div className="hidden lg:grid lg:grid-cols-[320px_1fr] gap-4 h-full">

          {/* Sidebar */}
          <aside className="rounded-2xl border border-brand-border bg-brand-panel p-4 flex flex-col min-h-0 overflow-hidden">
            <div className="grid grid-cols-3 gap-1.5 text-xs mb-3">
              <div className="bg-brand-panel-light/20 rounded-lg p-2 text-center">
                <div className="text-slate-400">Total</div>
                <div className="text-slate-100 font-bold text-base">{stats.total}</div>
              </div>
              <div className="bg-brand-panel-light/20 rounded-lg p-2 text-center col-span-2">
                <div className="text-slate-400">Most tested</div>
                <div className="text-slate-100 font-semibold truncate">{stats.mostSalt}</div>
              </div>
            </div>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title or salt..." className="mb-3 w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2 text-sm text-slate-100 focus:border-brand-accent/50 focus:outline-none" />
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-2 pr-1">
              {filteredEntries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} isSelected={selectedId === entry.id} onClick={() => selectEntry(entry.id)} onDelete={() => deleteEntry(entry.id)} />
              ))}
            </div>
          </aside>

          {/* Editor */}
          {selectedEntry && (
            <EditorPanel
              selectedEntry={selectedEntry}
              saveState={saveState}
              onSave={manualSave}
              onDuplicate={duplicateEntry}
              onExport={() => exportSinglePdf(selectedEntry)}
              onUpdate={updateSelectedEntry}
            />
          )}
        </div>

        {/* Mobile: tab panels */}
        <div className="lg:hidden h-full flex flex-col">

          {/* LIST tab */}
          {mobileTab === 'list' && (
            <div className="flex-1 flex flex-col min-h-0 rounded-2xl border border-brand-border bg-brand-panel p-4 overflow-hidden">
              {/* Stats row */}
              <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                <div className="bg-brand-panel-light/20 rounded-lg p-2 text-center">
                  <div className="text-slate-400">Total</div>
                  <div className="text-slate-100 font-bold text-lg">{stats.total}</div>
                </div>
                <div className="bg-brand-panel-light/20 rounded-lg p-2 text-center col-span-2">
                  <div className="text-slate-400">Last</div>
                  <div className="text-slate-100 font-semibold truncate text-[11px]">{stats.lastDate}</div>
                </div>
              </div>
              {/* Search */}
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title or salt..."
                className="mb-3 w-full rounded-lg bg-brand-bg border border-brand-border px-3 py-2.5 text-sm text-slate-100 focus:border-brand-accent/50 focus:outline-none"
              />
              {/* Scrollable list — takes all remaining space */}
              <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-2 pr-1">
                {filteredEntries.map((entry) => (
                  <EntryCard key={entry.id} entry={entry} isSelected={selectedId === entry.id} onClick={() => selectEntry(entry.id)} onDelete={() => deleteEntry(entry.id)} />
                ))}
              </div>
            </div>
          )}

          {/* EDITOR tab */}
          {mobileTab === 'editor' && (
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              {selectedEntry ? (
                <EditorPanel
                  selectedEntry={selectedEntry}
                  saveState={saveState}
                  onSave={manualSave}
                  onDuplicate={duplicateEntry}
                  onExport={() => exportSinglePdf(selectedEntry)}
                  onUpdate={updateSelectedEntry}
                  onBackToList={() => setMobileTab('list')}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-16 text-slate-400">
                  <BookOpen className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">Select an experiment from the list</p>
                  <button onClick={() => setMobileTab('list')} className="mt-3 text-brand-accent text-sm underline">← Go to List</button>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

/* ── Reusable entry card ───────────────────────────────────────────────────── */
function EntryCard({ entry, isSelected, onClick, onDelete }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      className={`w-full cursor-pointer text-left p-3 rounded-xl border transition-all ${
        isSelected
          ? 'border-brand-accent bg-brand-accent/10 shadow-[0_0_0_1px_rgba(59,130,246,0.25)]'
          : 'border-brand-border bg-brand-panel-light/10 hover:border-slate-500 hover:bg-brand-panel-light/20'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-100 font-semibold leading-snug truncate">{entry.title || 'Untitled Experiment'}</p>
          <p className="text-xs text-slate-400 mt-0.5 truncate">{entry.saltName} <span className="text-slate-500">({entry.formula})</span></p>
          <p className="text-[11px] text-slate-500 mt-0.5">{formatDateTime(entry.createdAt)}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
          <span
            className="w-3 h-3 rounded-full border border-white/20 shrink-0"
            style={{ backgroundColor: entry.flameHex }}
          />
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-1 rounded text-red-400/50 hover:text-red-300 hover:bg-red-500/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Reusable editor panel ─────────────────────────────────────────────────── */
function EditorPanel({ selectedEntry, saveState, onSave, onDuplicate, onExport, onUpdate, onBackToList }) {
  return (
    <section className="rounded-2xl border border-brand-border bg-brand-panel p-4 space-y-4">
      {/* Back button (mobile only) */}
      {onBackToList && (
        <button
          type="button"
          onClick={onBackToList}
          className="lg:hidden flex items-center gap-1.5 text-sm text-brand-accent hover:text-blue-300 transition-colors mb-1"
        >
          ← Back to List
        </button>
      )}

      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-400 italic">
          {saveState === 'saving' ? '⏳ Saving...' : saveState === 'unsaved' ? '● Unsaved changes' : '✓ Saved'}
        </span>
        <div className="flex flex-wrap gap-2">
          <button onClick={onSave} className="px-3 py-1.5 rounded-lg border border-brand-border text-slate-200 text-xs flex items-center gap-1.5 hover:bg-slate-900/5 transition-colors">
            <Save className="w-3.5 h-3.5" />Save
          </button>
          <button onClick={onDuplicate} className="px-3 py-1.5 rounded-lg border border-brand-border text-slate-200 text-xs flex items-center gap-1.5 hover:bg-slate-900/5 transition-colors">
            <Copy className="w-3.5 h-3.5" />Duplicate
          </button>
          <button onClick={onExport} className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-900 text-xs flex items-center gap-1.5 hover:bg-sky-400 transition-colors">
            <Download className="w-3.5 h-3.5" />Export PDF
          </button>
        </div>
      </div>

      {/* Title */}
      <label className="block space-y-1.5">
        <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Experiment Title</span>
        <input
          value={selectedEntry.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="w-full rounded-xl bg-brand-bg border border-brand-border px-3 py-2.5 text-sm text-slate-100 focus:border-brand-accent/50 focus:outline-none"
        />
      </label>

      {/* Meta grid — 2 cols always on mobile */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        {[
          ['Date & Time', formatDateTime(selectedEntry.createdAt)],
          ['Salt Name', selectedEntry.saltName],
          ['Formula', selectedEntry.formula],
          ['Metal Ion', selectedEntry.metalIon],
          ['Gas Flow', `${selectedEntry.gasFlow}%`],
          ['Air Flow', `${selectedEntry.airFlow}%`],
          ['Flame Size', selectedEntry.flameSize],
          ['Flame Type', selectedEntry.flameType],
        ].map(([label, val]) => (
          <div key={label} className="rounded-lg border border-brand-border bg-brand-bg p-2.5">
            <div className="text-slate-400 mb-0.5">{label}</div>
            <div className="text-slate-100 font-medium truncate">{val}</div>
          </div>
        ))}
        <div className="col-span-2 rounded-lg border border-brand-border bg-brand-bg p-2.5 flex items-center gap-2">
          <div className="text-slate-400 text-xs">Flame Color</div>
          <span className="w-4 h-4 rounded-full border border-white/20 shrink-0" style={{ backgroundColor: selectedEntry.flameHex }} />
          <span className="text-slate-100 font-medium text-xs">{selectedEntry.flameColorName}</span>
        </div>
      </div>

      {/* Notes */}
      <TextAreaField label="Observation Notes" value={selectedEntry.observationNotes} onChange={(e) => onUpdate({ observationNotes: e.target.value })} />
      <TextAreaField label="Hypothesis" value={selectedEntry.hypothesis} onChange={(e) => onUpdate({ hypothesis: e.target.value })} />
      <TextAreaField label="Conclusion" value={selectedEntry.conclusion} onChange={(e) => onUpdate({ conclusion: e.target.value })} />

      {/* Sketch */}
      <div className="space-y-1.5">
        <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Diagram Sketch</span>
        <SketchCanvas value={selectedEntry.diagramDataUrl} onChange={(dataUrl) => onUpdate({ diagramDataUrl: dataUrl })} />
      </div>
    </section>
  );
}

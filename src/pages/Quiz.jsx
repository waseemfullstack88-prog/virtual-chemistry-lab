import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBeforeUnload } from 'react-router-dom';
import { Clock3, Trophy } from 'lucide-react';
import { salts } from '../data/salts';
import { emissionSpectraByIon } from '../data/emissionSpectra';
import MiniFlameQuizPreview from '../components/MiniFlameQuizPreview';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/common/ToastProvider';
import { saveQuizScore, subscribeLeaderboard } from '../services/firestoreService';

const QUIZ_MODES = {
  quick: { label: 'Quick Fire', totalQuestions: 5, timePerQuestion: 10 },
  standard: { label: 'Standard', totalQuestions: 10, timePerQuestion: 15 },
  expert: { label: 'Expert', totalQuestions: 15, timePerQuestion: 20 },
};

const QUESTION_TYPES = {
  colorToIon: 'Flame Color -> Identify Metal Ion',
  ionToColor: 'Metal Ion -> Predict Flame Color',
  mixed: 'Mixed',
};

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

const getGrade = (percent) => {
  if (percent >= 90) return 'A';
  if (percent >= 80) return 'B';
  if (percent >= 70) return 'C';
  if (percent >= 60) return 'D';
  return 'F';
};

const getPerformanceMessage = (percent) => {
  if (percent === 100) return '🏆 Perfect Score! You are a Flame Test Master!';
  if (percent >= 80) return '🌟 Excellent! Almost there!';
  if (percent >= 60) return '👍 Good effort! Keep practicing!';
  return '🔬 Keep experimenting! Practice makes perfect!';
};

const hexToHue = (hex) => {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  const r = ((bigint >> 16) & 255) / 255;
  const g = ((bigint >> 8) & 255) / 255;
  const b = (bigint & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return Math.round(h * 60 < 0 ? h * 60 + 360 : h * 60);
};

const hueDistance = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

const lineExplanation = (salt) => {
  const spectrum = emissionSpectraByIon[salt.metalIon];
  if (!spectrum) {
    return `${salt.name} (${salt.metalIon}) emits its characteristic ${salt.flameColor.toLowerCase()} flame because excited electrons release specific wavelengths of visible light.`;
  }
  return `${salt.name} (${salt.metalIon}) has strong emission near ${spectrum.dominantWavelength} nm, producing the characteristic ${spectrum.dominantColorName.toLowerCase()} flame.`;
};

function pickDistractorsByColor(correctSalt, pool, count) {
  const targetHue = hexToHue(correctSalt.hexCode);
  const candidates = pool
    .filter((s) => s.id !== correctSalt.id)
    .map((s) => ({ salt: s, score: hueDistance(targetHue, hexToHue(s.hexCode)) }))
    .sort((a, b) => a.score - b.score)
    .map((x) => x.salt);
  return candidates.slice(0, count);
}

function pickDistractorsByIon(correctSalt, pool, count) {
  const sameTone = pickDistractorsByColor(correctSalt, pool, pool.length);
  return sameTone.slice(0, count);
}

function SpectrumMini({ ion }) {
  const canvasRef = useRef(null);
  const lines = useMemo(() => emissionSpectraByIon[ion]?.lines ?? [], [ion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, '#7c3aed');
    gradient.addColorStop(0.16, '#2563eb');
    gradient.addColorStop(0.32, '#06b6d4');
    gradient.addColorStop(0.5, '#22c55e');
    gradient.addColorStop(0.66, '#eab308');
    gradient.addColorStop(0.82, '#f97316');
    gradient.addColorStop(1, '#ef4444');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    lines.slice(0, 3).forEach((line) => {
      const x = ((line.wavelength - 380) / 320) * width;
      ctx.strokeStyle = line.hex;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = line.hex;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    });
  }, [lines]);

  return <canvas ref={canvasRef} className="h-20 w-full rounded-xl border border-white/10 bg-slate-900" />;
}

function buildQuestions(modeKey, questionTypeKey) {
  const mode = QUIZ_MODES[modeKey];
  const total = mode.totalQuestions;
  const types = [];
  if (questionTypeKey === 'mixed') {
    const base = modeKey === 'expert' ? ['A', 'B', 'C'] : ['A', 'B'];
    for (let i = 0; i < total; i++) types.push(base[i % base.length]);
  } else {
    const mapped = questionTypeKey === 'colorToIon' ? 'A' : 'B';
    for (let i = 0; i < total; i++) types.push(mapped);
    if (modeKey === 'expert' && questionTypeKey !== 'colorToIon' && questionTypeKey !== 'ionToColor') {
      types[0] = 'C';
    }
  }

  const shuffledSalts = shuffle(salts);
  const questions = [];
  const used = new Set();

  // With only a handful of default salts, a fixed question type can run out of
  // unique salt+type combinations before `total` is reached. Without an escape
  // hatch the loop below would spin forever, so once we've failed to find a
  // fresh combination `maxStaleAttempts` times in a row, allow a repeat.
  const maxStaleAttempts = shuffledSalts.length * 4 + 10;
  let saltIndex = 0;
  let staleAttempts = 0;

  while (questions.length < total) {
    const salt = shuffledSalts[saltIndex % shuffledSalts.length];
    const type = types[questions.length];
    saltIndex += 1;

    let questionSalt = salt;
    if (type === 'C') {
      const eligible = salts.filter((s) => emissionSpectraByIon[s.metalIon]);
      questionSalt = eligible.find((s) => s.id === salt.id) ?? eligible[0];
      if (!questionSalt) continue;
    }

    const signature = `${questionSalt.id}-${type}`;
    if (used.has(signature) && staleAttempts < maxStaleAttempts) {
      staleAttempts += 1;
      continue;
    }
    staleAttempts = 0;
    used.add(signature);
    const questionId = `${signature}-${questions.length}`;

    if (type === 'A') {
      const distractors = pickDistractorsByColor(questionSalt, salts, 3);
      const options = shuffle([
        { value: questionSalt.metalIon, label: questionSalt.metalIon, isCorrect: true },
        ...distractors.map((d) => ({ value: d.metalIon, label: d.metalIon, isCorrect: false })),
      ]);
      questions.push({
        id: questionId,
        type,
        prompt: 'Which metal ion produces this flame color?',
        salt: questionSalt,
        options,
        explanation: lineExplanation(questionSalt),
      });
    } else if (type === 'B') {
      const distractors = pickDistractorsByIon(questionSalt, salts, 3);
      const options = shuffle([
        {
          value: questionSalt.flameColor,
          label: questionSalt.flameColor,
          colorHex: questionSalt.hexCode,
          isCorrect: true,
        },
        ...distractors.map((d) => ({
          value: d.flameColor,
          label: d.flameColor,
          colorHex: d.hexCode,
          isCorrect: false,
        })),
      ]);
      questions.push({
        id: questionId,
        type,
        prompt: 'What color flame does this metal ion produce?',
        salt: questionSalt,
        options,
        explanation: lineExplanation(questionSalt),
      });
    } else {
      const eligible = salts.filter((s) => emissionSpectraByIon[s.metalIon]);
      const distractors = pickDistractorsByIon(questionSalt, eligible, 3);
      const options = shuffle([
        { value: questionSalt.metalIon, label: questionSalt.metalIon, isCorrect: true },
        ...distractors.map((d) => ({ value: d.metalIon, label: d.metalIon, isCorrect: false })),
      ]);
      questions.push({
        id: questionId,
        type: 'C',
        prompt: 'Which metal ion produced this emission spectrum?',
        salt: questionSalt,
        options,
        explanation: lineExplanation(questionSalt),
      });
    }
  }

  return shuffle(questions);
}

export default function Quiz() {
  const { user, profile, refreshProfileStats } = useAuth();
  const { pushToast } = useToast();
  const [mode, setMode] = useState('standard');
  const [questionType, setQuestionType] = useState('mixed');

  const [phase, setPhase] = useState('setup'); // setup | active | result
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [quizStartTs, setQuizStartTs] = useState(null);
  const [quizEndTs, setQuizEndTs] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardTab, setLeaderboardTab] = useState('quick');
  useEffect(() => {
    const loadingTimer = setTimeout(() => setLeaderboardLoading(true), 0);
    const unsub = subscribeLeaderboard(
      leaderboardTab,
      (rows) => {
        setLeaderboard(rows);
        setLeaderboardLoading(false);
      },
      (error) => {
        console.error(error);
        setLeaderboardLoading(false);
      }
    );
    return () => {
      clearTimeout(loadingTimer);
      unsub();
    };
  }, [leaderboardTab]);


  const currentQuestion = questions[currentIndex];
  const total = questions.length;
  const modeConfig = QUIZ_MODES[mode];
  const progress = total > 0 ? (currentIndex / total) * 100 : 0;
  const isMidQuiz = phase === 'active';

  useBeforeUnload((event) => {
    if (!isMidQuiz) return;
    event.preventDefault();
    event.returnValue = '';
  });

  useEffect(() => {
    if (phase !== 'active' || showFeedback) return undefined;
    if (timeLeft <= 0) {
      const expireTimer = setTimeout(() => {
        setSelectedAnswer(null);
        setShowFeedback(true);
        setAnswers((prev) => [
          ...prev,
          {
            questionId: currentQuestion.id,
            question: currentQuestion.prompt,
            studentAnswer: 'No answer (time up)',
            correctAnswer: currentQuestion.options.find((o) => o.isCorrect)?.label,
            correct: false,
          },
        ]);
      }, 0);
      return () => clearTimeout(expireTimer);
    }
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [phase, showFeedback, timeLeft, currentQuestion]);

  useEffect(() => {
    if (!showFeedback) return undefined;
    const t = setTimeout(() => {
      const next = currentIndex + 1;
      if (next >= questions.length) {
        const finalCorrect = answers.filter((a) => a.correct).length;
        const finalTotal = answers.length;
        const finalStudentName = profile?.name || user?.displayName || 'Student';
        const entry = {
          studentName: finalStudentName,
          name: finalStudentName,
          score: finalCorrect,
          total: finalTotal,
          mode,
          timeTaken: quizStartTs ? Math.max(0, Math.round((Date.now() - quizStartTs) / 1000)) : 0,
          percent: finalTotal ? Math.round((finalCorrect / finalTotal) * 100) : 0,
          percentage: finalTotal ? Math.round((finalCorrect / finalTotal) * 100) : 0,
        };
        saveQuizScore(user.uid, entry, profile?.institution || '')
          .then(() => {
            pushToast('✅ Quiz score saved');
            refreshProfileStats();
          })
          .catch((error) => {
            console.error(error);
            pushToast('❌ Failed to save — please check your connection', 'error');
          });
        setPhase('result');
        setQuizEndTs(Date.now());
      } else {
        setCurrentIndex(next);
        setSelectedAnswer(null);
        setShowFeedback(false);
        setTimeLeft(modeConfig.timePerQuestion);
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [showFeedback, currentIndex, questions.length, modeConfig.timePerQuestion, answers, mode, user, profile, pushToast, quizStartTs, refreshProfileStats]);

  const startQuiz = () => {
    const generated = buildQuestions(mode, questionType);
    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setShowFeedback(false);
    setCorrectCount(0);
    setAnswers([]);
    setTimeLeft(QUIZ_MODES[mode].timePerQuestion);
    setQuizStartTs(Date.now());
    setQuizEndTs(null);
    setPhase('active');
  };

  const handleAnswer = (option) => {
    if (showFeedback) return;
    setSelectedAnswer(option.value);
    setShowFeedback(true);
    if (option.isCorrect) setCorrectCount((v) => v + 1);
    setAnswers((prev) => [
      ...prev,
      {
        questionId: currentQuestion.id,
        question: currentQuestion.prompt,
        studentAnswer: option.label,
        correctAnswer: currentQuestion.options.find((o) => o.isCorrect)?.label,
        correct: option.isCorrect,
      },
    ]);
  };

  const results = useMemo(() => {
    const percent = total ? Math.round((correctCount / total) * 100) : 0;
    const elapsedSec = quizStartTs && quizEndTs ? Math.round((quizEndTs - quizStartTs) / 1000) : 0;
    return {
      percent,
      grade: getGrade(percent),
      message: getPerformanceMessage(percent),
      elapsedSec,
    };
  }, [correctCount, total, quizStartTs, quizEndTs]);

  return (
    <div className="flex-1 p-4 md:p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6">
        <section className="bg-brand-panel border border-brand-border rounded-2xl overflow-hidden">
          <div className="h-2 bg-slate-800">
            <div className="h-full bg-brand-accent transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>

          {phase === 'setup' && (
            <div className="p-6 md:p-8 space-y-7">
              <div>
                <h2 className="text-2xl font-bold text-slate-100">Choose Your Quiz Mode</h2>
                <p className="text-slate-400 text-sm mt-1">Set your challenge level and question type before starting.</p>
              </div>

              <div className="grid md:grid-cols-3 gap-3">
                {Object.entries(QUIZ_MODES).map(([key, m]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    className={`text-left rounded-xl border p-4 transition-all ${
                      mode === key ? 'border-brand-accent bg-brand-accent/10' : 'border-brand-border bg-brand-panel-light/20 hover:border-slate-600'
                    }`}
                  >
                    <p className="font-semibold text-slate-100">{m.label}</p>
                    <p className="text-xs text-slate-400">{m.totalQuestions} questions</p>
                    <p className="text-xs text-slate-500">{m.timePerQuestion} sec each</p>
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Question Type</p>
                <div className="grid md:grid-cols-3 gap-3">
                  {Object.entries(QUESTION_TYPES).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setQuestionType(key)}
                      className={`rounded-xl border p-3 text-sm transition-all ${
                        questionType === key ? 'border-brand-accent bg-brand-accent/10 text-brand-accent' : 'border-brand-border text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={startQuiz}
                className="px-6 py-3 rounded-xl bg-brand-accent text-slate-900 font-bold hover:bg-brand-accent-hover disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Start Quiz
              </button>
            </div>
          )}

          {phase === 'active' && currentQuestion && (
            <div className="p-5 md:p-6 space-y-5">
              <header className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-bold text-slate-100">Quiz & Assessment</h2>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-slate-300 font-semibold">Score: {correctCount}</span>
                    <span className="text-slate-400">
                      Q {currentIndex + 1}/{total}
                    </span>
                    <span className="flex items-center gap-1 text-amber-300">
                      <Clock3 className="w-4 h-4" /> {timeLeft}s
                    </span>
                  </div>
                </div>
                <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-1000 linear"
                    style={{ width: `${(timeLeft / modeConfig.timePerQuestion) * 100}%` }}
                  />
                </div>
              </header>

              <div className="rounded-2xl border border-slate-700 bg-brand-panel-light/30 p-5 space-y-4">
                {currentQuestion.type === 'A' && <MiniFlameQuizPreview flameColor={currentQuestion.salt.hexCode} />}
                {currentQuestion.type === 'B' && (
                  <div className="h-36 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center">
                    <p className="text-5xl font-bold text-slate-100">{currentQuestion.salt.metalIon}</p>
                  </div>
                )}
                {currentQuestion.type === 'C' && <SpectrumMini ion={currentQuestion.salt.metalIon} />}

                <p className="text-lg font-semibold text-slate-100">{currentQuestion.prompt}</p>
              </div>

              <div className="grid grid-cols-2 gap-3" role="group" aria-label="Answer options">
                {currentQuestion.options.map((option, idx) => {
                  const isSelected = selectedAnswer === option.value;
                  const isCorrect = option.isCorrect;
                  const showCorrect = showFeedback && isCorrect;
                  const showWrong = showFeedback && isSelected && !isCorrect;
                  const baseClass = showCorrect
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200 animate-pulse'
                    : showWrong
                      ? 'border-red-500 bg-red-500/15 text-red-200'
                      : 'border-brand-border bg-brand-panel-light/15 text-slate-200 hover:border-slate-500';
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={showFeedback}
                      onClick={() => handleAnswer(option)}
                      aria-label={`Option ${idx + 1}: ${option.label}`}
                      aria-pressed={isSelected}
                      className={`rounded-xl border p-3 text-left transition-all ${baseClass}`}
                    >
                      <span className="flex items-center gap-2">
                        {option.colorHex && (
                          <span
                            className="inline-block w-3 h-3 rounded-full border border-white/30"
                            style={{ backgroundColor: option.colorHex }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-medium">{option.label}</span>
                        {showCorrect && <span className="ml-auto" aria-label="Correct answer">✅</span>}
                        {showWrong && <span className="ml-auto" aria-label="Incorrect answer">❌</span>}
                      </span>
                    </button>
                  );
                })}
              </div>

              {showFeedback && (
                <p className="text-sm text-slate-300 bg-brand-bg/60 border border-brand-border rounded-lg p-3">
                  {currentQuestion.explanation}
                </p>
              )}
            </div>
          )}

          {phase === 'result' && (
            <div className="p-5 md:p-6 space-y-5">
              <h2 className="text-2xl font-bold text-slate-100">Results</h2>
              <div className="rounded-2xl border border-brand-border bg-brand-panel-light/20 p-5 space-y-2">
                <p className="text-slate-100 font-semibold text-lg">
                  Score: {correctCount} out of {total}
                </p>
                <p className="text-slate-300">
                  {results.percent}% ({results.grade}) • Time: {results.elapsedSec}s
                </p>
                <p className="text-brand-accent font-semibold">{results.message}</p>
              </div>

              <div className="rounded-xl border border-brand-border overflow-hidden">
                {/* Mobile: stacked cards for readability */}
                <div className="md:hidden divide-y divide-brand-border">
                  {answers.map((a, idx) => (
                    <div key={a.questionId + idx} className="p-3 space-y-1.5 text-xs text-slate-300">
                      <p className="text-slate-100 font-semibold">Q{idx + 1}. {a.question}</p>
                      <p><span className="text-slate-500">Your answer:</span> {a.studentAnswer}</p>
                      <p><span className="text-slate-500">Correct answer:</span> {a.correctAnswer}</p>
                      <p className={a.correct ? 'text-emerald-300' : 'text-red-300'}>
                        {a.correct ? '✅ Correct' : '❌ Incorrect'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop/tablet: grid table */}
                <div className="hidden md:block">
                  <div className="grid grid-cols-4 text-xs uppercase tracking-wide bg-slate-900/70 text-slate-400 p-2">
                    <span>Question</span>
                    <span>Your answer</span>
                    <span>Correct answer</span>
                    <span>Status</span>
                  </div>
                  {answers.map((a, idx) => (
                    <div key={a.questionId + idx} className="grid grid-cols-4 text-xs text-slate-300 p-2 border-t border-brand-border">
                      <span>{idx + 1}. {a.question}</span>
                      <span>{a.studentAnswer}</span>
                      <span>{a.correctAnswer}</span>
                      <span>{a.correct ? '✅' : '❌'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="px-4 py-2 rounded-xl bg-brand-accent text-slate-900 font-semibold hover:bg-brand-accent-hover"
                >
                  Try Again
                </button>
                <Link
                  to="/lab"
                  className="px-4 py-2 rounded-xl border border-brand-border text-slate-200 hover:bg-slate-900/5"
                >
                  Go to Lab
                </Link>
              </div>
            </div>
          )}
        </section>

        <aside className="bg-brand-panel border border-brand-border rounded-2xl p-4 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-brand-accent" />
            <h3 className="font-semibold text-slate-100">Leaderboard</h3>
          </div>
          <div className="flex gap-1 rounded-lg bg-brand-bg p-1">
            {Object.keys(QUIZ_MODES).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setLeaderboardTab(tab)}
                className={`flex-1 text-xs py-1.5 rounded-md ${leaderboardTab === tab ? 'bg-brand-accent text-slate-900 font-semibold' : 'text-slate-400'}`}
              >
                {QUIZ_MODES[tab].label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {leaderboardLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="rounded-lg border border-brand-border bg-brand-panel-light/15 p-2 h-14 animate-pulse" />
              ))
            ) : leaderboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-brand-border bg-brand-panel-light/15 p-2 text-xs text-slate-300 transition-all duration-300"
                >
                  <p className="font-semibold text-slate-100">
                    #{idx + 1} {entry.studentName || entry.name}
                  </p>
                  <p>{entry.score}/{entry.total} ({entry.percentage ?? entry.percent}%) • {QUIZ_MODES[entry.mode].label}</p>
                  <p className="text-slate-500">{entry.institution || 'N/A'}</p>
                </div>
              ))
            }
            {!leaderboardLoading && leaderboard.length === 0 && (
              <p className="text-xs text-slate-500">No scores yet for this mode.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

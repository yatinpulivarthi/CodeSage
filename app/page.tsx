"use client";

import Editor from "@monaco-editor/react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

type Tab = "explanation" | "complexity" | "refactors";
type Mode = "explain" | "complexity" | "refactor";
type Analysis = { summary: string; lineByLine: { lines: string; explanation: string }[]; timeComplexity: string; spaceComplexity: string; complexityReasoning: string; refactoredCode: string; refactorNotes: string[] };
type HistoryItem = { id: string; language: string; code: string; analysis: Analysis; createdAt: string };

const starterCode = `// QuickSort: divide, sort, and combine
function quickSort(values) {
  if (values.length <= 1) return values;

  const pivot = values[Math.floor(values.length / 2)];
  const lower = values.filter((value) => value < pivot);
  const equal = values.filter((value) => value === pivot);
  const higher = values.filter((value) => value > pivot);

  return [...quickSort(lower), ...equal, ...quickSort(higher)];
}

console.log(quickSort([34, 7, 23, 32, 5, 62]));`;

const samples: Record<string, string> = {
  JavaScript: starterCode,
  Python: `def quick_sort(values):
    if len(values) <= 1:
        return values
    pivot = values[len(values) // 2]
    return (quick_sort([x for x in values if x < pivot]) +
            [x for x in values if x == pivot] +
            quick_sort([x for x in values if x > pivot]))

print(quick_sort([34, 7, 23, 32, 5, 62]))`,
  TypeScript: starterCode.replace("function quickSort(values)", "function quickSort(values: number[]): number[]"),
  "C++": "// Add your C++ code here",
  Java: "// Add your Java code here",
  Rust: "// Add your Rust code here",
  Go: "// Add your Go code here",
};
const monacoLanguages: Record<string, string> = { JavaScript: "javascript", Python: "python", TypeScript: "typescript", "C++": "cpp", Java: "java", Rust: "rust", Go: "go" };
const tabs: { id: Tab; label: string }[] = [{ id: "explanation", label: "Explanation" }, { id: "complexity", label: "Complexity" }, { id: "refactors", label: "Refactor" }];

export default function Home() {
  const [language, setLanguage] = useState("JavaScript");
  const [code, setCode] = useState(starterCode);
  const [tab, setTab] = useState<Tab>("explanation");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analyzedCode, setAnalyzedCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [minimap, setMinimap] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [error, setError] = useState("");
  const [openLine, setOpenLine] = useState<number | null>(0);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [accessPassword, setAccessPassword] = useState("");
  const [signInError, setSignInError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" }).then((response) => response.json()).then((data) => setSignedIn(data.authenticated === true)).catch(() => { setSignedIn(false); setSignInError("Could not check sign-in status."); });
    // Browser storage is only available after the first client render.
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setApiKey(localStorage.getItem("codesage-api-key") ?? "");
      const stored = JSON.parse(localStorage.getItem("codesage-history") ?? "[]");
      if (Array.isArray(stored)) setHistory(stored.slice(0, 5));
    } catch { console.warn("Could not read saved settings or analysis history."); }
  }, []);

  const signIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSigningIn(true); setSignInError("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: accessPassword }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      setAccessPassword(""); setSignedIn(true);
    } catch (cause) { setSignInError(cause instanceof Error ? cause.message : "Could not sign in."); }
    finally { setSigningIn(false); }
  };

  const toast = (message: string) => { setError(message); window.setTimeout(() => setError(""), 4200); };
  const changeLanguage = (next: string) => { setLanguage(next); setCode(samples[next]); setAnalysis(null); };
  const copy = async (text: string, label: string) => { try { await navigator.clipboard.writeText(text); toast(`${label} copied to clipboard.`); } catch { toast("Clipboard access was unavailable."); } };
  const saveKey = () => { try { localStorage.setItem("codesage-api-key", apiKey.trim()); setSettingsOpen(false); toast(apiKey.trim() ? "API key saved locally." : "Saved without an API key."); } catch { toast("Could not save settings in this browser."); } };

  const analyze = async (mode: Mode) => {
    if (!code.trim()) { toast("Enter code before requesting an analysis."); return; }
    if (!apiKey.trim()) { toast("Add your own OpenAI API key in Settings before analyzing code."); setSettingsOpen(true); return; }
    setLoading(true); setError("");
    setTab(mode === "refactor" ? "refactors" : mode === "complexity" ? "complexity" : "explanation");
    try {
      const response = await fetch("/api/explain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, language, mode, userApiKey: apiKey || undefined }) });
      const payload = await response.json() as Analysis & { error?: string; code?: string };
      if (!response.ok) { if (payload.code === "AUTH_REQUIRED") setSignedIn(false); throw new Error(payload.error ?? "Analysis failed."); }
      setAnalysis(payload); setAnalyzedCode(code); setOpenLine(0);
      const item: HistoryItem = { id: crypto.randomUUID(), language, code, analysis: payload, createdAt: new Date().toLocaleString() };
      const nextHistory = [item, ...history].slice(0, 5);
      setHistory(nextHistory);
      try { localStorage.setItem("codesage-history", JSON.stringify(nextHistory)); } catch { toast("Analysis succeeded, but history could not be saved."); }
    } catch (cause) { toast(cause instanceof Error ? cause.message : "Analysis failed."); }
    finally { setLoading(false); }
  };

  const exportMarkdown = () => {
    if (!analysis) { toast("Run an analysis before exporting."); return; }
    const markdown = `# CodeSage analysis\n\n## Summary\n${analysis.summary}\n\n## Line-by-line explanation\n${analysis.lineByLine.map((item) => `- **Lines ${item.lines}:** ${item.explanation}`).join("\n")}\n\n## Complexity\n- Time: ${analysis.timeComplexity}\n- Space: ${analysis.spaceComplexity}\n\n${analysis.complexityReasoning}\n\n## Refactor notes\n${analysis.refactorNotes.map((note) => `- ${note}`).join("\n")}\n\n## Refactored code\n\`\`\`${monacoLanguages[language]}\n${analysis.refactoredCode}\n\`\`\``;
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    const link = document.createElement("a"); link.href = url; link.download = "codesage-analysis.md"; link.click(); URL.revokeObjectURL(url);
  };

  if (!signedIn) return <main className="grid min-h-screen place-items-center bg-[#0f172a] p-4 text-slate-200"><form onSubmit={signIn} className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-7 shadow-xl"><h1 className="text-2xl font-semibold text-white">CodeSage</h1><p className="mt-2 text-sm text-slate-400">Enter the access password to use this workspace.</p><label htmlFor="access-password" className="mt-6 block text-sm font-medium">Access password</label><input id="access-password" type="password" autoComplete="current-password" value={accessPassword} onChange={(event) => setAccessPassword(event.target.value)} required maxLength={512} className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2.5 outline-none focus:border-indigo-400" />{signInError && <p role="alert" className="mt-3 text-sm text-rose-300">{signInError}</p>}<button disabled={signingIn || signedIn === null} className="mt-5 w-full rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{signedIn === null ? "Checking session…" : signingIn ? "Signing in…" : "Sign in"}</button></form></main>;
  return <main className="min-h-screen bg-[#0f172a] text-slate-200">
    <header className="flex h-[70px] items-center justify-between border-b border-slate-700/60 bg-slate-900/80 px-4 backdrop-blur-md sm:px-8"><div><h1 className="text-xl font-semibold text-white">CodeSage <span aria-hidden>🧙‍♂️</span></h1><p className="hidden text-xs text-slate-400 sm:block">Understand code, clearly</p></div><div className="flex items-center gap-2"><select aria-label="Analysis history" onChange={(e) => { const item = history.find((entry) => entry.id === e.target.value); if (item) { setLanguage(item.language); setCode(item.code); setAnalyzedCode(item.code); setAnalysis(item.analysis); } }} defaultValue="" className="max-w-28 rounded-lg border border-slate-600 bg-slate-800 px-2 py-2 text-xs text-slate-200 sm:max-w-none"><option value="" disabled>History ({history.length})</option>{history.map((item) => <option key={item.id} value={item.id}>{item.language} · {item.createdAt}</option>)}</select><button onClick={exportMarkdown} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">Export</button><button onClick={() => setSettingsOpen(true)} className="rounded-lg bg-indigo-500 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-400">Settings</button><button onClick={async () => { try { const response = await fetch("/api/auth", { method: "DELETE" }); if (!response.ok) throw new Error("Sign out failed."); setSignedIn(false); } catch { toast("Could not sign out."); } }} className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-700">Sign out</button></div></header>
    <div role="note" className="border-b border-indigo-400/30 bg-indigo-400/10 px-4 py-3 text-sm text-indigo-100 sm:px-8">Use your own OpenAI API key in Settings. Your OpenAI account is responsible for API usage charges; ChatGPT subscriptions and API billing are separate.</div>
    <section className="grid min-h-[calc(100vh-70px)] grid-cols-1 xl:grid-cols-2">
      <section className="panel-grid border-b border-slate-700/60 p-4 lg:p-6 xl:border-b-0 xl:border-r"><div className="mx-auto flex h-full max-w-4xl flex-col"><div className="mb-4"><p className="text-xs font-semibold uppercase tracking-[.16em] text-indigo-300">Workspace</p><h2 className="mt-1 text-xl font-semibold text-white">Code editor</h2></div><div className="mb-3 flex flex-wrap gap-2"><select value={language} onChange={(e) => changeLanguage(e.target.value)} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm"><option>JavaScript</option><option>Python</option><option>TypeScript</option><option>C++</option><option>Java</option><option>Rust</option><option>Go</option></select><button onClick={() => setCode(samples[language])} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">Sample Code</button><span className="flex-1"/><button onClick={() => analyze("explain")} disabled={loading} className="rounded-lg bg-indigo-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">Explain Code</button><button onClick={() => analyze("complexity")} disabled={loading} className="rounded-lg border border-indigo-400/50 px-3 py-2 text-sm font-semibold text-indigo-200 disabled:opacity-60">Analyze Complexity</button><button onClick={() => analyze("refactor")} disabled={loading} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-semibold disabled:opacity-60">Refactor</button></div><div className="relative min-h-[460px] flex-1 overflow-hidden rounded-xl border border-slate-700 bg-[#111827]"><div className="absolute right-3 top-3 z-[2] flex gap-2"><button onClick={() => setMinimap(!minimap)} className="rounded-md border border-slate-600 bg-slate-800/95 px-2 py-1.5 text-xs">{minimap ? "Hide map" : "Show map"}</button><button onClick={() => copy(code, "Code")} className="rounded-md border border-slate-600 bg-slate-800/95 px-2 py-1.5 text-xs">Copy Code</button><button onClick={() => setCode("")} className="rounded-md border border-slate-600 bg-slate-800/95 px-2 py-1.5 text-xs">Clear</button></div><Editor height="100%" theme="vs-dark" language={monacoLanguages[language]} value={code} onChange={(value) => setCode(value ?? "")} options={{ lineNumbers: "on", minimap: { enabled: minimap }, automaticLayout: true, autoClosingBrackets: "always", autoClosingQuotes: "always", wordWrap: "on", wordWrapColumn: 100, scrollBeyondLastLine: false, fontSize: 14, padding: { top: 18, bottom: 18 } }} /></div></div></section>
      <aside className="bg-slate-900/40 p-4 lg:p-6"><div className="mx-auto max-w-3xl"><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-300">Code intelligence</p><h2 className="mt-1 text-xl font-semibold text-white">Analysis & explanation</h2><div className="mt-5 flex rounded-xl border border-slate-700 bg-slate-950/40 p-1">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${tab === item.id ? "bg-indigo-500 text-white shadow" : "text-slate-400 hover:text-white"}`}>{item.label}</button>)}</div><AnimatePresence mode="wait"><motion.div key={loading ? "loading" : tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .18 }} className="mt-5 rounded-xl border border-slate-700 bg-slate-800/55 p-5">{loading ? <Loading /> : !analysis ? <Empty /> : tab === "explanation" ? <Explanation analysis={analysis} openLine={openLine} setOpenLine={setOpenLine} /> : tab === "complexity" ? <Complexity analysis={analysis} /> : <Refactor analysis={analysis} original={analyzedCode} onCopy={() => copy(analysis.refactoredCode, "Refactored code")} />}</motion.div></AnimatePresence></div></aside>
    </section>
    <AnimatePresence>{error && <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="fixed bottom-5 right-5 z-20 max-w-sm rounded-xl border border-rose-400/40 bg-slate-900 px-4 py-3 text-sm text-rose-100 shadow-2xl">{error}</motion.div>}</AnimatePresence>
    {settingsOpen && <div className="fixed inset-0 z-10 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm"><div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6"><div className="flex justify-between"><div><h2 className="text-lg font-semibold text-white">API key settings</h2><p className="mt-1 text-sm text-slate-400">Stored only in this browser&apos;s local storage.</p></div><button onClick={() => setSettingsOpen(false)}>×</button></div><label className="mt-5 block text-sm">OpenAI API key<input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" placeholder="sk-..." className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2.5 outline-none focus:border-indigo-400" /></label><p className="mt-3 text-xs leading-5 text-slate-500">Use your own OpenAI API key. Your OpenAI account is responsible for API usage charges. Your key is stored in this browser and sent to this server for each analysis; anyone with script access to this browser or server could access it.</p><div className="mt-5 flex justify-end gap-2"><button onClick={() => setSettingsOpen(false)} className="px-3 py-2 text-sm">Cancel</button><button onClick={saveKey} className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white">Save key</button></div></div></div>}
  </main>;
}

function Loading() { return <div className="space-y-4"><p className="text-sm font-medium text-indigo-200">CodeSage is thinking…</p>{["w-5/6", "w-full", "w-3/4", "w-11/12"].map((width) => <div key={width} className={`h-4 ${width} animate-pulse rounded bg-indigo-400/20`} />)}</div> }
function Empty() { return <div className="py-12 text-center"><p className="text-lg font-medium text-slate-200">Your analysis will appear here</p><p className="mt-2 text-sm text-slate-400">Choose an action above to explain, measure, or improve your code.</p></div> }
function Explanation({ analysis, openLine, setOpenLine }: { analysis: Analysis; openLine: number | null; setOpenLine: (index: number | null) => void }) { return <><h3 className="font-semibold text-white">{analysis.summary}</h3><div className="mt-4 space-y-2">{analysis.lineByLine.map((item, index) => <div key={`${item.lines}-${index}`} className="overflow-hidden rounded-lg border border-slate-700"><button onClick={() => setOpenLine(openLine === index ? null : index)} className="flex w-full justify-between px-3.5 py-3 text-left text-sm font-medium text-indigo-200">Lines {item.lines}<span>{openLine === index ? "−" : "+"}</span></button><AnimatePresence>{openLine === index && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="border-t border-slate-700 px-3.5 py-3 text-sm leading-6 text-slate-300">{item.explanation}</motion.p>}</AnimatePresence></div>)}</div></> }
function Complexity({ analysis }: { analysis: Analysis }) { return <><h3 className="font-semibold text-white">Complexity at a glance</h3><div className="mt-4 grid gap-3 sm:grid-cols-2"><Badge title="Time" value={analysis.timeComplexity} color="emerald"/><Badge title="Space" value={analysis.spaceComplexity} color="amber"/></div><div className="mt-4 rounded-lg border border-slate-700 bg-slate-900/60 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Why</p><p className="mt-2 text-sm leading-6 text-slate-300">{analysis.complexityReasoning}</p></div></> }
function Badge({ title, value, color }: { title: string; value: string; color: "emerald" | "amber" }) { return <div className={`rounded-lg border p-4 ${color === "emerald" ? "border-emerald-400/30 bg-emerald-400/10" : "border-amber-400/30 bg-amber-400/10"}`}><p className="text-xs uppercase tracking-wider text-slate-400">{title}</p><p className={`mt-1 text-2xl font-bold ${color === "emerald" ? "text-emerald-300" : "text-amber-300"}`}>{value}</p></div> }
function Refactor({ analysis, original, onCopy }: { analysis: Analysis; original: string; onCopy: () => void }) { return <><div className="flex items-center justify-between"><h3 className="font-semibold text-white">Suggested refactor</h3><button onClick={onCopy} className="rounded-md border border-slate-600 px-2.5 py-1.5 text-xs hover:bg-slate-700">Copy Refactored Code</button></div><div className="mt-4 grid gap-3 lg:grid-cols-2"><CodeBlock title="Original" code={original}/><CodeBlock title="Optimized" code={analysis.refactoredCode}/></div><ul className="mt-4 space-y-2 text-sm text-slate-300">{analysis.refactorNotes.map((note) => <li key={note}>✦ {note}</li>)}</ul></> }
function CodeBlock({ title, code }: { title: string; code: string }) { return <div className="overflow-auto rounded-lg border border-slate-700 bg-slate-950/70"><p className="border-b border-slate-700 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</p><pre className="max-h-72 p-3 text-xs leading-5 text-slate-300">{code}</pre></div> }

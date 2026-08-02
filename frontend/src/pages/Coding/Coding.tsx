import React, { useState, useEffect, useCallback } from "react";
import Editor from "@monaco-editor/react";
import api from "../../services/api";
import { Cpu, Code2, AlertTriangle, Play, Sparkles, AlertCircle, Shuffle, Loader2 } from "lucide-react";

interface CodingProblem {
  id: string;
  title: string;
  difficulty: string;
  description: string;
  constraints: string[];
  starterCode: Record<string, string>;
  functionName?: string | null;
  testCases?: { input: any[]; expected: any }[] | null;
}

export const Coding: React.FC = () => {
  const [language, setLanguage] = useState("python");
  const [activeLeftTab, setActiveLeftTab] = useState<"desc" | "tests">("desc");
  const [activeRightTab, setActiveRightTab] = useState<"code" | "review">("code");

  const [problem, setProblem] = useState<CodingProblem | null>(null);
  const [problemLoading, setProblemLoading] = useState(true);
  const [problemError, setProblemError] = useState<string | null>(null);
  const [code, setCode] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<any | null>(null);
  const [testDetails, setTestDetails] = useState<{ pass: boolean; input: string; expected: string; actual: string }[] | null>(null);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [testRunning, setTestRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadNewProblem = useCallback(async (excludeId?: string) => {
    setProblemLoading(true);
    setProblemError(null);
    setReview(null);
    setTestDetails(null);
    setTestNotice(null);
    setActiveRightTab("code");
    try {
      const res = await api.get("/coding/problems/random", {
        params: excludeId ? { exclude_id: excludeId } : {},
      });
      const newProblem: CodingProblem = res.data;
      setProblem(newProblem);
      setCode(newProblem.starterCode[language] || newProblem.starterCode["python"] || "");
    } catch (err: any) {
      console.error("Failed to fetch a coding problem", err);
      setProblemError(err?.response?.data?.detail || "Could not load a coding problem from the server.");
    } finally {
      setProblemLoading(false);
    }
  }, [language]);

  useEffect(() => {
    loadNewProblem();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNextQuestion = () => {
    loadNewProblem(problem?.id);
  };

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    if (problem) {
      setCode(problem.starterCode[lang] || `// Starter code not available for ${lang} on this problem.`);
    }
  };

  const runTestCases = () => {
    if (!problem) return;

    if (language !== "javascript") {
      setTestDetails(null);
      setTestNotice(
        `Live execution is currently only available for JavaScript (it runs safely in your own browser). Running ${language} requires a sandboxed server-side runner, which this project doesn't have yet -- use 'Trigger AI Review' for feedback on ${language} code instead.`
      );
      return;
    }

    if (!problem.functionName || !problem.testCases || problem.testCases.length === 0) {
      setTestDetails(null);
      setTestNotice("This problem doesn't have automated test cases yet. Use 'Trigger AI Review' for feedback instead.");
      return;
    }

    setTestNotice(null);
    setTestRunning(true);
    setTestDetails(null);

    // Runs entirely inside a Web Worker in the browser -- never touches the
    // server, so there's no remote-code-execution risk. A hard timeout
    // guards against infinite loops in the submitted code.
    const workerSource = `
      self.onmessage = function (e) {
        const { code, functionName, testCases } = e.data;
        const results = [];
        try {
          const scope = {};
          const factory = new Function(code + "\\n;return typeof " + functionName + " !== 'undefined' ? " + functionName + " : undefined;");
          const fn = factory.call(scope);
          if (typeof fn !== "function") {
            self.postMessage({ error: "Could not find a function named '" + functionName + "' in your code." });
            return;
          }
          for (const tc of testCases) {
            try {
              const actual = fn(...tc.input);
              const pass = JSON.stringify(actual) === JSON.stringify(tc.expected);
              results.push({ pass, input: JSON.stringify(tc.input), expected: JSON.stringify(tc.expected), actual: JSON.stringify(actual) });
            } catch (err) {
              results.push({ pass: false, input: JSON.stringify(tc.input), expected: JSON.stringify(tc.expected), actual: "Error: " + err.message });
            }
          }
          self.postMessage({ results });
        } catch (err) {
          self.postMessage({ error: "Failed to run your code: " + err.message });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const worker = new Worker(URL.createObjectURL(blob));

    const timeoutId = setTimeout(() => {
      worker.terminate();
      setTestRunning(false);
      setTestNotice("Your code took too long to run (possible infinite loop) and was stopped after 4 seconds.");
    }, 4000);

    worker.onmessage = (e) => {
      clearTimeout(timeoutId);
      worker.terminate();
      setTestRunning(false);
      if (e.data.error) {
        setTestNotice(e.data.error);
        setTestDetails(null);
      } else {
        setTestDetails(e.data.results);
      }
    };

    worker.onerror = (e) => {
      clearTimeout(timeoutId);
      worker.terminate();
      setTestRunning(false);
      setTestNotice(`Your code has a syntax error: ${e.message}`);
      setTestDetails(null);
    };

    worker.postMessage({
      code,
      functionName: problem.functionName,
      testCases: problem.testCases,
    });
  };

  const handleReviewSubmit = async () => {
    if (!problem) return;
    setLoading(true);
    setActiveRightTab("review");
    setErrorMsg(null);

    try {
      const response = await api.post("/coding/review", {
        code_snippet: code,
        language: language,
        problem_statement: problem.description,
        problem_id: problem.id,
        problem_title: problem.title,
      });
      setReview(response.data);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.response?.data?.detail || "Failed to analyze code snippet. Please try again in a moment.");
      setReview(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-dark-800">
        <div>
          <h1 className="text-2xl font-bold text-white">Coding Assessment Arena</h1>
          <p className="text-xs text-slate-500">Live code workspace integrated with Monaco Editor console and AI Review pipelines.</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleNextQuestion}
            disabled={problemLoading}
            className="flex items-center gap-1.5 bg-dark-900 border border-dark-800 hover:bg-dark-800 text-slate-300 hover:text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {problemLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Shuffle className="w-3.5 h-3.5" />}
            New Question
          </button>
          {/* Language selector */}
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Language</label>
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-dark-900 border border-dark-800 text-slate-300 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand-500 cursor-pointer"
            >
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="cpp">C++</option>
              <option value="java">Java</option>
            </select>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-3 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {problemError && (
        <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-3 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{problemError}</span>
        </div>
      )}

      {/* Main Workspace split columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">

        {/* LEFT COLUMN: Problem description & Test Cases */}
        <div className="glass-card rounded-xl flex flex-col min-h-[550px]">
          {/* Tabs header */}
          <div className="flex border-b border-dark-800 bg-dark-900/30 rounded-t-xl overflow-hidden">
            <button
              onClick={() => setActiveLeftTab("desc")}
              className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeLeftTab === "desc"
                  ? "bg-dark-850 border-b-2 border-b-brand-500 text-slate-200"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Description
            </button>
            <button
              onClick={() => setActiveLeftTab("tests")}
              className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeLeftTab === "tests"
                  ? "bg-dark-850 border-b-2 border-b-brand-500 text-slate-200"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Test Cases Runner
            </button>
          </div>

          {/* Panel content area */}
          <div className="p-6 flex-1 flex flex-col justify-between overflow-y-auto max-h-[500px]">
            {problemLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin" />
                <p className="text-xs">Loading a coding problem...</p>
              </div>
            ) : !problem ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-500 text-center">
                <AlertCircle className="w-6 h-6" />
                <p className="text-xs">Couldn't load a problem. Try "New Question" again.</p>
              </div>
            ) : activeLeftTab === "desc" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-md font-bold text-slate-200">{problem.title}</h2>
                  <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/15 font-semibold px-2 py-0.5 rounded uppercase">
                    {problem.difficulty}
                  </span>
                </div>

                <pre className="font-sans text-xs text-slate-400 whitespace-pre-wrap leading-relaxed">
                  {problem.description}
                </pre>

                <div className="space-y-2 border-t border-dark-800/40 pt-4">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Constraints</span>
                  <ul className="list-disc pl-4 text-slate-500 space-y-1 text-xs">
                    {problem.constraints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              // Test Cases Runner Tab
              <div className="space-y-5 flex-grow flex flex-col justify-between h-full">
                <div className="space-y-4">
                  {problem.functionName && problem.testCases && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Sample Test Cases</span>
                      <ul className="space-y-1.5">
                        {problem.testCases.map((tc, i) => (
                          <li key={i} className="text-[11px] font-mono text-slate-500 bg-dark-900 border border-dark-800 rounded p-2">
                            input: {JSON.stringify(tc.input)} → expected: {JSON.stringify(tc.expected)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {testNotice && (
                    <div className="w-full bg-amber-950/20 border border-amber-500/15 rounded p-3 text-[11px] text-amber-300 whitespace-pre-wrap">
                      {testNotice}
                    </div>
                  )}

                  {testDetails && (
                    <div className="space-y-2 pt-2">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                        Result: {testDetails.filter((t) => t.pass).length} / {testDetails.length} passed
                      </span>
                      {testDetails.map((t, i) => (
                        <div
                          key={i}
                          className={`text-[11px] font-mono rounded p-2.5 border ${
                            t.pass
                              ? "bg-emerald-500/5 border-emerald-500/15 text-emerald-400"
                              : "bg-rose-500/5 border-rose-500/15 text-rose-400"
                          }`}
                        >
                          <p className="font-semibold">{t.pass ? "✓ Passed" : "✗ Failed"} — input: {t.input}</p>
                          <p className="text-slate-500 mt-0.5">expected: {t.expected} | got: {t.actual}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={runTestCases}
                  disabled={testRunning}
                  className="w-full bg-dark-900 border border-dark-800 hover:bg-dark-800 text-slate-300 hover:text-white text-xs font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 mt-4 cursor-pointer disabled:opacity-50"
                >
                  {testRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  Run Custom Tests
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Monaco Editor & AI Assessment Feedback */}
        <div className="glass-card rounded-xl flex flex-col min-h-[550px] overflow-hidden">
          {/* Tabs header */}
          <div className="flex border-b border-dark-800 bg-dark-900/30">
            <button
              onClick={() => setActiveRightTab("code")}
              className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeRightTab === "code"
                  ? "bg-dark-850 border-b-2 border-b-brand-500 text-slate-200"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              Code Console
            </button>
            <button
              onClick={() => setActiveRightTab("review")}
              className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                activeRightTab === "review"
                  ? "bg-dark-850 border-b-2 border-b-brand-500 text-slate-200"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              AI Assessment Report
            </button>
          </div>

          {/* Panel content area */}
          <div className="flex-1 flex flex-col justify-between">
            {activeRightTab === "code" ? (
              <div className="flex-1 flex flex-col justify-between">
                {/* Monaco Editor Component */}
                <div className="flex-grow min-h-[360px] border-b border-dark-800">
                  <Editor
                    height="100%"
                    language={language}
                    theme="vs-dark"
                    value={code}
                    onChange={(val) => setCode(val || "")}
                    options={{
                      fontSize: 12,
                      minimap: { enabled: false },
                      automaticLayout: true,
                      padding: { top: 12, bottom: 12 }
                    }}
                  />
                </div>

                {/* Action button */}
                <div className="p-4 bg-dark-900/30 flex items-center justify-end gap-3">
                  <button
                    onClick={handleReviewSubmit}
                    disabled={loading || !code || !problem}
                    className="flex items-center gap-1.5 btn-primary text-xs font-semibold py-2 px-4 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Trigger AI Review
                  </button>
                </div>
              </div>
            ) : (
              // AI Code Assessment results tab
              <div className="p-6 flex-1 flex flex-col justify-between overflow-y-auto max-h-[480px]">
                {loading ? (
                  <div className="flex flex-col items-center justify-center flex-grow py-20 space-y-4">
                    <div className="relative w-12 h-12 rounded-full border-2 border-dark-800 border-t-brand-500 animate-spin flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-brand-400" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-semibold text-slate-200">Evaluating Code Layout</p>
                      <p className="text-[10px] text-slate-500 mt-1">Gemini AI is assessing Big-O and edge-case execution...</p>
                    </div>
                  </div>
                ) : !review ? (
                  <div className="flex flex-col items-center justify-center flex-grow py-20 text-center space-y-3">
                    <Code2 className="w-10 h-10 text-slate-700" />
                    <p className="text-xs font-semibold text-slate-400">Review Queue Empty</p>
                    <p className="text-[11px] text-slate-600 max-w-[200px]">Click 'Trigger AI Review' in the Code Console to review performance metrics.</p>
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    {review.isFallback && (
                      <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg p-2.5 text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>This is a fallback result -- the AI service didn't respond (check GEMINI_API_KEY / quota on the backend). It is not a real analysis of your code.</span>
                      </div>
                    )}
                    {/* Complexity boxes */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-dark-900 border border-dark-800 rounded-lg p-3">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase">Time Complexity</span>
                        <p className="font-semibold text-brand-400 mt-1">{review.timeComplexity}</p>
                      </div>
                      <div className="bg-dark-900 border border-dark-800 rounded-lg p-3">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase">Space Complexity</span>
                        <p className="font-semibold text-brand-400 mt-1">{review.spaceComplexity}</p>
                      </div>
                    </div>

                    {/* Bugs alerts */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase">Identified Bugs / Safety Gaps</span>
                      <ul className="space-y-1.5">
                        {review.bugs.map((b: string, i: number) => (
                          <li key={i} className="flex gap-2 text-rose-400 bg-rose-500/5 border border-rose-500/10 p-2.5 rounded">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Edge cases checklists */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase">Untested Boundary Scenarios</span>
                      <ul className="space-y-1.5">
                        {review.edgeCases.map((e: string, i: number) => (
                          <li key={i} className="flex gap-2 text-amber-400 bg-amber-500/5 border border-amber-500/10 p-2.5 rounded">
                            <Cpu className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{e}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Refactored source code output */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase">Refactored Optimized Snippet</span>
                      <pre className="w-full bg-dark-950 border border-dark-800 rounded p-3 font-mono text-[11px] text-emerald-400 overflow-x-auto">
                        {review.optimizedCode}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
export default Coding;

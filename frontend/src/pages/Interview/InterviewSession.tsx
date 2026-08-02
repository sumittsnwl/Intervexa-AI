import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../../services/api";
import { 
  Mic, 
  MicOff, 
  ChevronRight, 
  ArrowLeft, 
  Keyboard, 
  Volume2, 
  RefreshCw,
  Clock,
  Sparkles,
  Timer,
  AlertCircle
} from "lucide-react";

// Web Speech API interface mapping for TypeScript compilation
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export const InterviewSession: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Load configured params from Setup navigation routing state
  const config = location.state || {
    interview_id: "mock-interview-id-12345",
    questions: [],
    company: "Standard Tech",
    role: "Software Developer",
    difficulty: "medium"
  };

  const stateQuestions = config.questions || [];
  const [questions] = useState<any[]>(
    stateQuestions.length > 0
      ? stateQuestions
      : [
          { id: "mock-q-1", text: "Could you describe React's virtual DOM reconciliation process and how keys optimize it?" },
          { id: "mock-q-2", text: "How do you design a database schema for an application with a highly read-heavy ratio?" },
          { id: "mock-q-3", text: "Explain what concurrent rendering in React means and how it improves UI responsiveness." },
          { id: "mock-q-4", text: "What is your approach to indexing optimization and lookup speed profiling in MongoDB Atlas?" }
        ]
  );

  const getQuestionText = (q: any) => {
    if (!q) return "";
    if (typeof q === "string") return q;
    return q.questionText || q.text || q.question || "";
  };

  const [currentIdx, setCurrentIdx] = useState(0);
  const [mode, setMode] = useState<"voice" | "text">("voice");
  
  // Timers tracking MM:SS formats
  const [totalTime, setTotalTime] = useState(0);
  const [questionTime, setQuestionTime] = useState(0);

  // Speech Recognition hook variables
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  // Only a genuine browser-level permission block should stop the person from
  // retrying. Recoverable errors (no-speech, aborted, network hiccups) must
  // NOT permanently disable the mic button -- that was the "stuck after one
  // error" bug.
  const [micPermissionBlocked, setMicPermissionBlocked] = useState(false);
  const errorClearTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Submission load screen handlers
  const [submitting, setSubmitting] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const loaderSteps = [
    "Capturing verbal articulation...",
    "Decoding acoustic phoneme vectors...",
    "Evaluating semantic technical accuracy...",
    "Comparing keywords against company standard profile...",
    "Synthesizing qualitative scoring feedback..."
  ];

  // 1. Core clock timer increment intervals
  useEffect(() => {
    const clock = setInterval(() => {
      setTotalTime((prev) => prev + 1);
      setQuestionTime((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(clock);
  }, []);

  // 2. Initialize Browser Speech Recognition
  useEffect(() => {
    if (!SpeechRecognition) {
      setMicPermissionBlocked(true);
      setRecognitionError(
        "Web Speech API is not supported in this browser. Please use Chrome or Safari for full audio simulations."
      );
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onstart = () => {
      setIsRecording(true);
      setRecognitionError(null);
    };

    rec.onresult = (event: any) => {
      let finalSpeech = "";
      let interimSpeech = "";

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalSpeech += event.results[i][0].transcript;
        } else {
          interimSpeech += event.results[i][0].transcript;
        }
      }

      if (finalSpeech) {
        setTranscript((prev) => (prev ? prev + " " + finalSpeech : finalSpeech));
      }
      setInterimTranscript(interimSpeech);
    };

    rec.onerror = (event: any) => {
      console.error("Speech Recognition error", event.error);
      if (errorClearTimeoutRef.current) clearTimeout(errorClearTimeoutRef.current);

      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicPermissionBlocked(true);
        setRecognitionError("Microphone access blocked. Please enable mic permissions in browser settings.");
      } else {
        // Recoverable errors: no-speech, audio-capture, aborted, network, etc.
        // Don't lock the mic button -- show the message briefly, then clear it
        // so the person can just tap the mic and try again immediately.
        setMicPermissionBlocked(false);
        setRecognitionError(`Voice capture error: ${event.error}. Tap the mic to try again.`);
        errorClearTimeoutRef.current = setTimeout(() => setRecognitionError(null), 4000);
      }
      setIsRecording(false);
    };

    rec.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = rec;

    return () => {
      if (errorClearTimeoutRef.current) clearTimeout(errorClearTimeoutRef.current);
    };
  }, []);

  // 3. Step the loader message labels while submitting
  useEffect(() => {
    let loaderInterval: any;
    if (submitting) {
      loaderInterval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % loaderSteps.length);
      }, 1500);
    }
    return () => clearInterval(loaderInterval);
  }, [submitting]);

  const startRecording = () => {
    if (errorClearTimeoutRef.current) clearTimeout(errorClearTimeoutRef.current);
    setRecognitionError(null);
    if (recognitionRef.current && !isRecording) {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.error("Failed to start recording hook", e);
        // start() throws if called while already running/starting -- recover
        // gracefully instead of leaving the button in a dead state.
        setRecognitionError("Voice capture error: could not start. Tap the mic to try again.");
        errorClearTimeoutRef.current = setTimeout(() => setRecognitionError(null), 4000);
      }
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop();
    }
  };

  const handleRerecord = () => {
    stopRecording();
    setTranscript("");
    setInterimTranscript("");
    // Give browser time to discharge thread before restarting
    setTimeout(() => {
      startRecording();
    }, 200);
  };

  const handleAnswerSubmit = async () => {
    const finalAnswer = (transcript + " " + interimTranscript).trim();
    if (!finalAnswer) return;

    stopRecording();
    setSubmitting(true);
    setLoadingStep(0);
    setErrorMsg(null);

    const interviewId = config.interview_id || "mock-interview-id-12345";
    const activeQuestion = questions[currentIdx];
    const questionId = activeQuestion.id || activeQuestion._id || "mock-question-id";

    try {
      // Direct API call to submit answer to database
      if (interviewId && interviewId !== "mock-interview-id-12345") {
        await api.post(`/interview/${interviewId}/answer`, {
          question_id: questionId,
          user_answer: finalAnswer,
          time_taken: questionTime
        });
      } else {
        // Fallback simulation delay if no interview session was initialized
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }

      setSubmitting(false);
      setTranscript("");
      setInterimTranscript("");
      setQuestionTime(0);

      if (currentIdx < questions.length - 1) {
        setCurrentIdx((prev) => prev + 1);
      } else {
        // Simulation finished, route to performance review dashboard
        navigate("/analytics");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.response?.data?.detail || "Failed to evaluate response. Moving to next question.");
      setSubmitting(false);
      
      // Fallback skip question on API failures to prevent locking interface state
      setTimeout(() => {
        setErrorMsg(null);
        setTranscript("");
        setInterimTranscript("");
        setQuestionTime(0);
        if (currentIdx < questions.length - 1) {
          setCurrentIdx((prev) => prev + 1);
        } else {
          navigate("/analytics");
        }
      }, 3000);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6 relative min-h-[500px]">
      {/* Dynamic Full Screen Loading Overlay while Submitting to AI */}
      {submitting && (
        <div className="absolute inset-0 bg-dark-950/90 backdrop-blur-md flex flex-col items-center justify-center z-50 rounded-2xl p-6">
          <div className="text-center space-y-6 max-w-sm">
            <div className="relative inline-flex mb-2">
              <span className="absolute inline-flex h-16 w-16 rounded-full bg-brand-500/20 animate-ping"></span>
              <div className="relative w-16 h-16 rounded-full border-2 border-dark-800 border-t-brand-500 animate-spin flex items-center justify-center bg-dark-900 shadow-lg">
                <Sparkles className="w-6 h-6 text-brand-400" />
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-100">Analyzing Response</h3>
              <p className="text-xs text-brand-400 font-mono tracking-wide animate-pulse">
                {loaderSteps[loadingStep]}
              </p>
            </div>
            <p className="text-[11px] text-slate-500 leading-normal">
              Gemini AI is rating correctness against industry benchmarks and tailoring next criteria items...
            </p>
          </div>
        </div>
      )}

      {/* Header bar and indicators */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-dark-800">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate("/interview/setup")}
            className="p-2.5 bg-dark-900 border border-dark-800 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-white">Interview Arena</h1>
            <p className="text-xs text-slate-500 capitalize">
              {config.company} • {config.role} ({config.difficulty})
            </p>
          </div>
        </div>

        {/* Dual Timers Widget */}
        <div className="flex items-center gap-4 bg-dark-900 border border-dark-800 px-4 py-2 rounded-lg text-xs font-mono text-slate-300">
          <div className="flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-brand-400" />
            <span className="text-slate-500">Q-Timer:</span>
            <span>{formatTime(questionTime)}</span>
          </div>
          <div className="h-4 w-px bg-dark-800"></div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500">Total:</span>
            <span>{formatTime(totalTime)}</span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-3 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Progress and Question card */}
          <div className="glass-card rounded-xl p-6 relative border-l-4 border-l-brand-500 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold bg-brand-500/10 text-brand-400 px-2 py-0.5 rounded border border-brand-500/15 uppercase tracking-wide">
                Question {currentIdx + 1} of {questions.length}
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                {Math.round(((currentIdx + 1) / questions.length) * 100)}% Complete
              </span>
            </div>
            
            {/* Progress line */}
            <div className="h-1.5 w-full bg-dark-900 rounded-full overflow-hidden">
              <div 
                className="h-full bg-brand-500 transition-all duration-300"
                style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
              ></div>
            </div>

            <h3 className="text-base md:text-lg font-semibold text-slate-200 leading-snug pt-2">
              {getQuestionText(questions[currentIdx])}
            </h3>
          </div>

          {/* Mode Toggle Controls */}
          <div className="flex justify-end items-center gap-2">
            <button
              onClick={() => { stopRecording(); setMode("voice"); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                mode === "voice"
                  ? "bg-brand-600/15 border-brand-500 text-brand-400"
                  : "bg-dark-900 border-dark-800 text-slate-500 hover:text-slate-300"
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Voice Mode
            </button>
            <button
              onClick={() => { stopRecording(); setMode("text"); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                mode === "text"
                  ? "bg-brand-600/15 border-brand-500 text-brand-400"
                  : "bg-dark-900 border-dark-800 text-slate-500 hover:text-slate-300"
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Text Mode
            </button>
          </div>

          {/* Arena Input Module (Voice vs. Text) */}
          <div className="glass-card rounded-xl p-8 min-h-[300px] flex flex-col justify-between">
            {mode === "voice" ? (
              <div className="flex flex-col items-center justify-center flex-1 space-y-6">
                {/* Audio Recording State Indicators */}
                {isRecording ? (
                  <div className="text-center space-y-5">
                    {/* Pulsing sound wave visualization bars */}
                    <div className="flex items-end justify-center gap-1.5 h-12 my-2">
                      {[0.1, 0.4, 0.25, 0.5, 0.15, 0.35, 0.2].map((delay, index) => (
                        <div 
                          key={index} 
                          className="w-1.5 bg-brand-500 rounded-full animate-soundwave"
                          style={{ 
                            height: index % 2 === 0 ? "32px" : "48px",
                            animationDelay: `${delay}s`,
                            transformOrigin: "bottom" 
                          }}
                        ></div>
                      ))}
                    </div>
                    
                    <button
                      onClick={stopRecording}
                      className="bg-brand-600 text-white rounded-full p-5 hover:bg-brand-500 transition-colors shadow-lg hover:shadow-brand-500/10 cursor-pointer"
                    >
                      <Mic className="w-7 h-7" />
                    </button>
                    <p className="text-xs font-semibold text-brand-400 uppercase tracking-widest animate-pulse">Capturing Audio...</p>
                  </div>
                ) : (
                  <div className="text-center space-y-4">
                    <button
                      onClick={startRecording}
                      disabled={micPermissionBlocked}
                      className="bg-dark-900 border border-dark-800 text-slate-500 hover:text-white rounded-full p-6 hover:bg-dark-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <MicOff className="w-8 h-8" />
                    </button>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Microphone Ready</p>
                      <p className="text-slate-500 text-xs">Tap microphone button to start capturing your spoken answer</p>
                    </div>
                  </div>
                )}

                {/* Error warning */}
                {recognitionError && (
                  <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/15 text-rose-400 p-3 rounded-lg text-[11px] max-w-sm">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{recognitionError}</span>
                  </div>
                )}

                {/* Real-time transcribed text review */}
                {(transcript || interimTranscript) && (
                  <div className="w-full space-y-3 pt-6 border-t border-dark-800/40">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                        Real-time Transcript Preview
                      </label>
                      <button
                        onClick={handleRerecord}
                        className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Clear & Restart
                      </button>
                    </div>
                    <div className="w-full min-h-[70px] bg-dark-950/60 border border-dark-800 rounded-lg p-3.5 text-xs text-slate-200 leading-relaxed font-sans">
                      {transcript}
                      <span className="text-brand-400/70 font-semibold">{interimTranscript}</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              // Text mode inputs
              <div className="flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2 flex-1">
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                    Type Your Response
                  </label>
                  <textarea
                    placeholder="Write your explanation or code details here..."
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    className="w-full min-h-[180px] bg-dark-900 border border-dark-800 rounded-lg p-4 text-xs text-slate-200 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            )}

            {/* Answer submission button */}
            {(transcript.trim() || interimTranscript.trim()) && (
              <div className="flex justify-end pt-4 border-t border-dark-800/40 mt-4">
                <button
                  onClick={handleAnswerSubmit}
                  className="flex items-center gap-1.5 btn-primary text-xs font-semibold py-2.5 px-5 rounded-lg cursor-pointer"
                >
                  Submit & Evaluate
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Context sidebar panel */}
        <div className="glass-card rounded-xl p-6 space-y-4 h-fit">
          <h3 className="font-semibold text-slate-100">Instructions</h3>
          <div className="space-y-3.5 text-xs">
            <div className="flex gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0"></div>
              <p className="text-slate-400">Aim for comprehensive, structured explanations. Include time/space complexity or specific libraries used where applicable.</p>
            </div>
            <div className="flex gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0"></div>
              <p className="text-slate-400">In Voice Mode, ensure you are in a quiet room. Speak clearly. The transcriber updates in real-time as you speak.</p>
            </div>
            <div className="flex gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0"></div>
              <p className="text-slate-400">You can toggle to Text Mode if you prefer to write equations or detailed snippets manually.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default InterviewSession;

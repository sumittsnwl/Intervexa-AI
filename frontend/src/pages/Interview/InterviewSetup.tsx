import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import { UserCheck, Sparkles, Building, FileText, ClipboardList, Briefcase, Cpu, AlertTriangle } from "lucide-react";

type SetupTab = "resume" | "jd" | "viva";

export const InterviewSetup: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<SetupTab>("resume");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [jobDescription, setJobDescription] = useState("");
  const [projectDocs, setProjectDocs] = useState("");
  const [projectFile, setProjectFile] = useState<File | null>(null);
  
  // Real database resume tracking states
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [resumeName, setResumeName] = useState<string | null>(null);
  const [fetchingResume, setFetchingResume] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchLatestResume = async () => {
      try {
        const response = await api.get("/resume/latest");
        setResumeId(response.data.id || response.data._id);
        setResumeName(response.data.file_name);
      } catch (err) {
        console.warn("No uploaded CV found yet for this account.");
      } finally {
        setFetchingResume(false);
      }
    };
    fetchLatestResume();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setProjectFile(e.target.files[0]);
    }
  };

  const getOrCreateResumeContext = async () => {
    if (resumeId) return resumeId;
    
    // Sandbox fallback: upload a mock profile file to bypass the database requirements
    const blob = new Blob(["Candidate: Fullstack Developer Profile.\nSkills: React, FastAPI, MongoDB, Python, TypeScript."], { type: "text/plain" });
    const mockFile = new File([blob], "developer_sandbox_profile.txt");
    const formData = new FormData();
    formData.append("file", mockFile);
    
    const response = await api.post("/resume/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data"
      }
    });
    const parsedId = response.data.id || response.data._id;
    setResumeId(parsedId);
    return parsedId;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !role) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      // 1. Resolve resume context
      const activeResumeId = await getOrCreateResumeContext();

      // 2. Call real AI questions generator
      const typeStr = activeTab === "viva" ? "Project Viva" : activeTab === "jd" ? "JD Match" : "Standard CV";
      const payload = {
        resume_id: activeResumeId,
        company: company,
        interview_type: `${typeStr} - ${role}`,
        difficulty: difficulty
      };

      const response = await api.post("/interview/generate", payload);
      
      const interviewObj = response.data.interview;
      const questionsList = response.data.questions;

      // 3. Route to active simulator arena passing the backend objects
      navigate("/interview/session", {
        state: {
          interview_id: interviewObj.id || interviewObj._id,
          questions: questionsList || [],
          company: company,
          role: role,
          difficulty: difficulty
        }
      });
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.response?.data?.detail || "Failed to initialize interview session. Please upload a CV first.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-white">Setup Interview Simulator</h1>
        <p className="text-slate-400">Configure parameters to generate exactly 10 tailored technical and behavioral questions.</p>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-3.5 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Mode Navigation Tabs */}
      <div className="grid grid-cols-3 bg-dark-900 border border-dark-800 p-1.5 rounded-xl text-slate-400 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("resume")}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg transition-all cursor-pointer ${
            activeTab === "resume" ? "bg-dark-800 text-white shadow" : "hover:text-slate-200"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          Standard CV
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("jd")}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg transition-all cursor-pointer ${
            activeTab === "jd" ? "bg-dark-800 text-white shadow" : "hover:text-slate-200"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          JD Match
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("viva")}
          className={`flex items-center justify-center gap-2 py-2.5 rounded-lg transition-all cursor-pointer ${
            activeTab === "viva" ? "bg-dark-800 text-white shadow" : "hover:text-slate-200"
          }`}
        >
          <Cpu className="w-4 h-4" />
          Project Viva
        </button>
      </div>

      <div className="glass-card rounded-xl p-8 shadow-xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Base inputs: Company & Role */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Target Company
              </label>
              <div className="relative">
                <Building className="absolute left-3 top-3.5 w-4.5 h-4.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="e.g. Stripe, Google"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full input-premium pl-10 text-xs"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Target Role
              </label>
              <div className="relative">
                <UserCheck className="absolute left-3 top-3.5 w-4.5 h-4.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="e.g. Senior Frontend Engineer"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full input-premium pl-10 text-xs"
                  required
                />
              </div>
            </div>
          </div>

          {/* Tab-specific configurations */}
          {activeTab === "resume" && (
            <div className="bg-dark-900/40 border border-dark-800 rounded-lg p-4 space-y-2">
              <span className="text-xs font-semibold text-slate-300">Resume Context Selection</span>
              {fetchingResume ? (
                <p className="text-[11px] text-slate-500">Checking uploaded CV files...</p>
              ) : resumeName ? (
                <p className="text-[11px] text-slate-400 leading-normal">
                  Tailoring questions using your active profile: <strong className="text-brand-400">{resumeName}</strong>
                </p>
              ) : (
                <div className="text-[11px] text-slate-400 leading-normal flex flex-col gap-1">
                  <span className="text-amber-400 font-semibold">No uploaded CV detected.</span>
                  <span>We will auto-generate a fallback developer CV to initialize the session. For personal tailoring, please upload your resume in the Resume Analyzer first.</span>
                </div>
              )}
            </div>
          )}

          {activeTab === "jd" && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Paste Job Description (JD)
              </label>
              <textarea
                placeholder="Paste the target job specifications, requirements, and tech stack details to align question prompts..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="w-full min-h-[120px] input-premium text-xs"
                required
              />
            </div>
          )}

          {activeTab === "viva" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Paste Project Description / Documentation
                </label>
                <textarea
                  placeholder="Describe your project architecture, system design constraints, or technical hurdles to viva-test your knowledge..."
                  value={projectDocs}
                  onChange={(e) => setProjectDocs(e.target.value)}
                  className="w-full min-h-[90px] input-premium text-xs"
                />
              </div>

              <div className="relative border border-dashed border-dark-800 rounded-lg p-5 flex flex-col items-center justify-center text-center">
                <FileText className="w-8 h-8 text-slate-500 mb-2" />
                <p className="text-[11px] font-semibold text-slate-300">Or upload Project Docs (Architecture, PDFs)</p>
                <label className="bg-dark-900 border border-dark-800 text-slate-400 px-3 py-1.5 rounded text-[10px] hover:bg-dark-800 mt-2 cursor-pointer">
                  {projectFile ? projectFile.name : "Select File"}
                  <input type="file" className="hidden" accept=".pdf,.txt" onChange={handleFileChange} />
                </label>
              </div>
            </div>
          )}

          {/* Difficulty row */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Difficulty Target
            </label>
            <div className="grid grid-cols-3 gap-3">
              {["easy", "medium", "hard"].map((level) => (
                <button
                  type="button"
                  key={level}
                  onClick={() => setDifficulty(level)}
                  className={`py-2.5 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider border transition-all cursor-pointer ${
                    difficulty === level
                      ? "bg-brand-600/15 border-brand-500 text-brand-400 font-bold"
                      : "bg-dark-900 border-dark-800 text-slate-400 hover:border-dark-700"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !company || !role || (activeTab === "jd" && !jobDescription)}
            className="w-full btn-primary py-3.5 flex items-center justify-center gap-2 mt-4 font-semibold cursor-pointer"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                Analyzing Context & Generating Questions...
              </>
            ) : (
              <>
                <Sparkles className="w-4.5 h-4.5" />
                Initialize Simulation Session
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
export default InterviewSetup;

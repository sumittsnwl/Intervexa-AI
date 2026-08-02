import React, { useState } from "react";
import api from "../../services/api";
import { Upload, FileText, CheckCircle, AlertTriangle } from "lucide-react";

export const ResumeUpload: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [atsScore, setAtsScore] = useState<number>(84);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setSuccess(false);
      setErrorMsg(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setSuccess(false);
      setErrorMsg(null);
    }
  };

  const handleUploadSubmit = async () => {
    if (!file) return;
    setLoading(true);
    setSuccess(false);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await api.post("/resume/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });
      const parsedScore = response.data.structured_data?.atsScore || 80;
      setAtsScore(parsedScore);
      setSuccess(true);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.response?.data?.detail || "Failed to process and analyze resume. Verify the document format.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">Resume Analyzer</h1>
        <p className="text-slate-400 mt-1">Upload your resume to evaluate ATS score and tailor custom interview questions.</p>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-4 text-xs">
          <AlertTriangle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card rounded-xl p-8 space-y-6">
          <div 
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className="border-2 border-dashed border-dark-800 hover:border-brand-500 rounded-xl p-10 flex flex-col items-center justify-center transition-all bg-dark-900/10 cursor-pointer"
          >
            <Upload className="w-12 h-12 text-slate-500 mb-4" />
            <p className="text-sm font-semibold text-slate-300">Drag and drop your resume here</p>
            <p className="text-xs text-slate-500 mt-1.5 mb-4">Accepts PDF or DOCX up to 10MB</p>
            <label className="bg-dark-800 border border-dark-700 text-slate-300 px-4 py-2 rounded-lg text-xs font-semibold hover:bg-dark-700 transition-colors cursor-pointer">
              Choose File
              <input type="file" className="hidden" accept=".pdf,.docx,.doc" onChange={handleFileChange} />
            </label>
          </div>

          {file && (
            <div className="flex items-center justify-between bg-dark-900 border border-dark-800 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <FileText className="w-8 h-8 text-brand-400" />
                <div>
                  <p className="text-xs font-semibold text-slate-200">{file.name}</p>
                  <p className="text-[10px] text-slate-500">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                </div>
              </div>
              <button 
                onClick={handleUploadSubmit}
                disabled={loading}
                className="bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
              >
                {loading ? "Analyzing..." : "Analyze CV"}
              </button>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-3 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 p-4 rounded-xl">
              <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Resume Analyzed Successfully!</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  ATS compatibility compiled at <strong className="text-emerald-300 font-bold">{atsScore}%</strong>. Tailored questions are now available in your Interview setup arena.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="glass-card rounded-xl p-6 space-y-4">
          <h3 className="font-semibold text-slate-100">Parser Specifications</h3>
          <div className="space-y-3.5 text-xs">
            <div className="flex gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0"></div>
              <p className="text-slate-400"><strong className="text-slate-200">Semantic Parsing:</strong> Extracts text blocks, experience timelines, technical stacks, and education parameters.</p>
            </div>
            <div className="flex gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0"></div>
              <p className="text-slate-400"><strong className="text-slate-200">ATS Checking:</strong> Computes compatibility scores relative to standard industry screening rules.</p>
            </div>
            <div className="flex gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0"></div>
              <p className="text-slate-400"><strong className="text-slate-200">Tailoring Hooks:</strong> Indexes extracted keywords to customize generated behavioral questions.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ResumeUpload;

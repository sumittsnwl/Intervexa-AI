import React, { useEffect, useState } from "react";
import { TrendingUp, Clock, Download, CheckCircle, Loader2, Inbox } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend
} from "recharts";
import api from "../../services/api";

interface CriteriaRow {
  name: string;
  technical: number;
  communication: number;
  confidence: number;
}

interface InterviewHistoryRow {
  id: string;
  title: string;
  company: string;
  role: string;
  date: string | null;
  overallScore: number;
  status: string;
}

interface AnalyticsData {
  criteriaBreakdown: CriteriaRow[];
  technicalAvg: number;
  avgAnswerTimeSeconds: number;
}

export const Analytics: React.FC = () => {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [sessions, setSessions] = useState<InterviewHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [analyticsRes, historyRes] = await Promise.all([
          api.get("/interview/analytics"),
          api.get("/interview/history"),
        ]);
        setAnalytics(analyticsRes.data);
        setSessions(historyRes.data);
      } catch (err: any) {
        console.error("Failed to load analytics", err);
        setError(err?.response?.data?.detail || "Could not load your analytics right now.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleDownloadPDF = (interviewId: string) => {
    api
      .get(`/interview/${interviewId}/pdf`, { responseType: "blob" })
      .then((res) => {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `report_${interviewId}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
      })
      .catch((e) => console.error("Failed to download PDF report", e));
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
    } catch {
      return "—";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Analytics Dashboard</h1>
          <p className="text-slate-400 mt-1">Review granular scores, criteria averages, and performance history reports.</p>
        </div>
      </div>

      {loading && (
        <div className="glass-card rounded-xl p-10 flex items-center justify-center text-slate-400 text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading your real performance data...
        </div>
      )}

      {!loading && error && (
        <div className="glass-card rounded-xl p-6 text-rose-400 text-sm">{error}</div>
      )}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Aspect breakdown comparison chart */}
            <div className="glass-card rounded-xl p-6 lg:col-span-2 space-y-6">
              <div>
                <h3 className="font-semibold text-slate-100">Criteria Aspect Breakdown</h3>
                <p className="text-xs text-slate-500">Comparing technical accuracy, communication quality, and confidence scores across your answered question categories</p>
              </div>

              {analytics && analytics.criteriaBreakdown.length > 0 ? (
                <div className="h-72 w-full text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.criteriaBreakdown} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid stroke="#262d3a" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" stroke="#5c708a" tickLine={false} />
                      <YAxis stroke="#5c708a" tickLine={false} domain={[0, 10]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1b1f29",
                          borderColor: "#262d3a",
                          borderRadius: "8px",
                          color: "#fff"
                        }}
                      />
                      <Legend iconType="circle" wrapperStyle={{ paddingTop: "10px" }} />
                      <Bar dataKey="technical" name="Technical Accuracy" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="communication" name="Communication" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="confidence" name="Confidence" fill="#c4b5fd" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-72 w-full flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Inbox className="w-8 h-8" />
                  <p className="text-xs">No answered interview questions yet. Complete an interview to see your breakdown here.</p>
                </div>
              )}
            </div>

            {/* Aggregate Average statistics */}
            <div className="glass-card rounded-xl p-6 space-y-6 h-fit">
              <h3 className="font-semibold text-slate-100">Performance Index</h3>

              <div className="space-y-4">
                <div className="bg-dark-900/60 border border-dark-800 rounded-lg p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-500/10 border border-brand-500/25 rounded text-brand-400">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Technical Avg</p>
                      <p className="text-lg font-bold text-white mt-0.5">{analytics?.technicalAvg ?? 0} <span className="text-xs text-slate-500">/ 10</span></p>
                    </div>
                  </div>
                </div>

                <div className="bg-dark-900/60 border border-dark-800 rounded-lg p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-500/10 border border-brand-500/25 rounded text-brand-400">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Avg Answer Time</p>
                      <p className="text-lg font-bold text-white mt-0.5">{analytics?.avgAnswerTimeSeconds ?? 0}s</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Historical logs table */}
          <div className="glass-card rounded-xl p-6 space-y-4">
            <h3 className="font-semibold text-slate-100">Historical Interview Logs</h3>

            {sessions.length === 0 ? (
              <div className="py-10 flex flex-col items-center justify-center text-slate-500 gap-2">
                <Inbox className="w-8 h-8" />
                <p className="text-xs">No interview sessions yet. Start one from the Interview Setup page.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-dark-800 text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Session Title</th>
                      <th className="py-3 px-4">Target Role</th>
                      <th className="py-3 px-4">Date Completed</th>
                      <th className="py-3 px-4">Overall Score</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Report Card</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((session) => (
                      <tr key={session.id} className="border-b border-dark-900 hover:bg-dark-900/20 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-200">{session.title}</td>
                        <td className="py-3.5 px-4 text-slate-400">{session.role || "—"}</td>
                        <td className="py-3.5 px-4 text-slate-500">{formatDate(session.date)}</td>
                        <td className="py-3.5 px-4 font-semibold text-brand-400">{session.overallScore} / 10</td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-semibold capitalize border ${
                            session.status === "completed"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/15"
                              : "bg-amber-500/10 text-amber-400 border-amber-500/15"
                          }`}>
                            <CheckCircle className="w-3 h-3" />
                            {session.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => handleDownloadPDF(session.id)}
                            disabled={session.status !== "completed"}
                            className="inline-flex items-center gap-1 bg-dark-900 border border-dark-805 hover:bg-brand-600 hover:border-brand-500 text-slate-400 hover:text-white rounded py-1 px-2.5 transition-colors font-semibold shadow cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <Download className="w-3 h-3" />
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
export default Analytics;

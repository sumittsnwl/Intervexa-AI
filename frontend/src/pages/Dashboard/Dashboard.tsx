import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import {
  TrendingUp,
  TrendingDown,
  Award,
  FileCheck,
  Play,
  Upload,
  Terminal,
  Calendar,
  ChevronRight,
  Inbox
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts";

interface ActivityItem {
  type: "resume" | "interview" | "coding";
  title: string;
  subtitle: string;
  score: string;
  date: string;
}

interface DashboardMetrics {
  atsScore: number;
  avgInterviewScore: number;
  totalCompletedInterviews: number;
  atsScoreTrend: number | null;
  interviewScoreTrend: number | null;
  performanceProgression: { name: string; score: number }[];
  recentActivity: ActivityItem[];
}

const ACTIVITY_COLORS: Record<string, string> = {
  resume: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  interview: "text-brand-400 bg-brand-500/10 border-brand-500/20",
  coding: "text-amber-400 bg-amber-500/10 border-amber-500/20",
};

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    atsScore: 0,
    avgInterviewScore: 0.0,
    totalCompletedInterviews: 0,
    atsScoreTrend: null,
    interviewScoreTrend: null,
    performanceProgression: [],
    recentActivity: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      setLoading(true);
      try {
        const response = await api.get("/dashboard");
        setMetrics({
          atsScore: response.data.atsScore ?? 0,
          avgInterviewScore: response.data.avgInterviewScore ?? 0.0,
          totalCompletedInterviews: response.data.totalCompletedInterviews ?? 0,
          atsScoreTrend: response.data.atsScoreTrend ?? null,
          interviewScoreTrend: response.data.interviewScoreTrend ?? null,
          performanceProgression: response.data.performanceProgression ?? [],
          recentActivity: response.data.recentActivity ?? [],
        });
      } catch (error) {
        console.error("Failed to load dashboard metrics:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchMetrics();
  }, []);

  const relativeTime = (iso: string) => {
    try {
      const date = new Date(iso);
      const diffMs = Date.now() - date.getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return "just now";
      if (mins < 60) return `${mins} min${mins > 1 ? "s" : ""} ago`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
      const days = Math.floor(hours / 24);
      return `${days} day${days > 1 ? "s" : ""} ago`;
    } catch {
      return "";
    }
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Greetings Block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Welcome back, {user?.displayName?.split(" ")[0] || "Developer"} 👋
          </h1>
          <p className="text-slate-400 mt-1">
            Here's the summary of your portfolio parsing and dynamic interview sessions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/resume"
            className="flex items-center gap-2 bg-dark-900 hover:bg-dark-800 text-slate-200 border border-dark-800 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
          >
            <Upload className="w-4.5 h-4.5" />
            Upload CV
          </Link>
          <Link
            to="/interview/setup"
            className="flex items-center gap-2 btn-primary px-4 py-2.5 rounded-lg text-sm font-medium"
          >
            <Play className="w-4.5 h-4.5" />
            Start Interview
          </Link>
        </div>
      </div>

      {/* Metrics Row Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* ATS compatibility score */}
        <div className="glass-card rounded-xl p-6 relative overflow-hidden">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">ATS Score (Avg)</span>
              <p className="text-4xl font-extrabold text-white">{metrics.atsScore}%</p>
            </div>
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
              <FileCheck className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs">
            {metrics.atsScoreTrend !== null ? (
              <>
                <span className={`flex items-center gap-0.5 font-semibold ${metrics.atsScoreTrend >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {metrics.atsScoreTrend >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {metrics.atsScoreTrend >= 0 ? "+" : ""}{metrics.atsScoreTrend}%
                </span>
                <span className="text-slate-500">since last uploaded CV</span>
              </>
            ) : (
              <span className="text-slate-600">Upload 2+ resumes to see a trend</span>
            )}
          </div>
        </div>

        {/* Average Interview Score */}
        <div className="glass-card rounded-xl p-6 relative overflow-hidden">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Avg Interview Rating</span>
              <p className="text-4xl font-extrabold text-white">{metrics.avgInterviewScore}<span className="text-sm font-normal text-slate-500"> /10</span></p>
            </div>
            <div className="p-3 bg-brand-500/10 border border-brand-500/20 rounded-xl text-brand-400">
              <Award className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs">
            {metrics.interviewScoreTrend !== null ? (
              <>
                <span className={`flex items-center gap-0.5 font-semibold ${metrics.interviewScoreTrend >= 0 ? "text-brand-400" : "text-rose-400"}`}>
                  {metrics.interviewScoreTrend >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {metrics.interviewScoreTrend >= 0 ? "+" : ""}{metrics.interviewScoreTrend}
                </span>
                <span className="text-slate-500">vs. previous session</span>
              </>
            ) : (
              <span className="text-slate-600">Complete 2+ interviews to see a trend</span>
            )}
          </div>
        </div>

        {/* Total Interviews completed */}
        <div className="glass-card rounded-xl p-6 relative overflow-hidden">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sessions Completed</span>
              <p className="text-4xl font-extrabold text-white">{metrics.totalCompletedInterviews}</p>
            </div>
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
              <Terminal className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs">
            <span className="flex items-center gap-0.5 text-slate-400 font-semibold">
              {metrics.totalCompletedInterviews} Total
            </span>
            <span className="text-slate-500">simulations conducted</span>
          </div>
        </div>
      </div>

      {/* Main content grid: Chart + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Performance progress line chart */}
        <div className="glass-card rounded-xl p-6 lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-lg text-slate-100">Performance Progression</h3>
              <p className="text-xs text-slate-500">Overview of interview feedback rating scores over time</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-dark-900 border border-dark-800 p-1.5 rounded-lg">
              <span className="px-2.5 py-1 rounded bg-dark-800 text-white font-semibold">All Sessions</span>
            </div>
          </div>

          {!loading && metrics.performanceProgression.length === 0 ? (
            <div className="h-72 w-full flex flex-col items-center justify-center text-slate-500 gap-2">
              <Inbox className="w-8 h-8" />
              <p className="text-xs">No completed interviews yet. Finish one to start tracking progress here.</p>
            </div>
          ) : (
            <div className="h-72 w-full text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.performanceProgression} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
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
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#scoreColor)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Recent activity list */}
        <div className="glass-card rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg text-slate-100">Recent Activity</h3>
              <Link to="/analytics" className="text-xs text-brand-400 hover:text-brand-300 font-semibold flex items-center gap-0.5">
                View All
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {!loading && metrics.recentActivity.length === 0 ? (
              <div className="py-10 flex flex-col items-center justify-center text-slate-500 gap-2">
                <Inbox className="w-7 h-7" />
                <p className="text-xs text-center">Nothing here yet. Upload a resume or start an interview to see activity.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {metrics.recentActivity.map((activity, idx) => (
                  <div key={idx} className="flex gap-3.5 p-3 rounded-lg hover:bg-dark-900/40 transition-colors">
                    <div className={`h-fit px-2 py-1 rounded text-xs font-semibold border ${ACTIVITY_COLORS[activity.type] || ACTIVITY_COLORS.resume}`}>
                      {activity.score}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-200 truncate">{activity.title}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{activity.subtitle}</p>
                      <p className="text-[10px] text-slate-600 flex items-center gap-1 mt-1.5">
                        <Calendar className="w-3 h-3" />
                        {relativeTime(activity.date)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-dark-800 pt-5 mt-5">
            <Link
              to="/coding"
              className="w-full flex items-center justify-center gap-2 bg-dark-900 hover:bg-dark-800 border border-dark-800 text-slate-300 hover:text-white font-medium py-2.5 rounded-lg text-sm transition-colors"
            >
              <Terminal className="w-4 h-4 text-slate-500" />
              Launch Coding Review
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;

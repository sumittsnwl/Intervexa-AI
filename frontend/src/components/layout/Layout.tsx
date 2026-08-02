import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { 
  LayoutDashboard, 
  FileText, 
  UserCheck, 
  Code, 
  BarChart3, 
  LogOut, 
  Menu,
  X,
  Sparkles,
  Shield
} from "lucide-react";

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const getInitials = (name: string | null | undefined) => {
    if (!name) return "U";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0][0].toUpperCase();
  };

  const menuItems = [
    { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { name: "Resume Analyzer", path: "/resume", icon: FileText },
    { name: "Interview Setup", path: "/interview/setup", icon: UserCheck },
    { name: "Coding Arena", path: "/coding", icon: Code },
    { name: "Analytics Dashboard", path: "/analytics", icon: BarChart3 },
    ...(user?.role === "admin" ? [{ name: "Admin Panel", path: "/admin", icon: Shield }] : []),
  ];

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-dark-950 text-slate-100 flex">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-dark-900 border-r border-dark-800 p-5 shrink-0 justify-between">
        <div>
          {/* Logo Brand Header */}
          <div className="flex items-center gap-2.5 px-2 py-4 mb-6">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center shadow-md shadow-brand-500/10">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="font-semibold text-lg bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              Intervexa AI
            </span>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                    active 
                      ? "bg-brand-600/15 border border-brand-500/20 text-brand-400 shadow-inner" 
                      : "text-slate-400 hover:bg-dark-800 hover:text-slate-100 border border-transparent"
                  }`}
                >
                  <Icon className={`w-4.5 h-4.5 ${active ? "text-brand-400" : "text-slate-400"}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User profile controls at bottom */}
        <div className="border-t border-dark-800 pt-4 space-y-3">
          <div className="flex items-center gap-3 px-2">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="Avatar" className="w-9 h-9 rounded-full border border-dark-700" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-dark-800 flex items-center justify-center border border-dark-700 text-slate-300 font-semibold text-xs">
                {getInitials(user?.displayName)}
              </div>
            )}
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-slate-200 truncate">{user?.displayName || "Developer Account"}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors border border-transparent"
          >
            <LogOut className="w-4.5 h-4.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header Bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 glass-navbar px-4 flex items-center justify-between z-40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center">
            <Sparkles className="w-4.5 h-4.5 text-white" />
          </div>
          <span className="font-semibold text-md text-white">Intervexa AI</span>
        </div>
        <button 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-1 rounded-md hover:bg-dark-800 text-slate-400 hover:text-white"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Sidebar overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-dark-950/80 backdrop-blur-md z-30 pt-20 px-6 flex flex-col justify-between pb-8">
          <nav className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-4 px-4 py-3.5 rounded-lg text-md font-medium transition-all ${
                    active 
                      ? "bg-brand-600/10 text-brand-400 border border-brand-500/15" 
                      : "text-slate-400 hover:bg-dark-800"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
          
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-t border-dark-800 pt-4">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Avatar" className="w-10 h-10 rounded-full" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-dark-800 flex items-center justify-center border border-dark-700 text-slate-300 font-semibold text-sm">
                  {getInitials(user?.displayName)}
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-slate-200">{user?.displayName || "Developer"}</p>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-md text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Frame */}
      <main className="flex-1 p-6 md:p-8 pt-20 md:pt-8 overflow-y-auto max-h-screen">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};
export default Layout;

import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { Sparkles, Mail, Lock, ShieldAlert, Eye, EyeOff } from "lucide-react";

export const Auth: React.FC = () => {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, loginAsSandboxUser, user } = useAuth();
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [recovering, setRecovering] = useState<boolean>(false);

  // If already authenticated, redirect to workspace dashboard
  React.useEffect(() => {
    if (user) {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all credentials.");
      return;
    }

    setError(null);
    setRecoveryMessage(null);
    setLoading(true);

    try {
      if (isLogin) {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password);
      }
      navigate("/dashboard");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Authentication failed. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError("Please enter your email address to receive recovery instructions.");
      setRecoveryMessage(null);
      return;
    }

    setError(null);
    setRecoveryMessage(null);
    setRecovering(true);

    try {
      const response = await api.post("/auth/forgot-password", {
        email: email.trim(),
      });
      setRecoveryMessage(response.data?.message || "If an account exists, recovery instructions were sent.");
    } catch (err: any) {
      console.error(err);
      setError(err?.response?.data?.detail || "Unable to process password recovery right now.");
    } finally {
      setRecovering(false);
    }
  };

  const handleSandboxLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginAsSandboxUser();
      navigate("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Sandbox login is unavailable.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate("/dashboard");
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Google Authentication was interrupted.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Decorative premium background glows */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-brand-800/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-brand-600/10 blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md z-10 space-y-6">
        {/* Brand Logo and Title */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-tr from-brand-600 to-brand-400 shadow-lg shadow-brand-500/20 mb-2">
            <Sparkles className="w-8 h-8 text-white animate-pulse" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
            Intervexa AI
          </h1>
          <p className="text-sm text-slate-400">
            Real-time AI Resume Parsing & Dynamic Interview Simulations
          </p>
        </div>

        {/* Auth Glassmorphic Card */}
        <div className="glass-card rounded-2xl p-8 shadow-2xl relative">
          <h2 className="text-xl font-semibold text-slate-100 mb-6 text-center">
            {isLogin ? "Sign In to Your Workspace" : "Create Developer Account"}
          </h2>

          {error && (
            <div className="flex items-start gap-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg p-3 text-sm mb-5">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-3.5 w-4.5 h-4.5 text-slate-500" />
                <input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full input-premium pl-10 rounded-lg"
                  disabled={loading}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3.5 w-4.5 h-4.5 text-slate-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full input-premium pl-10 pr-10 rounded-lg"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-3.5 text-slate-500 hover:text-slate-300 transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={loading || recovering}
                className="mt-2 text-sm font-medium text-brand-400 hover:text-brand-300 transition-colors"
              >
                {recovering ? "Sending..." : "Forgot Password?"}
              </button>
              {recoveryMessage && (
                <p className="mt-2 text-xs text-emerald-400">{recoveryMessage}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-3 rounded-lg flex items-center justify-center gap-2 mt-6 text-sm shadow-lg shadow-indigo-500/20 transition-all duration-300"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
              ) : isLogin ? (
                "Sign In"
              ) : (
                "Register"
              )}
            </button>
          </form>

          {/* Social Sign In Divider */}
          <div className="relative flex items-center justify-center my-6">
            <div className="border-t border-dark-800 w-full"></div>
            <span className="absolute bg-[#181a20] px-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Or Connect With
            </span>
          </div>

          {/* Social Google Login Button */}
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-dark-900 border border-dark-800 hover:bg-dark-800 text-slate-300 font-medium py-3 rounded-lg hover:text-white transition-colors duration-200 text-sm shadow-sm"
          >
            {/* Google SVG Icon */}
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.13-5.136 4.13A5.85 5.85 0 0 1 8.1 12.67a5.85 5.85 0 0 1 5.89-5.87c1.5 0 2.87.56 3.93 1.49l3.14-3.14C19.16 3.32 16.74 2 13.99 2A10 10 0 0 0 4 11.99a10 10 0 0 0 9.99 10c5.77 0 9.99-4.05 9.99-10 0-.68-.08-1.33-.24-1.72H12.24Z"
              />
            </svg>
            Continue with Google
          </button>

          {/* Dev-only sandbox entry point. Never rendered in a production build. */}
          {import.meta.env.DEV && (
            <button
              onClick={handleSandboxLogin}
              disabled={loading}
              className="w-full mt-3 flex items-center justify-center gap-2 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 text-amber-400 font-medium py-2.5 rounded-lg transition-colors duration-200 text-xs"
            >
              Continue in Sandbox Mode (dev only)
            </button>
          )}

          {/* Switch Switch Form Mode Link */}
          <div className="text-center mt-6 text-sm text-slate-400">
            {isLogin ? "New to Intervexa AI?" : "Already have an account?"}{" "}
            <button
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
              }}
              className="text-brand-400 hover:text-brand-300 font-semibold underline hover:no-underline transition-colors"
            >
              {isLogin ? "Create Account" : "Sign In"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Auth;

import { useEffect, useState } from "react";
import { Cloud, Download, KeyRound, LogOut, Mail, X } from "lucide-react";
import type { UserProfile, WorkspaceState } from "../../shared/types.ts";
import { CURRENCY_SYMBOLS } from "../../shared/engine.ts";
import {
  api,
  ensureUserProfile,
  loadOrSeedWorkspace,
  markPendingGuestImport,
  saveGuestWorkspace,
} from "../lib/api.ts";
import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  supabase,
} from "../lib/supabase.ts";
import { BrandMark } from "./BrandMark.tsx";

export type AuthModalMode =
  | "login"
  | "register"
  | "magic"
  | "reset"
  | "update_password"
  | "account";

interface AuthModalProps {
  open: boolean;
  initialMode: AuthModalMode;
  user: UserProfile | null;
  homeCurrency: string;
  currentWorkspace: WorkspaceState;
  onClose: () => void;
  onAuthSuccess: (user: UserProfile, workspace: WorkspaceState) => void;
  onProfileUpdate: (user: UserProfile) => void;
  onLogout: () => void;
}

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function MetaGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#0866FF"
        d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z"
      />
    </svg>
  );
}

function GitHubGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

type SocialOAuthProvider = "google" | "facebook" | "github";

const SOCIAL_PROVIDER_META: Record<
  SocialOAuthProvider,
  { label: string; supabaseKey: "google" | "facebook" | "github"; consoleUrl: string; consoleName: string }
> = {
  google: {
    label: "Google",
    supabaseKey: "google",
    consoleUrl: "https://console.cloud.google.com/apis/credentials",
    consoleName: "Google Cloud OAuth",
  },
  facebook: {
    label: "Meta",
    supabaseKey: "facebook",
    consoleUrl: "https://developers.facebook.com/apps/",
    consoleName: "Meta for Developers (Facebook Login)",
  },
  github: {
    label: "GitHub",
    supabaseKey: "github",
    consoleUrl: "https://github.com/settings/developers",
    consoleName: "GitHub OAuth Apps",
  },
};

export function AuthModal({
  open,
  initialMode,
  user,
  homeCurrency,
  currentWorkspace,
  onClose,
  onAuthSuccess,
  onProfileUpdate,
  onLogout,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [currency, setCurrency] = useState(user?.homeCurrency ?? homeCurrency);
  const [carryGuestData, setCarryGuestData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<SocialOAuthProvider | null>(null);
  const [enabledProviders, setEnabledProviders] = useState<
    Record<SocialOAuthProvider, boolean | null>
  >({
    google: null,
    facebook: null,
    github: null,
  });
  const [setupHelpProvider, setSetupHelpProvider] = useState<SocialOAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(
        initialMode === "update_password"
          ? "update_password"
          : user
            ? "account"
            : initialMode
      );
      setDisplayName(user?.displayName ?? "");
      setCurrency(user?.homeCurrency ?? homeCurrency);
      setError(null);
      setNotice(null);
      setSetupHelpProvider(null);

      // Probe live Supabase Auth settings so Google, Meta & GitHub activate automatically
      // once toggled on — and never redirect to a raw 400 JSON error page while disabled.
      void fetch(`${SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: { external?: { google?: boolean; facebook?: boolean; github?: boolean } } | null
          ) => {
            if (data?.external) {
              setEnabledProviders({
                google:
                  typeof data.external.google === "boolean" ? data.external.google : null,
                facebook:
                  typeof data.external.facebook === "boolean" ? data.external.facebook : null,
                github:
                  typeof data.external.github === "boolean" ? data.external.github : null,
              });
            }
          }
        )
        .catch(() => {
          // Leave null so click handler checks again
        });
    }
  }, [open, initialMode, user, homeCurrency]);

  if (!open) return null;

  const activeMode: AuthModalMode =
    mode === "update_password"
      ? "update_password"
      : user
        ? "account"
        : mode === "account"
          ? "login"
          : mode;

  async function handleSocialSignIn(provider: SocialOAuthProvider) {
    const meta = SOCIAL_PROVIDER_META[provider];
    setError(null);
    setNotice(null);
    setSetupHelpProvider(null);
    setSocialLoading(provider);
    try {
      let isEnabled = enabledProviders[provider];
      if (isEnabled !== true) {
        const settingsRes = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
          headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
        });
        if (settingsRes.ok) {
          const settingsData = (await settingsRes.json()) as {
            external?: { google?: boolean; facebook?: boolean; github?: boolean };
          };
          isEnabled = Boolean(settingsData?.external?.[meta.supabaseKey]);
          setEnabledProviders((prev) => ({ ...prev, [provider]: isEnabled }));
        }
      }

      if (isEnabled === false) {
        setSetupHelpProvider(provider);
        setError(
          `${meta.label} Sign-In is ready in Milepost, but still needs to be enabled in Supabase Auth Providers. Use Google, Email + Password, or a Magic Link right now, or turn on ${meta.label} below.`
        );
        setSocialLoading(null);
        return;
      }

      if (carryGuestData) {
        saveGuestWorkspace(currentWorkspace);
        markPendingGuestImport(true);
      } else {
        markPendingGuestImport(false);
      }

      const redirectUrl = `${window.location.origin}${window.location.pathname}`;
      const options: {
        redirectTo: string;
        scopes?: string;
        queryParams?: Record<string, string>;
      } = { redirectTo: redirectUrl };

      if (provider === "google") {
        options.queryParams = { access_type: "offline", prompt: "select_account" };
      } else if (provider === "facebook") {
        options.scopes = "email,public_profile";
      } else if (provider === "github") {
        options.scopes = "read:user user:email";
      }

      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options,
      });
      if (oauthErr) {
        throw oauthErr;
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `Could not launch ${meta.label} Sign-In.`;
      setError(
        msg.toLowerCase().includes("provider is not enabled")
          ? `${meta.label} Sign-In needs to be enabled in Supabase Dashboard → Authentication → Providers → ${meta.label}.`
          : msg
      );
      setSetupHelpProvider(provider);
      setSocialLoading(null);
    }
  }

  async function handleSubmitAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (activeMode === "register") {
        if (carryGuestData) {
          saveGuestWorkspace(currentWorkspace);
          markPendingGuestImport(true);
        } else {
          markPendingGuestImport(false);
        }

        const cleanName = displayName.trim() || email.split("@")[0];
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              display_name: cleanName,
              home_currency: currency.toUpperCase(),
            },
          },
        });

        if (signUpErr) throw signUpErr;

        if (data.session && data.user) {
          const profile = await ensureUserProfile(data.user, {
            displayName: cleanName,
            homeCurrency: currency,
          });
          const ws = await loadOrSeedWorkspace(
            data.user,
            carryGuestData ? currentWorkspace : undefined
          );
          onAuthSuccess(profile, ws);
          onClose();
        } else {
          setNotice(
            "Verification link sent! Check your email inbox to confirm your account, then return here and your Milepost ledger will sync automatically."
          );
        }
      } else if (activeMode === "login") {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        if (data.user) {
          const profile = await ensureUserProfile(data.user);
          const ws = await loadOrSeedWorkspace(data.user);
          onAuthSuccess(profile, ws);
          onClose();
        }
      } else if (activeMode === "magic") {
        if (carryGuestData) {
          saveGuestWorkspace(currentWorkspace);
          markPendingGuestImport(true);
        }
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (otpErr) throw otpErr;
        setNotice(
          `Magic sign-in link sent to ${email.trim()}. Click the link in your inbox to open your synced ledger.`
        );
      } else if (activeMode === "reset") {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: window.location.origin }
        );
        if (resetErr) throw resetErr;
        setNotice(
          `Password reset link sent to ${email.trim()}. Follow the link to choose a new password.`
        );
      } else if (activeMode === "update_password") {
        const { error: updErr } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (updErr) throw updErr;
        setNotice("Your password has been updated.");
        setNewPassword("");
        setTimeout(() => onClose(), 1000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await api.updateProfile({
        displayName: displayName.trim() || user!.displayName,
        homeCurrency: currency,
      });
      onProfileUpdate(res.user);
      setNotice("Account preferences saved to Supabase.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    setLoading(true);
    try {
      await supabase.auth.signOut();
      onLogout();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign out failed.");
    } finally {
      setLoading(false);
    }
  }

  function exportJsonBackup() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            service: "Milepost",
            homeCurrency: user?.homeCurrency ?? homeCurrency,
            workspace: currentWorkspace,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `milepost-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const headerKicker =
    activeMode === "account"
      ? "Cloud Account"
      : activeMode === "register"
        ? "Create Your Ledger"
        : activeMode === "magic"
          ? "Passwordless Sign-In"
          : activeMode === "reset"
            ? "Account Recovery"
            : activeMode === "update_password"
              ? "Security"
              : "Welcome Back";

  const headerTitle =
    activeMode === "account"
      ? user?.displayName
      : activeMode === "register"
        ? "Save your miles in the cloud"
        : activeMode === "magic"
          ? "Sign in with a magic link"
          : activeMode === "reset"
            ? "Reset your password"
            : activeMode === "update_password"
              ? "Choose a new password"
              : "Sign in to Milepost";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[468px] max-h-[92vh] overflow-y-auto bg-[#FFFFFF] border border-[#D9D4C9] rounded-[2px] shadow-[0_24px_60px_rgba(23,22,20,0.16)]">
        {/* Header */}
        <div className="flex items-start justify-between px-7 pt-7 pb-5 border-b border-[#E3DFD6]">
          <div className="flex items-center gap-3.5">
            <BrandMark className="w-10 h-10 shrink-0" variant="badge" />
            <div>
              <p className="mp-kicker">{headerKicker}</p>
              <h2 className="font-editorial text-[25px] leading-tight text-[#171614] mt-0.5">
                {headerTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#66625B] hover:text-[#171614] p-1 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Body */}
        <div className="p-7">
          {error && (
            <div className="mb-5 px-3.5 py-2.5 text-xs bg-[#F7EBEB] text-[#8E3B3B] border border-[#E5C5C5] rounded-[2px] leading-relaxed space-y-2">
              <p>{error}</p>
              {setupHelpProvider && (
                <div className="pt-2 border-t border-[#E5C5C5] text-[11px] text-[#5C3A3A] space-y-1">
                  <p className="font-semibold">
                    Creator activation for {SOCIAL_PROVIDER_META[setupHelpProvider].label} (zero redeploy needed):
                  </p>
                  <p>
                    1. Add Callback URI in{" "}
                    <a
                      href={SOCIAL_PROVIDER_META[setupHelpProvider].consoleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold"
                    >
                      {SOCIAL_PROVIDER_META[setupHelpProvider].consoleName} ↗
                    </a>
                    :{" "}
                    <code className="bg-white/80 px-1 py-0.5 rounded font-mono text-[10px]">
                      https://iwtnjpcoyciqoultrwrt.supabase.co/auth/v1/callback
                    </code>
                  </p>
                  <p>
                    2. Enable {SOCIAL_PROVIDER_META[setupHelpProvider].label} &amp; paste Client ID + Secret in{" "}
                    <a
                      href="https://supabase.com/dashboard/project/iwtnjpcoyciqoultrwrt/auth/providers"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold"
                    >
                      Supabase Auth Providers ↗
                    </a>
                  </p>
                </div>
              )}
            </div>
          )}
          {notice && (
            <div className="mb-5 px-3.5 py-2.5 text-xs bg-[#EBF2EE] text-[#1E4D3B] border border-[#C6DCD0] rounded-[2px] leading-relaxed">
              {notice}
            </div>
          )}

          {activeMode === "account" && user ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between py-3 px-4 bg-[#F7F5F0] border border-[#E3DFD6] rounded-[2px]">
                <div className="flex items-center gap-3">
                  <Cloud className="w-4 h-4 text-[#1E4D3B]" strokeWidth={1.75} />
                  <div>
                    <p className="text-xs font-medium text-[#171614]">{user.email}</p>
                    <p className="text-[11px] text-[#66625B]">
                      Synced live to Supabase Postgres · {currentWorkspace.cards.length} cards,{" "}
                      {currentWorkspace.transactions.length} entries
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="mp-label">Display Name</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mp-input"
                  />
                </div>
                <div>
                  <label className="mp-label">Portfolio Valuation Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="mp-input"
                  >
                    {Object.entries(CURRENCY_SYMBOLS).map(([code, sym]) => (
                      <option key={code} value={code}>
                        {code} ({sym})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="mp-btn-primary w-full"
                >
                  {loading ? "Saving..." : "Update Preferences"}
                </button>
              </form>

              <div className="pt-4 border-t border-[#E3DFD6] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={exportJsonBackup}
                  className="mp-btn-secondary text-xs"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                  JSON Backup
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E3B3B] hover:underline cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.6} />
                  Sign out
                </button>
              </div>
            </div>
          ) : activeMode === "update_password" ? (
            <form onSubmit={handleSubmitAuth} className="space-y-4">
              <div>
                <label className="mp-label">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mp-input"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mp-btn-primary w-full"
              >
                <KeyRound className="w-4 h-4" strokeWidth={1.6} />
                {loading ? "Updating..." : "Save New Password"}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Social OAuth Stack (Google, Meta, GitHub — Matching Quiet Horizon) */}
              {(activeMode === "login" || activeMode === "register") && (
                <>
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      disabled={socialLoading !== null}
                      onClick={() => void handleSocialSignIn("google")}
                      className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#FAF9F6] border border-[#CFC9BC] hover:border-[#171614] rounded-[3px] text-xs font-semibold text-[#171614] transition cursor-pointer disabled:opacity-50"
                    >
                      <GoogleGlyph />
                      <span>
                        {socialLoading === "google"
                          ? "Connecting to Google…"
                          : "Continue with Google"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={socialLoading !== null}
                      onClick={() => void handleSocialSignIn("facebook")}
                      className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#F2F7FF] border border-[#CFC9BC] hover:border-[#0866FF] rounded-[3px] text-xs font-semibold text-[#171614] transition cursor-pointer disabled:opacity-50"
                    >
                      <MetaGlyph />
                      <span>
                        {socialLoading === "facebook"
                          ? "Connecting to Meta…"
                          : "Continue with Meta"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={socialLoading !== null}
                      onClick={() => void handleSocialSignIn("github")}
                      className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#F6F6F5] border border-[#CFC9BC] hover:border-[#171614] rounded-[3px] text-xs font-semibold text-[#171614] transition cursor-pointer disabled:opacity-50"
                    >
                      <GitHubGlyph />
                      <span>
                        {socialLoading === "github"
                          ? "Connecting to GitHub…"
                          : "Continue with GitHub"}
                      </span>
                    </button>
                  </div>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-[#E3DFD6]" />
                    <span className="shrink mx-3 text-[10px] uppercase tracking-[0.14em] text-[#9A958C]">
                      or continue with email
                    </span>
                    <div className="flex-grow border-t border-[#E3DFD6]" />
                  </div>
                </>
              )}

              {/* Mode Switch Tabs */}
              <div className="flex gap-5 border-b border-[#E3DFD6]">
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                    setNotice(null);
                  }}
                  className={`pb-2.5 text-[11px] uppercase tracking-[0.12em] font-medium transition cursor-pointer border-b-2 -mb-px ${
                    activeMode === "register"
                      ? "border-[#171614] text-[#171614]"
                      : "border-transparent text-[#9A958C] hover:text-[#171614]"
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                    setNotice(null);
                  }}
                  className={`pb-2.5 text-[11px] uppercase tracking-[0.12em] font-medium transition cursor-pointer border-b-2 -mb-px ${
                    activeMode === "login"
                      ? "border-[#171614] text-[#171614]"
                      : "border-transparent text-[#9A958C] hover:text-[#171614]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("magic");
                    setError(null);
                    setNotice(null);
                  }}
                  className={`pb-2.5 text-[11px] uppercase tracking-[0.12em] font-medium transition cursor-pointer border-b-2 -mb-px ${
                    activeMode === "magic"
                      ? "border-[#171614] text-[#171614]"
                      : "border-transparent text-[#9A958C] hover:text-[#171614]"
                  }`}
                >
                  Magic Link
                </button>
              </div>

              <form onSubmit={handleSubmitAuth} className="space-y-4">
                {activeMode === "register" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="mp-label">Your Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Alex Tan"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="mp-input"
                      />
                    </div>
                    <div>
                      <label className="mp-label">Home Currency</label>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="mp-input"
                      >
                        {Object.entries(CURRENCY_SYMBOLS).map(([code, sym]) => (
                          <option key={code} value={code}>
                            {code} ({sym})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mp-label">Email Address</label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mp-input"
                  />
                </div>

                {(activeMode === "login" || activeMode === "register") && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="mp-label mb-0">Password</label>
                      {activeMode === "login" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("reset");
                            setError(null);
                            setNotice(null);
                          }}
                          className="text-[11px] text-[#66625B] hover:text-[#171614] underline underline-offset-2 cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={activeMode === "register" ? 8 : 1}
                      autoComplete={
                        activeMode === "register" ? "new-password" : "current-password"
                      }
                      placeholder={
                        activeMode === "register"
                          ? "Minimum 8 characters"
                          : "Enter your password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mp-input"
                    />
                  </div>
                )}

                {(activeMode === "register" || activeMode === "magic") && (
                  <div className="space-y-2 pt-1">
                    <div className="p-3 bg-[#F4F8F5] border border-[#D4E7DF] rounded-[5px] text-[11px] text-[#1E473B] leading-relaxed">
                      <strong>Starts fresh at 0 miles:</strong> After signing in, we&apos;ll ask
                      which credit, debit, or loyalty cards you want to add to your personal wallet.
                    </div>
                    {currentWorkspace.transactions.length > 0 && (
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={carryGuestData}
                          onChange={(e) => setCarryGuestData(e.target.checked)}
                          className="mt-0.5 accent-[#171614]"
                        />
                        <span className="text-[11px] text-[#66625B] leading-relaxed">
                          Optional: copy sandbox demo entries ({currentWorkspace.cards.length} cards)
                          instead of starting at 0 miles.
                        </span>
                      </label>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="mp-btn-primary w-full mt-2"
                >
                  {activeMode === "magic" || activeMode === "reset" ? (
                    <Mail className="w-4 h-4" strokeWidth={1.6} />
                  ) : null}
                  {loading
                    ? "Please wait..."
                    : activeMode === "register"
                      ? "Create Account & Sync"
                      : activeMode === "magic"
                        ? "Send Magic Sign-In Link"
                        : activeMode === "reset"
                          ? "Send Password Reset Email"
                          : "Sign In"}
                </button>

                {activeMode === "reset" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setNotice(null);
                    }}
                    className="w-full text-center text-xs text-[#66625B] hover:text-[#171614] underline underline-offset-4 cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                )}

                <p className="text-[11px] text-[#9A958C] text-center pt-1 leading-relaxed">
                  Secured by Supabase Auth &amp; Postgres Row Level Security. Each user
                  can only access their own ledger.
                </p>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

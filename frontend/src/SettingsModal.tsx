import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from './i18n';
import { supabase } from './lib/supabase';
import { projectsService } from './services/projects';

export type ThemeMode = 'light' | 'dark';

export function getStoredTheme(): ThemeMode {
  return localStorage.getItem('hiwar:theme') === 'dark' ? 'dark' : 'light';
}

export function applyTheme(theme: ThemeMode) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('hiwar:theme', theme);
}

type SettingsModalProps = {
  open: boolean;
  onClose: () => void;
};

function PencilIcon() {
  return (
    <svg className="settings-pencil" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      <path d="m14 6 4 4" />
    </svg>
  );
}

function ThemeThumb({ mode }: { mode: ThemeMode }) {
  const dark = mode === 'dark';
  return (
    <svg className="theme-thumb" viewBox="0 0 42 50" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="40"
        height="48"
        rx="6"
        fill={dark ? '#0f1d32' : '#ffffff'}
        stroke={dark ? '#283d5b' : '#d5dce6'}
        strokeWidth="1.5"
      />
      <rect
        x="1"
        y="1"
        width="40"
        height="10"
        rx="5"
        fill={dark ? '#081221' : '#e9eef6'}
      />
      <rect x="7" y="17" width="16" height="4" rx="2" fill={dark ? '#e2e8f0' : '#1e293b'} />
      <rect x="7" y="25" width="28" height="3.5" rx="1.75" fill="#ff7324" />
      <rect x="7" y="32" width="22" height="3.5" rx="1.75" fill={dark ? '#4d86e8' : '#7aa7f2'} />
      <rect x="7" y="39" width="14" height="3.5" rx="1.75" fill={dark ? '#334866' : '#cbd5e1'} />
    </svg>
  );
}

export default function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { t } = useTranslation();
  const [windowMode, setWindowMode] = useState<'normal' | 'maximized' | 'minimized'>('normal');
  const [fullName, setFullName] = useState('');
  const [institution, setInstitution] = useState('');
  const [email, setEmail] = useState('');
  const [initialEmail, setInitialEmail] = useState('');
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [language, setLanguage] = useState(i18n.language || 'en');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setWindowMode('normal');
    setTheme(getStoredTheme());
    setLanguage(i18n.language || localStorage.getItem('language') || 'en');

    let active = true;
    const cached = (() => {
      try {
        return JSON.parse(localStorage.getItem('hiwar:profile') || '{}');
      } catch {
        return {};
      }
    })();

    setFullName(cached.fullName || '');
    setInstitution(cached.institution || '');
    setEmail(cached.email || '');
    setInitialEmail(cached.email || '');

    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        if (!active || !data.user) return;
        const meta = data.user.user_metadata || {};
        setFullName(meta.full_name || cached.fullName || '');
        setInstitution(meta.institution || cached.institution || '');
        const userEmail = data.user.email || cached.email || '';
        setEmail(userEmail);
        setInitialEmail(userEmail);
      });
    }

    projectsService
      .settings()
      .then((res) => {
        if (active && res?.data?.language) {
          setLanguage(res.data.language);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const trimmedName = fullName.trim();
      const trimmedInstitution = institution.trim();
      const trimmedEmail = email.trim();

      localStorage.setItem(
        'hiwar:profile',
        JSON.stringify({
          fullName: trimmedName,
          institution: trimmedInstitution,
          email: trimmedEmail,
        })
      );

      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          const updatePayload: {
            email?: string;
            data: { full_name: string; institution: string };
          } = {
            data: {
              full_name: trimmedName,
              institution: trimmedInstitution,
            },
          };
          if (trimmedEmail && trimmedEmail !== initialEmail) {
            updatePayload.email = trimmedEmail;
          }
          const { error: updateErr } = await supabase.auth.updateUser(updatePayload);
          if (updateErr) throw updateErr;
        }
      }

      applyTheme(theme);
      localStorage.setItem('language', language);
      await i18n.changeLanguage(language);
      await projectsService.saveSettings({ language, audioAutoplay: false }).catch(() => {});
      onClose();
    } catch (err: any) {
      setError(err?.message || t('error'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="settings-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`settings-window is-${windowMode}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
      >
        <div className="settings-titlebar">
          <div className="settings-titlebar-brand">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="M16 32 32 12 48 32 32 52 16 32Z" />
              <circle cx="16" cy="32" r="7" />
              <circle cx="32" cy="12" r="7" />
              <circle cx="32" cy="52" r="7" />
              <circle cx="48" cy="32" r="7" />
            </svg>
            <span>HIWAR / Settings</span>
          </div>
          <div className="settings-window-controls">
            <button
              type="button"
              aria-label={windowMode === 'minimized' ? 'Restore settings window' : 'Minimize settings window'}
              onClick={() =>
                setWindowMode((m) => (m === 'minimized' ? 'normal' : 'minimized'))
              }
            >
              —
            </button>
            <button
              type="button"
              aria-label={windowMode === 'maximized' ? 'Restore settings window size' : 'Expand settings window'}
              onClick={() =>
                setWindowMode((m) => (m === 'maximized' ? 'normal' : 'maximized'))
              }
            >
              □
            </button>
            <button type="button" aria-label="Close settings" onClick={onClose}>
              ×
            </button>
          </div>
        </div>

        {windowMode !== 'minimized' && (
          <form className="settings-body" onSubmit={handleSave}>
            <div className="settings-header-row">
              <span className="settings-gear-badge" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1.03 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
              </span>
              <div>
                <h2 id="settings-modal-title">Settings</h2>
                <p>Manage your account details and preferences.</p>
              </div>
            </div>

            <div className="settings-section">
              <div className="settings-section-head">
                <h3>Account details</h3>
                <span>Your profile and registration information</span>
              </div>

              <div className="settings-account-grid">
                <label className="settings-field">
                  <span>Full name</span>
                  <div className="settings-input-box">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      maxLength={120}
                    />
                    <PencilIcon />
                  </div>
                </label>

                <label className="settings-field">
                  <span>Institution</span>
                  <div className="settings-input-box">
                    <input
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="University or organization"
                      maxLength={160}
                    />
                    <PencilIcon />
                  </div>
                </label>
              </div>

              <label className="settings-field">
                <span>Registration email</span>
                <div className="settings-input-box">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@institution.edu"
                  />
                  <PencilIcon />
                </div>
              </label>
            </div>

            <div className="settings-section">
              <div className="settings-section-head">
                <h3>Preferences</h3>
                <span>Personalize your HIWAR workspace</span>
              </div>

              <div className="settings-prefs-grid">
                <div className="settings-pref-box">
                  <span className="settings-pref-title">Appearance</span>
                  <div className="appearance-options">
                    <button
                      type="button"
                      className={`appearance-option${theme === 'light' ? ' selected' : ''}`}
                      onClick={() => setTheme('light')}
                    >
                      <i className="appearance-radio" aria-hidden="true" />
                      <ThemeThumb mode="light" />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      className={`appearance-option${theme === 'dark' ? ' selected' : ''}`}
                      onClick={() => setTheme('dark')}
                    >
                      <i className="appearance-radio" aria-hidden="true" />
                      <ThemeThumb mode="dark" />
                      <span>Dark</span>
                    </button>
                  </div>
                </div>

                <div className="settings-pref-box">
                  <span className="settings-pref-title">Language</span>
                  <div className="settings-lang-select">
                    <svg className="settings-globe" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                    </svg>
                    <select
                      aria-label={t('language')}
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                    >
                      <option value="en">English</option>
                      <option value="fr">Français</option>
                      <option value="ar">العربية</option>
                    </select>
                  </div>
                  <small className="settings-lang-note">Choose your display language</small>
                </div>
              </div>
            </div>

            {error && (
              <p className="settings-error" role="alert">
                {error}
              </p>
            )}

            <div className="settings-footer-row">
              <span className="settings-privacy-note">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="10" width="14" height="10" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                Your account details are private.
              </span>
              <div className="settings-footer-actions">
                <button type="button" className="settings-cancel-btn" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="settings-save-btn" disabled={saving}>
                  {saving ? t('saving') : 'Save changes'}
                </button>
              </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

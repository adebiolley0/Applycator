import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChartNoAxesColumn, ChevronDown, ChevronRight, CloudOff, Search } from 'lucide-react';
import { saveSettings } from '../db';
import type { Settings } from '../core/types';
import { DEFAULT_TEMPLATES } from '../core/templates';
import { eraseThisDevice, useSession } from '../sync/session';
import { AiSettingsSection } from './AiSettings';
import { ICON, ICON_SMALL, SavedInput, TopBar, confirmDialog, toast, useSettings } from './common';
import { SyncChip } from './SyncChip';

export function SettingsPage() {
  const settings = useSettings();
  const session = useSession();
  const [open, setOpen] = useState<string>();
  const save = (patch: Partial<Settings>) => saveSettings({ ...settings, ...patch });
  const profile = (patch: Partial<Settings['profile']>) => save({ profile: { ...settings.profile, ...patch } });
  const template = (id: string, patch: { subject?: string; body?: string }) =>
    save({ templates: settings.templates.map((t) => (t.id === id ? { ...t, ...patch } : t)) });

  return (
    <>
      <TopBar title="Settings" home width="narrow" />
      <main className="page narrow has-dock">
        {session.status === 'guest' ? (
          <div className="card">
            <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
              <CloudOff {...ICON} aria-hidden style={{ marginTop: 2 }} />
              <div className="grow">
                <div className="card-title">Only on this device</div>
                <p className="small muted" style={{ marginTop: 2 }}>
                  Create an account to keep a safe copy and use Applycator on your phone and your computer. What you have here comes along.
                </p>
                <div className="row-wrap">
                  <Link className="btn btn-primary btn-small" to="/signup">
                    Create an account
                  </Link>
                  <Link className="btn btn-small" to="/signin">
                    Sign in
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : session.status !== 'loading' ? (
          <div className="group">
            <Link className="group-row" to="/account">
              <span className="avatar" aria-hidden>
                {(session.user.name || session.user.email)[0].toUpperCase()}
              </span>
              <span className="grow">
                <span className="truncate" style={{ display: 'block', fontWeight: 600 }}>
                  {session.user.name || 'Your account'}
                </span>
                <span className="truncate small muted" style={{ display: 'block' }}>
                  {session.user.email}
                </span>
              </span>
              <SyncChip />
              <ChevronRight {...ICON} className="chev" aria-hidden />
            </Link>
          </div>
        ) : null}

        <div className="group only-narrow" style={{ marginTop: 12 }}>
          <Link className="group-row" to="/search">
            <Search {...ICON} aria-hidden />
            <span className="grow" style={{ fontWeight: 600 }}>
              Search everything
            </span>
            <ChevronRight {...ICON} className="chev" aria-hidden />
          </Link>
          <Link className="group-row" to="/insights">
            <ChartNoAxesColumn {...ICON} aria-hidden />
            <span className="grow" style={{ fontWeight: 600 }}>
              Insights
            </span>
            <ChevronRight {...ICON} className="chev" aria-hidden />
          </Link>
        </div>

        <h2 className="section-label">About you</h2>
        <p className="small muted">Used in emails and at the top of exported letters.</p>
        <SavedInput label="Full name" value={settings.profile.name} onSave={(name) => profile({ name })} autoComplete="name" />
        <SavedInput label="Email" type="email" value={settings.profile.email} onSave={(email) => profile({ email })} autoComplete="email" />
        <SavedInput label="Phone" type="tel" value={settings.profile.phone} onSave={(phone) => profile({ phone })} autoComplete="tel" />
        <SavedInput label="City / address" value={settings.profile.address} onSave={(address) => profile({ address })} />
        <SavedInput label="Links (LinkedIn, GitHub, website)" value={settings.profile.links} onSave={(links) => profile({ links })} />

        <h2 className="section-label">Reminders</h2>
        <SavedInput
          label="Follow up after (days since applying, comma-separated)"
          value={settings.followUpDays.join(', ')}
          onSave={(v) => {
            const days = v
              .split(',')
              .map((x) => parseInt(x, 10))
              .filter((n) => n > 0)
              .sort((a, b) => a - b);
            if (days.length) void save({ followUpDays: days });
            else toast('Enter at least one number of days');
          }}
        />
        <SavedInput
          label="Suggest “Ghosted” after (days without news)"
          type="number"
          value={String(settings.ghostDays)}
          onSave={(v) => parseInt(v, 10) > 0 && save({ ghostDays: parseInt(v, 10) })}
        />

        <AiSettingsSection settings={settings} save={save} />

        <h2 className="section-label">Email templates</h2>
        <p className="muted small">Placeholders: {'{{role}} {{company}} {{applied_date}} {{my_name}} {{contact_name}} {{contact_first_name}}'}</p>
        <div className="group">
          {settings.templates.map((t) => (
            <div key={t.id}>
              <button className="group-row" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? undefined : t.id)}>
                <span className="grow" style={{ fontWeight: 600 }}>
                  {t.name}
                </span>
                {open === t.id ? <ChevronDown {...ICON_SMALL} aria-hidden /> : <ChevronRight {...ICON_SMALL} aria-hidden />}
              </button>
              {open === t.id && (
                <div style={{ padding: '4px 14px 2px' }}>
                  <SavedInput label="Subject" value={t.subject} onSave={(subject) => template(t.id, { subject })} />
                  <SavedInput label="Message" value={t.body} onSave={(body) => template(t.id, { body })} multiline rows={8} />
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          className="btn btn-small"
          style={{ marginTop: 10 }}
          onClick={async () => {
            if (await confirmDialog({ title: 'Reset email templates?', message: 'All six templates go back to the original wording.', confirmLabel: 'Reset' })) await save({ templates: DEFAULT_TEMPLATES });
          }}
        >
          Reset templates
        </button>

        {session.status === 'guest' && (
          <>
            <h2 className="section-label">This device</h2>
            <p className="small muted">Your data is stored only here. There is no copy: clearing the app’s data or uninstalling it deletes everything.</p>
            <button
              className="btn btn-danger btn-block"
              onClick={async () => {
                const ok = await confirmDialog({
                  title: 'Delete everything on this device?',
                  message: 'Your vault, applications and drafts will be erased. This cannot be undone.',
                  confirmLabel: 'Delete everything',
                  danger: true,
                });
                if (ok) await eraseThisDevice();
              }}
            >
              Delete all data
            </button>
          </>
        )}
        <p className="small muted" style={{ marginTop: 22, textAlign: 'center' }}>
          <Link to="/privacy">What Applycator stores, and where</Link>
        </p>
      </main>
    </>
  );
}

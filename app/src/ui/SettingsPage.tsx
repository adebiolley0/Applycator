import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChartNoAxesColumn, ChevronDown, ChevronRight, CloudOff, Search } from 'lucide-react';
import { saveSettings } from '../db';
import type { Settings } from '../core/types';
import { defaultTemplates } from '../core/templates';
import { eraseThisDevice, useSession } from '../sync/session';
import { AiSettingsSection } from './AiSettings';
import { Field, ICON, ICON_SMALL, SavedInput, TopBar, confirmDialog, toast, useSettings } from './common';
import { LanguagePicker } from './LanguagePicker';
import { t } from '../i18n';

const PLACEHOLDERS = '{{role}} {{company}} {{applied_date}} {{my_name}} {{contact_name}} {{contact_first_name}}';
import { SyncChip } from './SyncChip';

export function SettingsPage() {
  const settings = useSettings();
  const session = useSession();
  const [open, setOpen] = useState<string>();
  const save = (patch: Partial<Settings>) => saveSettings({ ...settings, ...patch });
  const profile = (patch: Partial<Settings['profile']>) => save({ profile: { ...settings.profile, ...patch } });
  const template = (id: string, patch: { subject?: string; body?: string }) =>
    save({ templates: settings.templates.map((tpl) => (tpl.id === id ? { ...tpl, ...patch } : tpl)) });

  return (
    <>
      <TopBar title={t('common.settings')} home width="narrow" />
      <main className="page narrow has-dock">
        {session.status === 'guest' ? (
          <div className="card">
            <div className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
              <CloudOff {...ICON} aria-hidden style={{ marginTop: 2 }} />
              <div className="grow">
                <div className="card-title">{t('settings.onlyOnDevice')}</div>
                <p className="small muted" style={{ marginTop: 2 }}>
                  {t('settings.guestCardBody')}
                </p>
                <div className="row-wrap">
                  <Link className="btn btn-primary btn-small" to="/signup">
                    {t('auth.createAnAccount')}
                  </Link>
                  <Link className="btn btn-small" to="/signin">
                    {t('common.signIn')}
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
                  {session.user.name || t('common.yourAccount')}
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
              {t('settings.searchEverything')}
            </span>
            <ChevronRight {...ICON} className="chev" aria-hidden />
          </Link>
          <Link className="group-row" to="/insights">
            <ChartNoAxesColumn {...ICON} aria-hidden />
            <span className="grow" style={{ fontWeight: 600 }}>
              {t('common.insights')}
            </span>
            <ChevronRight {...ICON} className="chev" aria-hidden />
          </Link>
        </div>

        <h2 className="section-label">{t('settings.aboutYou')}</h2>
        <p className="small muted">{t('settings.aboutYouHint')}</p>
        <SavedInput label={t('settings.fullName')} value={settings.profile.name} onSave={(name) => profile({ name })} autoComplete="name" />
        <SavedInput label={t('settings.email')} type="email" value={settings.profile.email} onSave={(email) => profile({ email })} autoComplete="email" />
        <SavedInput label={t('settings.phone')} type="tel" value={settings.profile.phone} onSave={(phone) => profile({ phone })} autoComplete="tel" />
        <SavedInput label={t('settings.address')} value={settings.profile.address} onSave={(address) => profile({ address })} />
        <SavedInput label={t('settings.links')} value={settings.profile.links} onSave={(links) => profile({ links })} />

        <h2 className="section-label">{t('settings.reminders')}</h2>
        <SavedInput
          label={t('settings.followUpDays')}
          value={settings.followUpDays.join(', ')}
          onSave={(v) => {
            const days = v
              .split(',')
              .map((x) => parseInt(x, 10))
              .filter((n) => n > 0)
              .sort((a, b) => a - b);
            if (days.length) void save({ followUpDays: days });
            else toast(t('settings.enterDays'));
          }}
        />
        <SavedInput
          label={t('settings.ghostDays')}
          type="number"
          value={String(settings.ghostDays)}
          onSave={(v) => parseInt(v, 10) > 0 && save({ ghostDays: parseInt(v, 10) })}
        />

        <AiSettingsSection settings={settings} save={save} />

        <h2 className="section-label">{t('settings.emailTemplates')}</h2>
        <p className="muted small">{t('settings.placeholders', { list: PLACEHOLDERS })}</p>
        <div className="group">
          {settings.templates.map((tpl) => (
            <div key={tpl.id}>
              <button className="group-row" aria-expanded={open === tpl.id} onClick={() => setOpen(open === tpl.id ? undefined : tpl.id)}>
                <span className="grow" style={{ fontWeight: 600 }}>
                  {tpl.name}
                </span>
                {open === tpl.id ? <ChevronDown {...ICON_SMALL} aria-hidden /> : <ChevronRight {...ICON_SMALL} aria-hidden />}
              </button>
              {open === tpl.id && (
                <div style={{ padding: '4px 14px 2px' }}>
                  <SavedInput label={t('settings.subject')} value={tpl.subject} onSave={(subject) => template(tpl.id, { subject })} />
                  <SavedInput label={t('settings.message')} value={tpl.body} onSave={(body) => template(tpl.id, { body })} multiline rows={8} />
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          className="btn btn-small"
          style={{ marginTop: 10 }}
          onClick={async () => {
            if (await confirmDialog({ title: t('settings.resetTitle'), message: t('settings.resetMessage'), confirmLabel: t('settings.reset') })) await save({ templates: defaultTemplates() });
          }}
        >
          {t('settings.resetTemplates')}
        </button>

        <h2 className="section-label">{t('settings.thisDevice')}</h2>
        <Field label={t('common.language')}>
          <LanguagePicker />
        </Field>
        {session.status === 'guest' && (
          <>
            <p className="small muted">{t('settings.guestDeviceHint')}</p>
            <button
              className="btn btn-danger btn-block"
              onClick={async () => {
                const ok = await confirmDialog({
                  title: t('settings.eraseTitle'),
                  message: t('settings.eraseMessage'),
                  confirmLabel: t('settings.eraseConfirm'),
                  danger: true,
                });
                if (ok) await eraseThisDevice();
              }}
            >
              {t('settings.deleteAllData')}
            </button>
          </>
        )}
        <p className="small muted" style={{ marginTop: 22, textAlign: 'center' }}>
          <Link to="/privacy">{t('auth.privacyTitle')}</Link>
        </p>
      </main>
    </>
  );
}

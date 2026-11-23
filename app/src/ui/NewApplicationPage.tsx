import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Application, Company } from '../core/types';
import { ATS_LABELS, detectAts, fetchPosting, type NormalisedPosting } from '../core/ats';
import { fmtDate, statusLabel } from '../core/domain';
import { createApplication } from '../actions';
import { ClipboardPaste, Download, LoaderCircle } from 'lucide-react';
import { t } from '../i18n';
import { ICON_SMALL, Notice, TextArea, TextInput, TopBar } from './common';

const firstUrl = (s: string) => s.match(/https?:\/\/\S+/)?.[0] ?? '';
const URL_PLACEHOLDER = 'https://…'; // i18n-ignore: sample value
const WEBSITE_PLACEHOLDER = 'https://example.com'; // i18n-ignore: sample value
const CAREERS_PLACEHOLDER = 'https://example.com/careers'; // i18n-ignore: sample value

export function NewApplicationPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const shared = params.get('shared') ?? '';
  const companies = useLiveQuery(() => db.companies.toArray(), [], [] as Company[]);
  const apps = useLiveQuery(() => db.applications.toArray(), [], [] as Application[]);

  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [careersUrl, setCareersUrl] = useState('');
  const [jobUrl, setJobUrl] = useState(firstUrl(shared));
  const [title, setTitle] = useState('');
  const [pastedText, setPastedText] = useState(firstUrl(shared) ? '' : shared);
  const [showPaste, setShowPaste] = useState(Boolean(shared && !firstUrl(shared)));
  const [posting, setPosting] = useState<NormalisedPosting>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const existing = companies.find((c) => c.name.trim().toLowerCase() === companyName.trim().toLowerCase());
  const previous = existing ? apps.filter((a) => a.companyId === existing.id) : [];
  const sameJob = jobUrl.trim() ? apps.find((a) => a.jobUrl === jobUrl.trim()) : undefined;
  const ats = detectAts(jobUrl || careersUrl).ats;

  useEffect(() => {
    setPosting(undefined);
    setError('');
  }, [jobUrl]);

  async function read() {
    setBusy(true);
    setError('');
    try {
      const p = await fetchPosting(jobUrl);
      setPosting(p);
      if (!title.trim()) setTitle(p.title);
      if (!companyName.trim()) setCompanyName(p.company);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/Failed to fetch|NetworkError|Load failed/i.test(msg) ? t('newApp.unreachable') : msg);
      setShowPaste(true);
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setBusy(true);
    try {
      const id = await createApplication({
        companyId: existing?.id,
        companyName,
        website,
        careersUrl,
        jobUrl,
        title,
        posting,
        pastedText,
      });
      navigate(`/app/${id}?tab=requirements`, { replace: true });
    } finally {
      setBusy(false);
    }
  }

  const canCreate = Boolean(companyName.trim() || posting?.company) && Boolean(title.trim() || posting?.title);

  return (
    <>
      <TopBar title={t('newApp.title')} back="/" width="narrow" />
      <main className="page narrow">
        <h2 className="section-label">{t('newApp.theJob')}</h2>
        <TextInput
          label={t('newApp.jobLink')}
          type="url"
          value={jobUrl}
          onChange={setJobUrl}
          placeholder={URL_PLACEHOLDER}
          hint={ats !== 'unknown' ? t('newApp.recognised', { ats: ATS_LABELS[ats] }) : t('newApp.jobLinkHint')}
        />
        {sameJob && (
          <Notice>{t('newApp.alreadyHave', { title: sameJob.title, status: statusLabel(sameJob.status) })}</Notice>
        )}
        <div className="row-wrap" style={{ marginBottom: 14 }}>
          <button className="btn" disabled={!jobUrl.trim() || busy} onClick={read}>
            {busy ? <LoaderCircle {...ICON_SMALL} className="spin" aria-hidden /> : <Download {...ICON_SMALL} aria-hidden />}
            {busy ? t('newApp.reading') : posting ? t('newApp.readAgain') : t('newApp.readPosting')}
          </button>
          <button className="btn btn-quiet" onClick={() => setShowPaste((v) => !v)}>
            <ClipboardPaste {...ICON_SMALL} aria-hidden />
            {showPaste ? t('newApp.hidePaste') : t('newApp.showPaste')}
          </button>
        </div>
        {error && <Notice tone="bad">{error}</Notice>}
        {posting && (
          <Notice tone="good">
            {t(posting.location ? 'newApp.readResultLocation' : 'newApp.readResult', {
              ats: ATS_LABELS[posting.ats],
              title: posting.title || t('newApp.untitled'),
              location: posting.location,
              count: posting.questions.length,
            })}
          </Notice>
        )}
        {showPaste && !posting && <TextArea label={t('newApp.jobText')} value={pastedText} onChange={setPastedText} rows={6} placeholder={t('newApp.jobTextPlaceholder')} />}
        <TextInput label={t('newApp.roleTitle')} value={title} onChange={setTitle} />

        <h2 className="section-label">{t('newApp.theCompany')}</h2>
        <label className="field">
          <span className="field-label">{t('newApp.companyName')}</span>
          <input list="company-names" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <datalist id="company-names">
            {companies.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </label>
        {existing ? (
          <Notice tone="info">
            {previous.length
              ? t('newApp.existingBefore', { list: previous.map((a) => `${a.title} (${statusLabel(a.status)}, ${fmtDate(a.createdAt)})`).join('; ') })
              : t('newApp.existingNone')}
          </Notice>
        ) : (
          <>
            <TextInput label={t('newApp.website')} type="url" value={website} onChange={setWebsite} placeholder={WEBSITE_PLACEHOLDER} />
            <TextInput label={t('newApp.careersPage')} type="url" value={careersUrl} onChange={setCareersUrl} placeholder={CAREERS_PLACEHOLDER} />
          </>
        )}

        <button className="btn btn-primary btn-block" style={{ marginTop: 8 }} disabled={!canCreate || busy} onClick={create}>
          {t('newApp.create')}
        </button>
        {!canCreate && (
          <p className="muted small" style={{ marginTop: 8, textAlign: 'center' }}>
            {t('newApp.needed')}
          </p>
        )}
      </main>
    </>
  );
}

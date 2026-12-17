import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Papa from 'papaparse';
import clsx from 'clsx';
import { api } from '@/services';
import { go, toast } from '@/stores/feedback';
import { MAX_ROWS, validateImport, type ImportRow } from '@/domain/locationImport';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';

const SAMPLE = `compositeId,lat,lng,status,claimedBy
NG:LA:IKJ:ALM:ADE-20,6.6031,3.3540,unclaimed,
NG:LA:IKJ:ALM:ADE-21,6.6040,3.3551,unmarked,
NG:LA:IKJ:ALM:ADE-12,6.6018,3.3515,unclaimed,
NG:LA:IKJ:ALM,6.6050,3.3560,unclaimed,
NG:LA:IKJ:ALM:ADE-22,95.0,3.3570,unclaimed,
`;
const STEPS = ['Upload', 'Review', 'Done'];
const TONE: Record<ImportRow['state'], Tone> = { valid: 'ok', duplicate: 'warn', invalid: 'danger' };
const LIMIT_BYTES = 2 * 1024 * 1024;

export function BulkImport() {
  const qc = useQueryClient();
  const existing = useQuery({ queryKey: ['locations'], queryFn: () => api.locations.list() });
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [created, setCreated] = useState<number | null>(null);
  const [limited, setLimited] = useState(0);

  const summary = useMemo(() => ({
    valid: rows?.filter((r) => r.state === 'valid').length ?? 0,
    duplicate: rows?.filter((r) => r.state === 'duplicate').length ?? 0,
    invalid: rows?.filter((r) => r.state === 'invalid').length ?? 0,
  }), [rows]);
  const step = created !== null ? 2 : rows ? 1 : 0;

  const commit = useMutation({
    mutationFn: () => api.locations.bulkCreate(rows!.flatMap((r) => (r.draft ? [r.draft] : []))),
    onSuccess: (res) => { ['locations', 'overview', 'audit'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); setCreated(res.created); setLimited(res.skipped); toast.success(`${res.created} locations imported.`); },
  });

  async function onFile(file: File | undefined) {
    setError(''); setRows(null);
    if (!file) return;
    if (file.size > LIMIT_BYTES) return setError('That file is over 2 MB. Split it and import in parts.');
    const raw = await file.text();
    let records: Record<string, unknown>[];
    try {
      if (file.name.toLowerCase().endsWith('.json')) {
        const data = JSON.parse(raw);
        if (!Array.isArray(data)) return setError('JSON files must contain an array of location objects.');
        records = data;
      } else if (file.name.toLowerCase().endsWith('.csv')) {
        const res = Papa.parse<Record<string, unknown>>(raw, { header: true, skipEmptyLines: true });
        if (res.errors.length && !res.data.length) return setError(`Could not read the CSV: ${res.errors[0].message}`);
        records = res.data;
      } else return setError('Choose a .csv or .json file.');
    } catch { return setError('That file could not be read. Check that it is valid JSON.'); }
    if (!records.length) return setError('The file has no rows.');
    if (records.length > MAX_ROWS) return setError(`The file has ${records.length} rows. The limit is ${MAX_ROWS} per import.`);
    setFileName(file.name);
    setRows(validateImport(records, new Set((existing.data ?? []).map((l) => l.compositeId))));
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'locations-sample.csv'; a.click(); URL.revokeObjectURL(url);
  };
  const reset = () => { setRows(null); setCreated(null); setFileName(''); setError(''); commit.reset(); };

  return (
    <div className="max-w-4xl space-y-8">
      <header><h1 className="text-4xl lg:text-5xl">Bulk import</h1>
        <p className="mt-4 text-on-variant">Upload a CSV or JSON file from a field mapping device. Nothing is saved until you review and confirm.</p></header>
      <ol className="flex flex-wrap gap-2" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={clsx('rounded-full px-4 py-2 text-sm font-normal', i === step ? 'bg-gradient-to-br from-primary to-primary-container text-white' : 'bg-surface-highest text-on-variant')}>{i + 1}. {s}</li>)}
      </ol>

      {step === 0 && (
        <section className="space-y-4 rounded-xl bg-surface-low p-6" aria-labelledby="up">
          <h2 id="up" className="text-xl">Choose a file</h2>
          <p className="text-sm text-on-variant">Columns: compositeId (or country, state, town, regional, geo), lat, lng, and optionally status and claimedBy. Up to {MAX_ROWS} rows and 2 MB.</p>
          <input type="file" accept=".csv,.json" aria-label="Location file" onChange={(e) => onFile(e.target.files?.[0])} className="block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-surface-highest file:px-5 file:py-2.5 file:font-normal" />
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          <Button variant="ghost" onClick={download}>Download a sample file</Button>
        </section>
      )}

      {step === 1 && rows && (
        <section className="space-y-4" aria-labelledby="rev">
          <h2 id="rev" className="text-xl">Review {fileName}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Rows', rows.length], ['Ready', summary.valid], ['Duplicates', summary.duplicate], ['Invalid', summary.invalid]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-highest p-4 text-center"><p className="font-display text-3xl font-light">{v}</p><p className="text-xs text-on-variant">{k}</p></div>))}
          </div>
          <p className="text-sm text-on-variant">Only ready rows are imported. Duplicates and invalid rows are skipped. Showing the first 100 rows.</p>
          <div className="overflow-x-auto rounded-xl bg-surface-low p-3">
            <table aria-label="Import preview" className="w-full min-w-[40rem] border-separate border-spacing-y-1 text-left text-sm">
              <thead><tr className="text-on-variant">{['Row', 'Composite ID', 'Result', 'Notes'].map((h) => <th key={h} scope="col" className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 100).map((r, i) => (
                <tr key={r.line} className={i % 2 ? 'bg-surface-mid' : 'bg-surface'}>
                  <td className="rounded-l-xl px-4 py-3">{r.line}</td>
                  <td className="break-all px-4 py-3 font-normal text-tertiary-variant">{r.id || '(empty)'}</td>
                  <td className="px-4 py-3"><Badge tone={TONE[r.state]}>{r.state === 'valid' ? 'ready' : r.state}</Badge></td>
                  <td className="rounded-r-xl px-4 py-3 text-on-variant">{r.issues.join(' ') || 'Looks good'}</td>
                </tr>))}</tbody>
            </table>
          </div>
          {commit.error && <p role="alert" className="text-sm text-error">{(commit.error as Error).message}</p>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={!summary.valid || commit.isPending} onClick={() => go({ title: `Import ${summary.valid} locations?`, message: `${summary.valid} ready rows will be added to the registry. ${summary.duplicate + summary.invalid} duplicate or invalid rows will be skipped.` }, () => commit.mutate())}>Import {summary.valid} {summary.valid === 1 ? 'location' : 'locations'}</Button>
            <Button variant="ghost" onClick={reset}>Choose another file</Button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-4 rounded-xl bg-surface-low p-6" role="status">
          <h2 className="text-xl">Import complete</h2>
          <p>{created} {created === 1 ? 'location was' : 'locations were'} added to the registry. {summary.duplicate + summary.invalid} rows were skipped.{limited > 0 && ` ${limited} more were not imported because the manager is on the free plan claim limit.`}</p>
          <div className="flex gap-3"><Link to="/admin/locations" className={buttonClasses('primary')}>View registry</Link><Button variant="secondary" onClick={reset}>Import another file</Button></div>
        </section>
      )}
    </div>
  );
}

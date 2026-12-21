import { tr, trDisplay } from "../lib/i18n";
import { type FormEvent, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetSimulationAdminSessionQueryKey,
  getListSimulationScenariosQueryKey,
  useCreateSimulationScenario,
  useDeleteSimulationScenario,
  useGetSimulationAdminSession,
  useImportSimulationScenarios,
  useListSimulationScenarios,
  useLoginSimulationAdmin,
  useLogoutSimulationAdmin,
  usePreviewSimulationScenarioImport,
  useUpdateSimulationScenario,
  type AdminScenario,
  type AdminScenarioInput,
} from '@workspace/api-client-react';
import {
  AlertCircle, Archive, ArrowDownToLine, Check, CirclePlus, ClipboardList,
  FileJson2, FileUp, KeyRound, LockKeyhole, LogOut, Pencil, Plus, RotateCw, Search,
  ShieldCheck, Trash2, Upload, X,
} from 'lucide-react';
import './simulation-admin.css';

const blankScenario = (): AdminScenarioInput => ({
  senderName: '', senderEmail: '', senderExplanation: '', recipient: '', subject: '',
  body: '', receivedAt: '', links: [], attachments: [], verdict: 'suspicious',
  clues: [], tips: [], category: '', difficulty: 'beginner', active: false,
});
const columns = [
  'senderName','senderEmail','senderExplanation','recipient','subject','body','receivedAt',
  'links','attachments','verdict','clues','tips','category','difficulty','active',
] as const;
const csvHeaders = [...columns];
const labels: Record<string,string> = {
  senderName:tr("Nazwa nadawcy"),senderEmail:tr("Adres nadawcy"),senderExplanation:tr("Wyjaśnienie nadawcy"),
  recipient:tr("Odbiorca"),subject:tr("Temat"),body:tr("Treść wiadomości"),receivedAt:tr("Data otrzymania"),
  links:tr("Linki — JSON"),attachments:tr("Załączniki — JSON"),verdict:tr("Ocena"),clues:tr("Wskazówki — JSON"),
  tips:tr("Dobre praktyki — JSON"),category:tr("Kategoria"),difficulty:tr("Poziom"),active:tr("Aktywny"),
};

function getErrorMessage(error: unknown) {
  const e = error as { status?: number; response?: { status?: number; headers?: Headers }; message?: string; headers?: Headers };
  const status = e?.status ?? e?.response?.status;
  if (status === 429) {
    const retry = e?.response?.headers?.get?.('Retry-After') ?? e?.headers?.get?.('Retry-After');
    return tr("Zbyt wiele prób. Spróbuj ponownie później{0}.", (retry ? tr(" — ponów za {0} s", retry) : ''));
  }
  if (status === 401 || status === 403) return tr("Nie udało się uwierzytelnić. Sprawdź hasło lub uprawnienia.");
  if (status === 503) return tr("Panel administracyjny jest niedostępny. Sprawdź jego konfigurację i spróbuj później.");
  return e?.message || tr("Wystąpił błąd połączenia. Spróbuj ponownie.");
}
function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function quoteCsv(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
function scenarioCsv(scenarios: AdminScenarioInput[]) {
  return [csvHeaders.join(','), ...scenarios.map((s) => csvHeaders.map((key) => {
    const value = s[key];
    return quoteCsv(typeof value === 'object' ? JSON.stringify(value) : String(value));
  }).join(','))].join('\r\n');
}
function parseCsv(text: string): { rows: string[][]; errors: { row: number; message: string }[] } {
  const rows: string[][] = [];
  const errors: { row: number; message: string }[] = [];
  let row: string[] = [], cell = '', quoted = false, afterQuote = false, line = 1, recordLine = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else { quoted = false; afterQuote = true; }
      } else { cell += ch; if (ch === '\n') line++; }
      continue;
    }
    if (afterQuote && ch !== ',' && ch !== '\r' && ch !== '\n' && ch !== ' ' && ch !== '\t') {
      errors.push({ row: recordLine, message: tr("Nieoczekiwany znak po zamknięciu cudzysłowu.") });
      afterQuote = false;
    }
    if (ch === '"' && cell.length === 0) { quoted = true; continue; }
    if (ch === ',') { row.push(cell); cell = ''; afterQuote = false; continue; }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = ''; rows.push(row); row = []; line++; recordLine = line; afterQuote = false; continue;
    }
    cell += ch;
  }
  if (quoted) errors.push({ row: recordLine, message: tr("Niezamknięty cudzysłów w wierszu.") });
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return { rows, errors };
}
function parseImportFile(name: string, text: string) {
  const errors: { row: number; field: string; message: string }[] = [];
  let scenarios: AdminScenarioInput[] = [];
  if (name.toLowerCase().endsWith('.json')) {
    try {
      const parsed = JSON.parse(text);
      const raw = Array.isArray(parsed) ? parsed : parsed.scenarios;
      if (!Array.isArray(raw)) throw new Error(tr("Plik JSON powinien zawierać tablicę scenariuszy albo pole scenarios."));
      scenarios = raw;
      raw.forEach((item, i) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) errors.push({ row:i+1, field:'rekord', message:tr("Oczekiwano obiektu scenariusza.") });
      });
      scenarios = raw.filter((item: unknown) => item && typeof item === 'object' && !Array.isArray(item));
    } catch (error) {
      errors.push({ row:1, field:'JSON', message:error instanceof Error ? error.message : tr("Nieprawidłowy JSON.") });
    }
  } else {
    const parsed = parseCsv(text);
    parsed.errors.forEach((e) => errors.push({ ...e, field:'CSV' }));
    const [header = [], ...body] = parsed.rows;
    const normalized = header.map((v) => v.trim());
    const missing = csvHeaders.filter((h) => !normalized.includes(h));
    const extra = normalized.filter((h, index) => !csvHeaders.includes(h as typeof csvHeaders[number]) || normalized.indexOf(h) !== index);
    if (missing.length) errors.push({ row:1, field:tr("nagłówek"), message:tr("Brak kolumn: {0}.", (missing.join(', '))) });
    if (extra.length) errors.push({ row:1, field:tr("nagłówek"), message:tr("Nieznane lub powtórzone kolumny: {0}.", (extra.join(', '))) });
    body.forEach((cells, idx) => {
      const rowNo = idx + 2;
      if (cells.length !== header.length) {
        errors.push({ row:rowNo, field:'wiersz', message:tr("Liczba pól ({0}) nie zgadza się z nagłówkiem ({1}).", (cells.length), (header.length)) });
        return;
      }
      const obj: Record<string, unknown> = {};
      header.forEach((key, i) => { obj[key.trim()] = cells[i]; });
      try {
        for (const key of ['links','attachments','clues','tips']) {
          const raw = String(obj[key] ?? '').trim();
          obj[key] = raw ? JSON.parse(raw) : [];
        }
        const activeValue = String(obj.active).trim().toLowerCase();
        if (activeValue !== 'true' && activeValue !== 'false') {
          errors.push({ row:rowNo, field:'active', message:tr("Wartość aktywności musi mieć postać true albo false.") });
          return;
        }
        obj.active = activeValue === 'true';
        scenarios.push(obj as unknown as AdminScenarioInput);
      } catch {
        errors.push({ row:rowNo, field:tr("JSON w komórce"), message:tr("Nie można odczytać pola links, attachments, clues lub tips.") });
      }
    });
  }
  if (scenarios.length > 500) errors.push({ row:501, field:'limit', message:tr("Maksymalna liczba rekordów w jednym imporcie to 500.") });
  scenarios.slice(0, 500).forEach((s, i) => {
    for (const required of ['senderName','senderEmail','subject','body','category']) {
      if (typeof s[required as keyof AdminScenarioInput] !== 'string' || !String(s[required as keyof AdminScenarioInput]).trim()) {
        errors.push({ row:i+1, field:required, message:tr("Pole {0} jest wymagane.", (labels[required] ?? required)) });
      }
    }
  });
  return { scenarios: scenarios.slice(0,500), errors };
}

function AdminTopbar({ onLogout, authenticated }: { onLogout?: () => void; authenticated: boolean }) {
  return <header className="admin-bar">
    <div className="admin-brand"><span className="admin-mark"><ShieldCheck size={18}/></span><span>PhishGuard <span style={{color:'#809594',fontWeight:500}}>{tr(" / pracownia")}</span></span></div>
    <div className="admin-bar-note"><LockKeyhole size={14}/>{tr(" Prywatny panel · dostęp kontrolowany")}</div>
    {authenticated && <button className="admin-button quiet" onClick={onLogout} data-testid="button-admin-logout"><LogOut size={15}/>{tr(" Wyloguj")}</button>}
  </header>;
}

function LoginView() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const queryClient = useQueryClient();
  const login = useLoginSimulationAdmin();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('');
    login.mutate({ data:{ password } }, {
      onSuccess: (session) => {
        if (session.authenticated) queryClient.invalidateQueries({ queryKey:getGetSimulationAdminSessionQueryKey() });
        else setError(tr("Hasło nie zostało zaakceptowane."));
      },
      onError: (err) => setError(getErrorMessage(err)),
    });
  };
  return <div className="admin-login-wrap"><form className="admin-login" onSubmit={submit}>
    <p className="admin-kicker">{tr("Strefa redakcyjna")}</p>
    <h1>{tr("Biblioteka scenariuszy")}</h1>
    <p>{tr("Zaloguj się, aby przygotowywać i porządkować bezpieczne ćwiczenia pocztowe.")}</p>
    {error && <div className="admin-notice" role="alert" data-testid="status-admin-login-error"><AlertCircle size={15}/> {error}</div>}
    <div className="admin-field"><label htmlFor="admin-password">{tr("Hasło dostępu")}</label><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e)=>setPassword(e.target.value)} required maxLength={1024} data-testid="input-admin-password"/></div>
    <button className="admin-button primary" disabled={login.isPending || !password} data-testid="button-admin-login"><KeyRound size={16}/>{login.isPending?tr("Sprawdzanie dostępu…"):tr("Wejdź do biblioteki")}</button>
    <div className="admin-login-foot"><LockKeyhole size={14}/>{tr(" Sesja chroniona ciasteczkiem. Hasło nie jest zapisywane w przeglądarce.")}</div>
  </form></div>;
}

function ScenarioEditor({ scenario, onClose, onSave, busy }: {
  scenario: AdminScenarioInput; onClose:()=>void; onSave:(value:AdminScenarioInput)=>void; busy:boolean;
}) {
  const [form, setForm] = useState<AdminScenarioInput>(()=>({...scenario}));
  const [nestedText, setNestedText] = useState<Record<string,string>>(()=>({
    links:JSON.stringify(scenario.links,null,2), attachments:JSON.stringify(scenario.attachments,null,2),
    clues:JSON.stringify(scenario.clues,null,2), tips:JSON.stringify(scenario.tips,null,2),
  }));
  const [jsonError, setJsonError] = useState('');
  const set = <K extends keyof AdminScenarioInput>(key:K,value:AdminScenarioInput[K]) => setForm((old)=>({...old,[key]:value}));
  const nested: (keyof Pick<AdminScenarioInput,'links'|'attachments'|'clues'|'tips'>)[] = ['links','attachments','clues','tips'];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setJsonError('');
    const decoded: Partial<AdminScenarioInput> = {};
    try { nested.forEach((key)=> { decoded[key]=JSON.parse(nestedText[key] || '[]'); }); }
    catch { setJsonError(tr("Jedno z pól złożonych zawiera nieprawidłowy JSON. Popraw składnię przed zapisem.")); return; }
    onSave({...form,...decoded});
  };
  return <div className="admin-overlay" role="presentation"><form className="admin-dialog" onSubmit={submit} data-testid="dialog-scenario-editor">
    <div className="admin-dialog-head"><div><h2>{scenario.senderName ? tr("Edytuj scenariusz") : tr("Nowy scenariusz")}</h2><p>{tr("Pola złożone zapisuj jako tablice JSON. Linki i treść są wyświetlane wyłącznie jako tekst.")}</p></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label={tr("Zamknij edytor")} data-testid="button-close-editor"><X size={18}/></button></div>
    <div className="admin-dialog-body">
      <div className="admin-form-grid">
        <div className="admin-form-section">{tr("Wiadomość")}</div>
        {(['senderName','senderEmail','recipient','subject','receivedAt','category'] as const).map((key)=><div className="admin-field" key={key}><label htmlFor={`field-${key}`}>{labels[key]}{['senderName','senderEmail','subject','category'].includes(key)?' *':''}</label><input id={`field-${key}`} value={form[key]} onChange={(e)=>set(key,e.target.value)} required={['senderName','senderEmail','subject','category'].includes(key)} maxLength={{senderName:300,senderEmail:320,recipient:320,subject:2000,receivedAt:100,category:100}[key]} data-testid={`input-scenario-${key}`}/></div>)}
        <div className="admin-field wide"><label htmlFor="field-senderExplanation">{labels.senderExplanation}</label><textarea id="field-senderExplanation" value={form.senderExplanation} onChange={(e)=>set('senderExplanation',e.target.value)} maxLength={2000} data-testid="input-scenario-senderExplanation"/></div>
        <div className="admin-field wide"><label htmlFor="field-body">{labels.body} *</label><textarea id="field-body" required value={form.body} onChange={(e)=>set('body',e.target.value)} maxLength={20000} data-testid="input-scenario-body"/></div>
        <div className="admin-form-section">{tr("Ocena i ustawienia")}</div>
        <div className="admin-field"><label htmlFor="field-verdict">{tr("Ocena")}</label><select id="field-verdict" value={form.verdict} onChange={(e)=>set('verdict',e.target.value as AdminScenarioInput['verdict'])} data-testid="select-scenario-verdict"><option value="safe">{tr("Bezpieczna")}</option><option value="suspicious">{tr("Podejrzana")}</option></select></div>
        <div className="admin-field"><label htmlFor="field-difficulty">{tr("Poziom trudności")}</label><select id="field-difficulty" value={form.difficulty} onChange={(e)=>set('difficulty',e.target.value as AdminScenarioInput['difficulty'])} data-testid="select-scenario-difficulty"><option value="beginner">{tr("Początkujący")}</option><option value="intermediate">{tr("Średni")}</option><option value="advanced">{tr("Zaawansowany")}</option></select></div>
        <label className="admin-check-row wide"><input type="checkbox" checked={form.active} onChange={(e)=>set('active',e.target.checked)} data-testid="checkbox-scenario-active"/>{tr(" Scenariusz aktywny w bibliotece")}</label>
        <div className="admin-form-section">{tr("Elementy analizy · format JSON")}</div>
        {nested.map((key)=><div className="admin-field" key={key}><label htmlFor={`editor-${key}`}>{labels[key]}</label><textarea className="code" id={`editor-${key}`} value={nestedText[key]} onChange={(e)=>{setNestedText((old)=>({...old,[key]:e.target.value}));setJsonError('')}} data-testid={`input-scenario-${key}`}/></div>)}
      </div>
      {jsonError && <p className="admin-notice" role="alert" data-testid="status-editor-json-error">{jsonError}</p>}
    </div>
    <div className="admin-dialog-actions"><button type="button" className="admin-button" onClick={onClose} data-testid="button-cancel-editor">{tr("Anuluj")}</button><button className="admin-button primary" disabled={busy} data-testid="button-save-scenario"><Check size={15}/>{busy?tr("Zapisywanie…"):tr("Zapisz scenariusz")}</button></div>
  </form></div>;
}

function ImportDialog({ onClose, onDone }: { onClose:()=>void; onDone:()=>void }) {
  const [file, setFile] = useState<File|null>(null);
  const [parsed, setParsed] = useState<{scenarios:AdminScenarioInput[]; errors:{row:number;field:string;message:string}[]}|null>(null);
  const [preview, setPreview] = useState<{validCount:number;duplicateCount:number;errors:{row:number;field:string;message:string}[]}|null>(null);
  const [localError,setLocalError]=useState('');
  const previewMutation=usePreviewSimulationScenarioImport();
  const importMutation=useImportSimulationScenarios();
  const runPreview=async()=>{
    setLocalError('');setPreview(null);
    if(!file)return;
    if(file.size>5*1024*1024){setLocalError(tr("Plik przekracza limit 5 MB. Wybierz mniejszy plik."));return;}
    try {
      const result=parseImportFile(file.name,await file.text());
      setParsed(result);
      if(!result.scenarios.length){setLocalError(result.errors.length?tr("Popraw błędy w pliku przed wysłaniem podglądu."):tr("Plik nie zawiera scenariuszy."));return;}
       const requestSize = new TextEncoder().encode(JSON.stringify({scenarios:result.scenarios})).length;
       if(requestSize>5*1024*1024){setLocalError(tr("Po przygotowaniu plik przekracza limit 5 MB. Podziel go na mniejsze części."));return;}
      previewMutation.mutate({data:{scenarios:result.scenarios}},{onSuccess:(res)=>setPreview(res),onError:(error)=>setLocalError(getErrorMessage(error))});
    } catch { setLocalError(tr("Nie udało się odczytać pliku. Sprawdź jego format i spróbuj ponownie.")); }
  };
  const errors=[...(parsed?.errors??[]),...(preview?.errors??[])];
  const commit=()=>{
    if(!parsed||!preview||!parsed.scenarios.length)return;
    importMutation.mutate({data:{scenarios:parsed.scenarios}},{onSuccess:()=>onDone(),onError:(error)=>setLocalError(getErrorMessage(error))});
  };
  return <div className="admin-overlay"><section className="admin-dialog" aria-labelledby="import-title" data-testid="dialog-import">
    <div className="admin-dialog-head"><div><h2 id="import-title">{tr("Importuj scenariusze")}</h2><p>{tr("Najpierw sprawdź zawartość — dopiero potem zatwierdź zapis.")}</p></div><button className="admin-icon-button" onClick={onClose} aria-label={tr("Zamknij import")} data-testid="button-close-import"><X size={18}/></button></div>
    <div className="admin-dialog-body">
      <div className="admin-file"><FileUp size={18}/><input type="file" accept=".json,.csv,application/json,text/csv" onChange={(e)=>{setFile(e.target.files?.[0]??null);setParsed(null);setPreview(null);setLocalError('')}} data-testid="input-import-file"/><button className="admin-button" type="button" onClick={runPreview} disabled={!file||previewMutation.isPending} data-testid="button-preview-import"><RotateCw size={14}/>{previewMutation.isPending?tr("Walidacja…"):tr("Sprawdź plik")}</button></div>
      <p className="admin-caution" style={{marginTop:9}}>{tr("JSON: tablica rekordów lub obiekt z polem scenarios. CSV: nagłówek wymagany; pola złożone jako JSON w komórkach. Limit 5 MB i 500 rekordów.")}</p>
      {localError&&<p className="admin-notice" role="alert" data-testid="status-import-error">{localError}</p>}
      {preview&&<div className="import-summary" data-testid="status-import-preview"><div className="import-stat"><strong>{preview.validCount}</strong>{tr(" poprawnych")}</div><div className="import-stat"><strong>{preview.duplicateCount}</strong>{tr(" duplikatów")}</div><div className="import-stat"><strong>{errors.length}</strong>{tr(" błędów")}</div></div>}
      {errors.length>0&&<div className="import-errors" role="list" aria-label={tr("Błędy walidacji")} data-testid="list-import-errors">{errors.map((error,i)=><div className="import-error" key={`${error.row}-${error.field}-${i}`} data-testid={`error-import-${i}`}><strong>{tr("Wiersz ")}{error.row||'—'}</strong><span>{error.field}</span><span>{trDisplay(error.message)}</span></div>)}</div>}
      {preview&&errors.length===0&&<p className="admin-notice info" data-testid="status-import-ready">{tr("Podgląd zakończony. ")}{preview.validCount}{tr(" rekordów zostanie przekazanych do importu.")}</p>}
    </div>
    <div className="admin-dialog-actions"><button className="admin-button" onClick={onClose} data-testid="button-cancel-import">{tr("Zamknij")}</button><button className="admin-button primary" onClick={commit} disabled={!preview||!!errors.length||importMutation.isPending} data-testid="button-commit-import"><Upload size={15}/>{importMutation.isPending?tr("Importowanie…"):tr("Zatwierdź import")}</button></div>
  </section></div>;
}

export default function SimulationAdmin() {
  const queryClient=useQueryClient();
  const [passwordless,setPasswordless]=useState(false);
  const [search,setSearch]=useState('');
  const [activeFilter,setActiveFilter]=useState<'all'|'active'|'inactive'>('all');
  const [editor,setEditor]=useState<{scenario:AdminScenarioInput; id?:string}|null>(null);
  const [deleteTarget,setDeleteTarget]=useState<AdminScenario|null>(null);
  const [importOpen,setImportOpen]=useState(false);
  const [notice,setNotice]=useState('');
  const params=useMemo(()=>({q:search.trim()||undefined,active:activeFilter==='all'?undefined:activeFilter==='active'}),[search,activeFilter]);
  const session=useGetSimulationAdminSession({query:{retry:false}});
  const authenticated=!!session.data?.authenticated||passwordless;
  const scenarios=useListSimulationScenarios(params,{query:{enabled:authenticated,queryKey:getListSimulationScenariosQueryKey(params)}});
  const create=useCreateSimulationScenario();
  const update=useUpdateSimulationScenario();
  const remove=useDeleteSimulationScenario();
  const logout=useLogoutSimulationAdmin();
  const invalidate=()=>queryClient.invalidateQueries({queryKey:getListSimulationScenariosQueryKey()});
  const save=(input:AdminScenarioInput)=>{
    setNotice('');
    const safeInput: AdminScenarioInput = {
      senderName:input.senderName,senderEmail:input.senderEmail,senderExplanation:input.senderExplanation,
      recipient:input.recipient,subject:input.subject,body:input.body,receivedAt:input.receivedAt,
      links:input.links,attachments:input.attachments,verdict:input.verdict,clues:input.clues,
      tips:input.tips,category:input.category,difficulty:input.difficulty,active:input.active,
    };
    if(editor?.id) update.mutate({id:editor.id,data:safeInput},{onSuccess:()=>{setEditor(null);invalidate()},onError:(e)=>setNotice(getErrorMessage(e))});
    else create.mutate({data:safeInput},{onSuccess:()=>{setEditor(null);invalidate()},onError:(e)=>setNotice(getErrorMessage(e))});
  };
  const exportData=()=>{
    const items=scenarios.data?.items??[];
    if(!items.length){setNotice(tr("Brak rekordów do eksportu dla wybranych filtrów."));return;}
    const data=items.map(({id: _id,createdAt:_created,updatedAt:_updated,...record})=>record);
    if(exportType==='csv')downloadFile('phishguard-scenariusze.csv','\uFEFF'+scenarioCsv(data),'text/csv;charset=utf-8');
    else downloadFile('phishguard-scenariusze.json',JSON.stringify(data,null,2),'application/json;charset=utf-8');
  };
  const [exportType,setExportType]=useState<'json'|'csv'>('json');
  const template=(kind:'json'|'csv')=>{
    const sample:AdminScenarioInput={...blankScenario(),senderName:tr("Dział Obsługi"),senderEmail:'pomoc@example.pl',subject:tr("Potwierdź ustawienia konta"),body:tr("Dzień dobry,\nprosimy o sprawdzenie ustawień konta."),category:tr("Konto"),receivedAt:'2025-01-15 09:30'};
    if(kind==='json')downloadFile('szablon-scenariusza.json',JSON.stringify([sample],null,2),'application/json');
    else downloadFile('szablon-scenariusza.csv','\uFEFF'+scenarioCsv([sample]),'text/csv;charset=utf-8');
  };
  if(session.isLoading&&!passwordless)return <div className="pg-admin"><AdminTopbar authenticated={false}/><div className="admin-state"><div className="admin-empty-mark"><LockKeyhole size={20}/></div><h2>{tr("Sprawdzamy sesję")}</h2><p>{tr("Weryfikujemy bezpieczny dostęp do biblioteki.")}</p><div className="admin-skeleton" style={{width:240,border:0}}/></div></div>;
  if(!authenticated)return <div className="pg-admin"><AdminTopbar authenticated={false}/>{session.isError&&<div className="admin-notice" style={{margin:'18px auto',maxWidth:480}} role="status" data-testid="status-session-offline">{tr("Nie udało się sprawdzić bieżącej sesji. Sprawdź konfigurację panelu i połączenie z API.")}</div>}<LoginView/></div>;
  const count=scenarios.data?.total??0;
  return <div className="pg-admin"><AdminTopbar authenticated onLogout={()=>logout.mutate(undefined,{onSuccess:()=>{setPasswordless(false);queryClient.setQueryData(getGetSimulationAdminSessionQueryKey(),{authenticated:false});queryClient.removeQueries({queryKey:getListSimulationScenariosQueryKey()});}})}/>
    <main className="admin-workspace">
      <div className="admin-heading"><div><p className="admin-kicker">{tr("Biblioteka ćwiczeń / Polska")}</p><h1>{tr("Scenariusze wiadomości")}</h1><p>{tr("Kuratoruj przykłady, które uczą uważności bez prawdziwego ryzyka.")}</p></div>
        <div className="admin-heading-actions"><button className="admin-button" onClick={()=>setImportOpen(true)} data-testid="button-open-import"><Upload size={15}/> Import</button>
          <select className="admin-control" value={exportType} onChange={(e)=>setExportType(e.target.value as 'json'|'csv')} aria-label={tr("Format eksportu")} data-testid="select-export-format"><option value="json">{tr("Eksport JSON")}</option><option value="csv">{tr("Eksport CSV")}</option></select>
          <button className="admin-button" onClick={exportData} data-testid="button-export"><ArrowDownToLine size={15}/>{tr(" Eksportuj")}</button>
          <button className="admin-button primary" onClick={()=>setEditor({scenario:blankScenario()})} data-testid="button-create-scenario"><Plus size={16}/>{tr(" Nowy scenariusz")}</button></div>
      </div>
      <p className="admin-caution" style={{marginBottom:15}}>{tr("Dane importowane i treści wiadomości pozostają nieaktywne — adresy nie są klikalne.")}</p>
      {notice&&<p className="admin-notice" role="alert" data-testid="status-admin-notice">{notice}<button className="admin-icon-button" style={{float:'right',width:25,height:25}} onClick={()=>setNotice('')} aria-label={tr("Ukryj komunikat")}><X size={14}/></button></p>}
      <section className="admin-toolbar" aria-label={tr("Filtrowanie biblioteki")}>
        <div className="admin-search"><Search size={16}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder={tr("Szukaj nadawcy, tematu lub kategorii…")} aria-label={tr("Szukaj scenariuszy")} data-testid="input-scenario-search"/></div>
        <select className="admin-control" value={activeFilter} onChange={(e)=>setActiveFilter(e.target.value as typeof activeFilter)} aria-label={tr("Filtr statusu")} data-testid="select-active-filter"><option value="all">{tr("Wszystkie statusy")}</option><option value="active">{tr("Aktywne")}</option><option value="inactive">{tr("Nieaktywne")}</option></select>
        <div className="admin-count" data-testid="text-scenario-count">{count} {count===1?tr("rekord"):count>=2&&count<=4?tr("rekordy"):tr("rekordów")}</div>
      </section>
      <section className="admin-list" aria-label={tr("Lista scenariuszy")}>
        <div className="admin-list-head"><span>{tr("Nadawca / temat")}</span><span>{tr("Kategoria")}</span><span>{tr("Poziom")}</span><span>Status</span><span>{tr("Akcje")}</span></div>
        {scenarios.isLoading?<><div className="admin-skeleton"/><div className="admin-skeleton"/><div className="admin-skeleton"/></>:
          scenarios.isError?<div className="admin-state" data-testid="status-list-error"><div className="admin-empty-mark"><AlertCircle size={20}/></div><h2>{tr("Nie można wczytać biblioteki")}</h2><p>{getErrorMessage(scenarios.error)}</p><button className="admin-button" onClick={()=>scenarios.refetch()} data-testid="button-retry-list"><RotateCw size={15}/>{tr(" Spróbuj ponownie")}</button></div>:
          !scenarios.data?.items.length?<div className="admin-empty" data-testid="status-scenario-empty"><div className="admin-empty-mark"><ClipboardList size={21}/></div><h2>{search||activeFilter!=='all'?tr("Nie znaleziono scenariuszy"):tr("Biblioteka jest gotowa na pierwszy wpis")}</h2><p>{search||activeFilter!=='all'?tr("Zmień frazę wyszukiwania lub filtr statusu."):tr("Dodaj pierwszy przykład albo zaimportuj przygotowany plik JSON lub CSV.")}</p>{!search&&activeFilter==='all'&&<button className="admin-button primary" onClick={()=>setEditor({scenario:blankScenario()})} data-testid="button-create-first"><CirclePlus size={16}/>{tr(" Dodaj scenariusz")}</button>}</div>:
          scenarios.data.items.map((item)=> <article className="scenario-row" key={item.id} data-testid={`row-scenario-${item.id}`}>
            <div className="scenario-main"><strong title={item.subject} data-testid={`text-scenario-subject-${item.id}`}>{item.subject}</strong><span>{item.senderName} · {item.senderEmail}</span></div>
            <div className="scenario-category">{item.category}</div><div className="scenario-level">{item.difficulty==='beginner'?tr("Początkujący"):item.difficulty==='intermediate'?tr("Średni"):tr("Zaawansowany")}</div>
            <span className={`status-pill ${item.active?'on':''}`} data-testid={`status-scenario-${item.id}`}>{item.active?tr("Aktywny"):tr("Nieaktywny")}</span>
            <div className="scenario-actions">
              <button className="admin-icon-button" aria-label={tr("Edytuj {0}", (item.subject))} title={tr("Edytuj")} onClick={()=>setEditor({scenario:item,id:item.id})} data-testid={`button-edit-${item.id}`}><Pencil size={15}/></button>
              <button className="admin-icon-button" aria-label={item.active?tr("Dezaktywuj"):tr("Aktywuj")} title={item.active?tr("Dezaktywuj"):tr("Aktywuj")} onClick={()=>update.mutate({id:item.id,data:{active:!item.active}},{onSuccess:invalidate,onError:(e)=>setNotice(getErrorMessage(e))})} data-testid={`button-toggle-active-${item.id}`}>{item.active?<Archive size={15}/>:<Check size={15}/>}</button>
              <button className="admin-icon-button remove" aria-label={tr("Usuń {0}", (item.subject))} title={tr("Usuń")} onClick={()=>setDeleteTarget(item)} data-testid={`button-delete-${item.id}`}><Trash2 size={15}/></button>
            </div>
          </article>)}
      </section>
      <div style={{display:'flex',justifyContent:'space-between',gap:14,flexWrap:'wrap',marginTop:13,color:'#6a8180',fontSize:11}}>
        <span>{tr("Eksport obejmuje wyłącznie aktualnie odfiltrowane rekordy z listy.")}</span>
        <div style={{display:'flex',gap:12}}><button className="admin-icon-button" style={{width:'auto',height:'auto',fontSize:11}} onClick={()=>template('json')} data-testid="button-template-json"><FileJson2 size={13}/>{tr(" Pobierz wzór JSON")}</button><button className="admin-icon-button" style={{width:'auto',height:'auto',fontSize:11}} onClick={()=>template('csv')} data-testid="button-template-csv"><FileUp size={13}/>{tr(" Pobierz wzór CSV")}</button></div>
      </div>
    </main>
    {editor&&<ScenarioEditor scenario={editor.scenario} onClose={()=>setEditor(null)} onSave={save} busy={create.isPending||update.isPending}/>}
    {deleteTarget&&<div className="admin-overlay"><section className="admin-dialog compact" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" data-testid="dialog-delete-confirm"><div className="admin-dialog-head"><div><h2 id="delete-title">{tr("Usunąć scenariusz?")}</h2><p>{tr("Tej operacji nie można cofnąć.")}</p></div><button className="admin-icon-button" onClick={()=>setDeleteTarget(null)} aria-label={tr("Zamknij potwierdzenie")} data-testid="button-close-delete"><X size={18}/></button></div><div className="admin-dialog-body"><p style={{margin:0,color:'#526d6d'}}>{tr("Zostanie usunięty wpis ")}<strong>{deleteTarget.subject}</strong>{tr(" od ")}{deleteTarget.senderName}.</p></div><div className="admin-dialog-actions"><button className="admin-button" onClick={()=>setDeleteTarget(null)} data-testid="button-cancel-delete">{tr("Zachowaj")}</button><button className="admin-button danger" disabled={remove.isPending} onClick={()=>remove.mutate({id:deleteTarget.id},{onSuccess:()=>{setDeleteTarget(null);invalidate()},onError:(e)=>{setNotice(getErrorMessage(e));setDeleteTarget(null)}})} data-testid="button-confirm-delete"><Trash2 size={15}/>{remove.isPending?tr("Usuwanie…"):tr("Usuń scenariusz")}</button></div></section></div>}
    {importOpen&&<ImportDialog onClose={()=>setImportOpen(false)} onDone={()=>{setImportOpen(false);invalidate();setNotice(tr("Import scenariuszy zakończony."))}}/>}
  </div>;
}

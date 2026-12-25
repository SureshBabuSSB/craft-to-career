import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, FileText, ShieldCheck, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResumeShell } from '@/components/resumes/ResumeShell';
import { uploadResume } from '@/lib/resume.functions';
import { resumeDetailsSchema, resumeFileError } from '@/lib/resume';
export const Route = createFileRoute('/sending-file')({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: 'Share Your Resume | Craft to Career' },
    { name: 'description', content: 'Submit your PDF resume privately for a Craft to Career webinar review.' },
    { property: 'og:title', content: 'Share Your Resume | Craft to Career' },
    { property: 'og:description', content: 'Submit your resume for a live webinar review.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' },
  ] }), component: SendingFile,
});
function SendingFile() {
  const [step, setStep] = useState(0); const [name, setName] = useState(''); const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false); const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [drag, setDrag] = useState(false);
  const picker = useRef<HTMLInputElement>(null); const submitResume = useServerFn(uploadResume);
  function choose(next: File | undefined) { if (!next) return; const issue = resumeFileError(next.name, next.type, next.size); setError(issue ?? ''); setFile(issue ? null : next); }
  function next(e: FormEvent) { e.preventDefault(); const result = resumeDetailsSchema.safeParse({ name, phone }); if (!result.success) { setError(result.error.issues[0]?.message ?? 'Check your details.'); return; } setError(''); setStep(1); }
  async function send() {
    if (!file || !consent || busy) return; setBusy(true); setError('');
    const data = new FormData(); data.set('name', name); data.set('phone', phone); data.set('consent', 'yes'); data.set('file', file);
    try { await submitResume({ data }); setStep(3); setFile(null); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to upload. Please try again.'); }
    finally { setBusy(false); }
  }
  return <ResumeShell><main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
    {step < 3 && <ol className="mb-10 flex items-center gap-3 text-xs sm:gap-5" aria-label="Upload progress">{['Your details', 'Review consent', 'Upload resume'].map((label, i) => <li key={label} className={`flex flex-1 items-center gap-2 ${i === step ? 'font-semibold text-foreground' : 'text-muted-foreground'}`} aria-current={i === step ? 'step' : undefined}><span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${i <= step ? 'bg-ink text-ink-foreground' : 'bg-muted'}`}>{i < step ? <Check className="size-4" /> : i + 1}</span><span>{label}</span></li>)}</ol>}
    {step === 0 && <><p className="text-sm font-semibold text-primary-strong">LIVE WEBINAR</p><h1 className="mt-3 text-3xl font-bold sm:text-4xl">Share your resume</h1><p className="mt-4 text-muted-foreground">Send your resume to the Craft to Career team for feedback.</p><form onSubmit={next} className="mt-8 space-y-6"><div><label htmlFor="resume-name" className="mb-2 block text-sm font-medium">Full name</label><Input id="resume-name" autoComplete="name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} className="h-12 bg-card" /></div><div><label htmlFor="resume-phone" className="mb-2 block text-sm font-medium">Mobile number</label><div className="flex items-center gap-3"><span className="text-sm text-muted-foreground">+91</span><Input id="resume-phone" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={10} value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, ''))} className="h-12 bg-card" /></div></div><Button type="submit" size="lg" className="w-full">Continue <ArrowRight /></Button></form></>}
    {step === 1 && <><ShieldCheck className="mb-5 size-10 text-primary-strong" /><h1 className="text-3xl font-bold">Before you share</h1><div className="mt-6 space-y-4 text-sm leading-7 text-muted-foreground"><p>Your resume is stored privately. Only authorised Craft to Career reviewers can open it.</p><p>By submitting, you allow our team to review your resume and, if selected, display it during the live webinar. Other attendees may see information on the displayed resume.</p><p>Please remove your address, identity numbers and any other sensitive information before uploading. Do not include confidential employer or client information.</p><p>For removal requests, email support.crafttocareer@gmail.com. No online service can guarantee absolute security.</p></div><label className="mt-7 flex cursor-pointer items-start gap-3 text-sm leading-6"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 size-4 accent-primary" />I agree to the review terms and confirm this resume is mine to share.</label><div className="mt-8 flex gap-3"><Button variant="outline" onClick={() => setStep(0)}><ArrowLeft />Back</Button><Button className="flex-1" size="lg" disabled={!consent} onClick={() => setStep(2)}>Continue <ArrowRight /></Button></div></>}
    {step === 2 && <><h1 className="text-3xl font-bold">Upload your resume</h1><p className="mt-3 text-sm text-muted-foreground">{name} · +91 {phone}</p><div className={`mt-7 rounded-lg border-2 border-dashed px-5 py-10 text-center ${drag ? 'border-primary bg-accent' : 'border-border bg-card'}`} onDragOver={e => { e.preventDefault(); if (!busy) setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); if (!busy) choose(e.dataTransfer.files[0]); }}><Upload className="mx-auto mb-4 size-9 text-primary-strong" /><p className="font-medium">Drag your resume here</p><p className="mt-2 text-sm text-muted-foreground">PDF only, maximum 5 MB</p><Button variant="outline" className="mt-5" disabled={busy} onClick={() => picker.current?.click()}>Select file</Button><input ref={picker} type="file" accept="application/pdf,.pdf" aria-label="Select resume PDF" className="sr-only" disabled={busy} onChange={e => choose(e.target.files?.[0])} /></div>{file && <div className="mt-4 flex items-center gap-3 rounded-md border border-border bg-card p-4"><FileText className="size-6 shrink-0 text-primary-strong" /><div className="min-w-0 flex-1"><p className="break-all text-sm font-medium">{file.name}</p><p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p></div><Button variant="ghost" size="icon" aria-label="Remove file" disabled={busy} onClick={() => setFile(null)}><X /></Button></div>}<div className="mt-6 flex gap-3"><Button variant="outline" disabled={busy} onClick={() => setStep(1)}><ArrowLeft />Back</Button><Button size="lg" className="flex-1" disabled={!file || !consent || busy} onClick={send}>{busy ? 'Uploading…' : 'Send resume'}<Upload /></Button></div><p className="mt-4 text-center text-xs text-muted-foreground">{busy ? 'Please keep this page open until the upload finishes.' : 'Shared privately with the Craft to Career review team.'}</p></>}
    {step === 3 && <div className="py-8 text-center"><CheckCircle2 className="mx-auto size-14 text-primary-strong" /><h1 className="mt-6 text-3xl font-bold">Resume received</h1><p className="mt-4 leading-7 text-muted-foreground">Thank you, {name}. Your resume has been shared with our review team. You can return to the webinar.</p><Button variant="outline" className="mt-8" onClick={() => { setStep(0); setConsent(false); setName(''); setPhone(''); }}>Submit another resume</Button></div>}
    {error && <p role="alert" className="mt-5 text-sm text-destructive">{error}</p>}
  </main></ResumeShell>;
}

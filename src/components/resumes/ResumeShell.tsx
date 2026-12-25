import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { LockKeyhole } from 'lucide-react';
import logo from '@/assets/logo-dark.svg';
export function ResumeShell({ children, reviewer = false }: { children: ReactNode; reviewer?: boolean }) {
  return <div className="min-h-screen bg-background text-foreground"><header className="border-b border-border bg-card"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8"><Link to="/" aria-label="Craft to Career home"><img src={logo} alt="Craft to Career" className="h-12 w-32 object-contain" /></Link><span className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><LockKeyhole className="size-4 text-primary-strong" />{reviewer ? 'Reviewer workspace' : 'Webinar resume review'}</span></div></header>{children}<footer className="mx-auto max-w-6xl px-5 py-8 text-xs text-muted-foreground">Craft to Career · support.crafttocareer@gmail.com</footer></div>;
}

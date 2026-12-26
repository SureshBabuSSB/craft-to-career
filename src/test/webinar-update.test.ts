import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
const mocks = vi.hoisted(() => ({ from: vi.fn(), admin: vi.fn(), send: vi.fn(), headers: vi.fn(), template: vi.fn(), replies: [] as Array<{data: unknown; error: unknown; count?: number}> }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {from:mocks.from} }));
vi.mock('@/lib/welcome-admin.server', () => ({requireWelcomeAdmin:mocks.admin}));
vi.mock('@/lib/gmail.server', () => ({gmailHeaders:mocks.headers,sendGmail:mocks.send,GmailRejected:class extends Error{}}));
vi.mock('@/lib/webinar-email', () => ({webinarUpdateEmail:mocks.template}));
vi.mock('@/lib/welcome-email', () => ({emailMime:vi.fn(()=>'mime')}));
import { sendWebinarUpdateEmails } from '@/lib/webinar-update.server';
import { addManualWebinarAttendee } from '@/lib/webinar-email.server';
const client = {} as SupabaseClient<Database>;
const input = {language:'Tamil' as const,requestId:'request',ids:['selected'],subject:'Time changed',message:'The session is now at 7 PM.',cancelReminders:false,confirmed:true as const};
const person = {id:'selected',name:'Selected',email:'person@example.com',meet_sent_at:'2026-12-19T07:00:00Z'};
function reply(data:unknown,error:unknown=null,count?:number){mocks.replies.push({data,error,...(count === undefined ? {} : {count})});}
beforeEach(()=>{
  vi.clearAllMocks(); mocks.replies.length=0; mocks.admin.mockResolvedValue(undefined); mocks.headers.mockResolvedValue({}); mocks.send.mockResolvedValue('mail'); mocks.template.mockReturnValue({subject:input.subject,text:input.message,html:input.message});
  mocks.from.mockImplementation(()=>{
    const response=mocks.replies.shift(); if(!response)throw new Error('Unexpected database call');
    const chain:Record<string,unknown>={};
    for(const method of ['select','in','eq','not','insert','update'])chain[method]=vi.fn(()=>chain);
    chain['single']=chain['maybeSingle']=()=>Promise.resolve(response);
    chain['then']=(resolve:(v:unknown)=>unknown)=>Promise.resolve(response).then(resolve);
    return chain;
  });
});
describe('Explicit webinar announcements',()=>{
  it('sends an update to a selected previously emailed person without resetting reminder history',async()=>{
    reply([person]);reply({id:'claim'});reply(null);
    const r=await sendWebinarUpdateEmails(client,'admin',input);
    expect(r.sent).toBe(1);expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.template).toHaveBeenCalledWith({name:'Selected',subject:input.subject,message:input.message});
    expect(mocks.from.mock.calls.map(c=>c[0])).not.toContain('webinar_meet_deliveries');
    expect(mocks.admin).toHaveBeenCalledWith(client,'admin');
  });
  it('requires admin access before reading recipients',async()=>{
    mocks.admin.mockRejectedValue(new Error('Admin access required'));
    await expect(sendWebinarUpdateEmails(client,'other',input)).rejects.toThrow('Admin');
    expect(mocks.from).not.toHaveBeenCalled();expect(mocks.send).not.toHaveBeenCalled();
  });
  it('does not resend the same request after a double click',async()=>{
    reply([person]);reply(null,{code:'23505'});reply({status:'sent'});
    expect((await sendWebinarUpdateEmails(client,'admin',input)).sent).toBe(1);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it('marks ambiguous Gmail failures uncertain instead of automatically retrying',async()=>{
    reply([person]);reply({id:'claim'});reply(null);mocks.send.mockRejectedValue(new Error('timeout'));
    const r=await sendWebinarUpdateEmails(client,'admin',input);
    expect(r.uncertain).toEqual(['Selected']);expect(r.sent).toBe(0);expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it('cancels selected pending reminders only when explicitly requested',async()=>{
    reply([person]);reply([{id:'reminder'}]);reply(null,null,0);reply({id:'claim'});reply(null);
    const r=await sendWebinarUpdateEmails(client,'admin',{...input,cancelReminders:true});
    expect(r.cancelled).toBe(1);expect(r.sent).toBe(1);
    expect(mocks.from.mock.calls.map(c=>c[0])).toContain('webinar_meet_deliveries');
  });
  it('sends nothing for unavailable selected emails',async()=>{
    reply([]);const r=await sendWebinarUpdateEmails(client,'admin',input);
    expect(r.skipped).toBe(1);expect(mocks.send).not.toHaveBeenCalled();
  });
});

describe('Manual webinar attendee entry', () => {
  it('adds a manual attendee for the current language session when not already listed', async () => {
    reply({ webinar_date: '2026-12-26' });
    reply(null);
    reply({ id: 'new-id', name: 'Kavya', email: 'kavya@example.com' });
    const res = await addManualWebinarAttendee(client, 'admin', { language: 'Tamil', name: 'Kavya', email: 'Kavya@Example.com' });
    expect(res).toEqual({ row: { id: 'new-id', name: 'Kavya', email: 'kavya@example.com' }, alreadyExists: false });
    expect(mocks.admin).toHaveBeenCalledWith(client, 'admin');
  });
  it('rejects adding an attendee without admin access', async () => {
    mocks.admin.mockRejectedValue(new Error('Admin access required'));
    await expect(addManualWebinarAttendee(client, 'visitor', { language: 'Tamil', name: 'Kavya', email: 'kavya@example.com' })).rejects.toThrow('Admin');
  });
});
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/site.functions', () => ({ getSiteSettings: vi.fn() }));
import { announcementFor, type SiteSettings } from '@/lib/site';

const webinar = { title: 'English session', date: '2026-12-06', start_time: '18:30:00', details: '', seat_cap: 30, seats_left: 10, registration_open: true };
const settings: SiteSettings = { webinar, webinar_ta: { ...webinar, title: 'Tamil session', date: '2026-12-07', start_time: '19:00:00' }, pricing: null, banner: { headline: 'Old title', text: 'Old date', cta_label: 'Sign up', cta_url: '/webinar#apply', version: 1, webinar_language: 'English' } };

describe('Homepage webinar selection', () => {
  it('uses English published details and links to the English page', () => {
    expect(announcementFor(settings)).toMatchObject({ headline: 'English session', text: '6 December, 6:30 PM IST', cta_url: '/webinar' });
  });
  it('uses Tamil published details and links to Tamil without opening signup', () => {
    expect(announcementFor({ ...settings, banner: { headline: '', text: '', cta_label: '', cta_url: '', version: 1, webinar_language: 'Tamil' } })).toMatchObject({ headline: 'Tamil session', text: '7 December, 7:00 PM IST', cta_url: '/webinar?lang=tamil' });
  });
  it('never substitutes English when the selected Tamil webinar is unpublished', () => {
    expect(announcementFor({ ...settings, webinar_ta: null, banner: { headline: '', text: '', cta_label: '', cta_url: '', version: 1, webinar_language: 'Tamil' } })).toBeNull();
  });
  it('keeps a switched-off banner off', () => {
    expect(announcementFor({ ...settings, banner: null })).toBeNull();
  });
  it('preserves the existing announcement until a webinar selection is saved', () => {
    const banner = { headline: 'Custom', text: 'Announcement', cta_label: 'View', cta_url: '/webinar', version: 1 };
    expect(announcementFor({ ...settings, banner })).toEqual(banner);
  });
});
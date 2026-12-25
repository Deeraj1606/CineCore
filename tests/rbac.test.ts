import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_LIST,
  canAccessHub,
  canAccessPage,
  needsGoogleDrivePrompt,
  resolvePermissions,
} from '../src/utils/rbac';
import { convertCurrency, formatConvertedMoney, type FxRatesSnapshot } from '../src/services/currencyService';

const SAMPLE_FX: FxRatesSnapshot = {
  base: 'INR',
  rates: {
    INR: 1,
    USD: 0.012,
    EUR: 0.011,
    GBP: 0.0095,
  },
  fetchedAt: '2026-12-26T00:00:00.000Z',
  source: 'live',
};

describe('RBAC permissions & role invariants', () => {
  it('blocks Producer from Story & Main Draft even when overrides attempt to grant them', () => {
    const prod = resolvePermissions('producer', {
      storyAccess: true,
      mainDraftEdit: true,
    });
    assert.equal(prod.storyAccess, false);
    assert.equal(prod.mainDraftEdit, false);
    assert.equal(prod.scriptEdit, false);
    assert.equal(prod.budgetAccess, true);
    assert.equal(prod.contactsAccess, true);
    assert.equal(prod.accessControl, true);

    assert.equal(canAccessPage('story', 'producer', prod), false);
    assert.equal(canAccessPage('flow', 'producer', prod), false);
    assert.equal(canAccessPage('arcs', 'producer', prod), false);
    assert.equal(canAccessPage('links', 'producer', prod), false);
    assert.equal(canAccessPage('nexus', 'producer', prod), false);
    assert.equal(canAccessPage('characters', 'producer', prod), false);
    assert.equal(canAccessPage('budget', 'producer', prod), true);
    assert.equal(canAccessPage('contacts', 'producer', prod), true);
    assert.equal(canAccessPage('access', 'producer', prod), true);
  });

  it('allows 1st AD to read & comment on script and edit docs, never edit script directly', () => {
    const ad = DEFAULT_ROLE_PERMISSIONS.ad_chief;
    assert.equal(ad.scriptRead, true);
    assert.equal(ad.scriptComment, true);
    assert.equal(ad.scriptEdit, false);
    assert.equal(ad.mainDraftEdit, false);
    assert.equal(ad.docsEdit, true);
    assert.equal(canAccessPage('screenplay', 'ad_chief', ad), true);
    assert.equal(canAccessPage('budget', 'ad_chief', ad), false);
  });

  it('restricts Main Draft lock strictly to Director across all roles', () => {
    for (const role of ROLE_LIST) {
      const resolved = resolvePermissions(role, { mainDraftEdit: true });
      assert.equal(resolved.mainDraftEdit, role === 'director', `Role ${role} mainDraftEdit invariant failed`);
    }
  });

  it('restricts Contacts directory strictly to Director, Producer, and Actor', () => {
    const allowed = new Set(ROLE_LIST.filter((r) => DEFAULT_ROLE_PERMISSIONS[r].contactsAccess));
    assert.deepEqual(allowed, new Set(['director', 'producer', 'actor']));
    assert.equal(canAccessPage('contacts', 'actor', DEFAULT_ROLE_PERMISSIONS.actor), true);
    assert.equal(canAccessPage('contacts', 'crew', DEFAULT_ROLE_PERMISSIONS.crew), false);
    assert.equal(canAccessPage('contacts', 'dp', DEFAULT_ROLE_PERMISSIONS.dp), false);
  });

  it('prompts Google Drive connection on signup strictly for Director and Editor', () => {
    const prompted = new Set(ROLE_LIST.filter((r) => needsGoogleDrivePrompt(r)));
    assert.deepEqual(prompted, new Set(['director', 'editor']));
  });

  it('scopes hub visibility cleanly for specialized roles', () => {
    assert.equal(canAccessHub('write', 'props', DEFAULT_ROLE_PERMISSIONS.props), false);
    assert.equal(canAccessHub('chars', 'props', DEFAULT_ROLE_PERMISSIONS.props), true);
    assert.equal(canAccessHub('shoot', 'actor', DEFAULT_ROLE_PERMISSIONS.actor), true);
    assert.equal(canAccessHub('write', 'writer', DEFAULT_ROLE_PERMISSIONS.writer), true);
  });

  it('enables Portfolio & Opportunities for all roles while isolating voice_artist from script/story/contacts', () => {
    const voice = DEFAULT_ROLE_PERMISSIONS.voice_artist;
    assert.equal(voice.storyAccess, false);
    assert.equal(voice.scriptEdit, false);
    assert.equal(voice.mainDraftEdit, false);
    assert.equal(voice.contactsAccess, false);
    assert.equal(canAccessPage('portfolio', 'voice_artist', voice), true);
    assert.equal(canAccessPage('opportunities', 'voice_artist', voice), true);
    assert.equal(canAccessPage('portfolio', 'actor', DEFAULT_ROLE_PERMISSIONS.actor), true);
    assert.equal(canAccessPage('opportunities', 'actor', DEFAULT_ROLE_PERMISSIONS.actor), true);
    for (const role of ROLE_LIST) {
      assert.equal(canAccessPage('portfolio', role, DEFAULT_ROLE_PERMISSIONS[role]), true);
      assert.equal(canAccessPage('opportunities', role, DEFAULT_ROLE_PERMISSIONS[role]), true);
    }
  });
});

describe('Currency conversion & INR formatting', () => {
  it('converts INR <-> USD accurately via INR pivot snapshot', () => {
    const usd = convertCurrency(10_00_000, 'INR', 'USD', SAMPLE_FX);
    assert.equal(Math.round(usd), 12000);

    const backInr = convertCurrency(usd, 'USD', 'INR', SAMPLE_FX);
    assert.equal(Math.round(backInr), 10_00_000);

    const eurFromUsd = convertCurrency(12000, 'USD', 'EUR', SAMPLE_FX);
    assert.equal(Math.round(eurFromUsd), 11000);
  });

  it('preserves exact amount when source and target currencies match', () => {
    assert.equal(convertCurrency(250000, 'INR', 'INR', SAMPLE_FX), 250000);
  });

  it('formats Indian Rupee grouping (Lakhs/Crores) and live converted USD', () => {
    const inrStr = formatConvertedMoney(10_00_000, 'INR', 'INR', SAMPLE_FX);
    assert.match(inrStr, /₹/);
    assert.match(inrStr, /10,00,000/);

    const usdStr = formatConvertedMoney(10_00_000, 'INR', 'USD', SAMPLE_FX);
    assert.match(usdStr, /\$/);
    assert.match(usdStr, /12,000/);
  });
});

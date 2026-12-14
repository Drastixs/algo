import { instagram } from '../../platforms/instagram';
import { linkedin } from '../../platforms/linkedin';
import { x } from '../../platforms/x';
import { youtube } from '../../platforms/youtube';
import { addAccounts, handleFromInput, handleFromPath, removeAccount, type Account } from '../allowlist';

describe('handleFromPath', () => {
  it('reads YouTube handles and channel ids', () => {
    expect(handleFromPath(youtube, '/@MKBHD/videos')).toBe('@mkbhd');
    expect(handleFromPath(youtube, '/channel/UCabc')).toBe('channel/ucabc');
    expect(handleFromPath(youtube, '/watch')).toBeNull();
  });

  it('reads X handles and ignores app sections', () => {
    expect(handleFromPath(x, '/Jack')).toBe('jack');
    expect(handleFromPath(x, '/jack/status/123')).toBe('jack');
    expect(handleFromPath(x, '/home')).toBeNull();
    expect(handleFromPath(x, '/i/flow/login')).toBeNull();
  });

  it('reads LinkedIn people and companies', () => {
    expect(handleFromPath(linkedin, '/in/Jane-Doe/')).toBe('in/jane-doe');
    expect(handleFromPath(linkedin, '/company/acme/posts')).toBe('company/acme');
    expect(handleFromPath(linkedin, '/feed/')).toBeNull();
  });

  it('reads Instagram profiles but not posts', () => {
    expect(handleFromPath(instagram, '/natgeo/')).toBe('natgeo');
    expect(handleFromPath(instagram, '/p/abc123/')).toBeNull();
    expect(handleFromPath(instagram, '/explore/')).toBeNull();
  });
});

describe('handleFromInput', () => {
  it('accepts a username with or without @', () => {
    expect(handleFromInput(youtube, 'mkbhd')).toBe('@mkbhd');
    expect(handleFromInput(youtube, '@mkbhd')).toBe('@mkbhd');
    expect(handleFromInput(x, '@Jack')).toBe('jack');
    expect(handleFromInput(instagram, 'natgeo')).toBe('natgeo');
    expect(handleFromInput(linkedin, 'jane-doe')).toBe('in/jane-doe');
  });

  it('accepts a full URL or a path', () => {
    expect(handleFromInput(youtube, 'https://www.youtube.com/@mkbhd/featured')).toBe('@mkbhd');
    expect(handleFromInput(x, 'https://x.com/jack?s=20')).toBe('jack');
    expect(handleFromInput(linkedin, 'company/acme')).toBe('company/acme');
  });

  it('rejects input that is not an account', () => {
    expect(handleFromInput(x, '')).toBeNull();
    expect(handleFromInput(x, 'home')).toBeNull();
    expect(handleFromInput(x, 'not a handle')).toBeNull();
  });
});

describe('addAccounts and removeAccount', () => {
  const a: Account = { handle: 'a', name: 'A', addedAt: 1 };
  const b: Account = { handle: 'b', name: 'B', addedAt: 2 };

  it('adds new accounts and skips ones already listed', () => {
    expect(addAccounts([a], [b, { ...a, name: 'Other' }, b])).toEqual([a, b]);
  });

  it('removes an account by handle', () => {
    expect(removeAccount([a, b], 'a')).toEqual([b]);
  });
});

import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL, FAQ, mailtoUrl, privacyUrl } from './help';

describe('help helpers', () => {
  it('builds the policy url from the server base', () => {
    expect(privacyUrl('https://myth.xlabrnd.com/')).toBe('https://myth.xlabrnd.com/privacy.html');
    expect(privacyUrl('http://192.168.1.5:8765')).toBe('http://192.168.1.5:8765/privacy.html');
    expect(privacyUrl(null)).toBe('privacy.html');
    expect(privacyUrl('javascript:alert(1)')).toBe('privacy.html');
  });
  it('has a contact mailto and a non-empty FAQ', () => {
    expect(mailtoUrl()).toBe(`mailto:${CONTACT_EMAIL}?subject=G%C3%B3p%20%C3%BD%20MythLab`);
    expect(FAQ.length).toBeGreaterThan(3);
  });
});

import { describe, expect, it } from 'vitest';
import { passwordStrength } from '../../components/admin/PasswordGuard';

describe('force du mot de passe', () => {
  it('court = trop court ; phrase longue et variée = très bon', () => {
    expect(passwordStrength('abc').label).toBe('Trop court');
    expect(passwordStrength('gateaufraise').score).toBeLessThan(
      passwordStrength('Gateau-Fraise-2026').score
    );
    expect(passwordStrength('Gateau-Fraise-2026').label).toBe('Très bon');
    expect(passwordStrength('').label).toBe('');
  });
});

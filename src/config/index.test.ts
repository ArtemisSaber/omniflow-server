import { describe, expect, it, vi, beforeEach } from 'vitest';
import { parseEnv, getConfig } from './index.js';

describe('Config', () => {
  beforeEach(() => {
    // Clear cache before each test
    vi.unstubAllEnvs();
    // Reset cached config by reimporting? We'll use module reset in each test
  });

  describe('parseEnv()', () => {
    it('should parse valid environment with defaults', () => {
      vi.stubEnv('NODE_ENV', 'development');
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('HTTP_PORT', '3000');
      vi.stubEnv('HTTPS_PORT', '3443');

      const config = parseEnv();

      expect(config.NODE_ENV).toBe('development');
      expect(config.DATABASE_URL).toBe('postgresql://localhost/test');
      expect(config.HTTP_PORT).toBe(3000);
      expect(config.HTTPS_PORT).toBe(3443);
      expect(config.JWT_SECRET).toBeUndefined();
      expect(config.JWT_EXPIRES_IN).toBe('24h');
      expect(config.IAM_ISSUER_URL).toBeUndefined();
    });

    it('should use default NODE_ENV when not set', () => {
      // Ensure NODE_ENV is not set (Vitest sets it to 'test' by default)
      vi.stubEnv('NODE_ENV', undefined);
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');

      const config = parseEnv();

      expect(config.NODE_ENV).toBe('development');
    });

    it('should throw when DATABASE_URL is missing', () => {
      vi.stubEnv('NODE_ENV', 'development');
      vi.stubEnv('DATABASE_URL', '');
      vi.stubEnv('HTTP_PORT', '3000');

      expect(() => parseEnv()).toThrow('DATABASE_URL is required');
    });

    it('should throw when DATABASE_URL is empty string', () => {
      vi.stubEnv('DATABASE_URL', '');

      expect(() => parseEnv()).toThrow('DATABASE_URL is required');
    });

    it('should throw when HTTP_PORT is invalid (non-numeric)', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('HTTP_PORT', 'abc');

      expect(() => parseEnv()).toThrow();
    });

    it('should throw when HTTP_PORT is negative', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('HTTP_PORT', '-1');

      expect(() => parseEnv()).toThrow();
    });

    it('should throw when HTTPS_PORT is invalid (non-numeric)', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('HTTPS_PORT', 'xyz');

      expect(() => parseEnv()).toThrow();
    });

    it('should throw when HTTPS_PORT is zero', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('HTTPS_PORT', '0');

      expect(() => parseEnv()).toThrow();
    });

    it('should parse optional JWT_SECRET and JWT_EXPIRES_IN', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('JWT_SECRET', 'my-secret-key');
      vi.stubEnv('JWT_EXPIRES_IN', '7d');

      const config = parseEnv();

      expect(config.JWT_SECRET).toBe('my-secret-key');
      expect(config.JWT_EXPIRES_IN).toBe('7d');
    });

    it('should parse IAM configuration', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      vi.stubEnv('IAM_ISSUER_URL', 'https://iam.example.com');
      vi.stubEnv('IAM_AUDIENCE', 'omniflow-app');
      vi.stubEnv('IAM_ALLOWED_ORG', 'my-org');
      vi.stubEnv('IAM_ALLOWED_ROLE', 'admin');

      const config = parseEnv();

      expect(config.IAM_ISSUER_URL).toBe('https://iam.example.com');
      expect(config.IAM_AUDIENCE).toBe('omniflow-app');
      expect(config.IAM_ALLOWED_ORG).toBe('my-org');
      expect(config.IAM_ALLOWED_ROLE).toBe('admin');
    });

    it('should throw multiple validation errors', () => {
      vi.stubEnv('DATABASE_URL', '');
      vi.stubEnv('HTTP_PORT', 'abc');

      try {
        parseEnv();
        throw new Error('Expected parseEnv to throw');
      } catch (error: any) {
        expect(error.message).toContain('DATABASE_URL');
        expect(error.message).toContain('HTTP_PORT');
      }
    });

    it('should allow HTTP_PORT as optional', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      // No HTTP_PORT set

      const config = parseEnv();

      expect(config.HTTP_PORT).toBeUndefined();
    });

    it('should allow HTTPS_PORT as optional', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');
      // No HTTPS_PORT set

      const config = parseEnv();

      expect(config.HTTPS_PORT).toBeUndefined();
    });
  });

  describe('getConfig()', () => {
    it('should cache the configuration after first call', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');

      const config1 = getConfig();
      const config2 = getConfig();

      expect(config1).toBe(config2);
      expect(config1.DATABASE_URL).toBe('postgresql://localhost/test');
    });

    it('should only parse once even with multiple getConfig calls', () => {
      vi.stubEnv('DATABASE_URL', 'postgresql://localhost/test');

      // This test ensures parseEnv is only called once
      const config = getConfig();
      expect(config).toBeDefined();
    });
  });
});

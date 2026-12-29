import { expect, test } from '@playwright/test';
import { getModuleUrl } from '../lib/domain';
import { getNotificationTarget } from '../lib/notification-navigation';
import type { TenantConfig } from '../lib/tenant-config';

test('module navigation uses the mapped custom hostname', () => {
  const config: TenantConfig = {
    baseDomains: ['poltekindonusa.ac.id'],
    reservedSubdomains: ['sso'],
    domainMap: {
      'spmb-new.poltekindonusa.ac.id': 'spmb',
    },
    enabledModules: ['spmb'],
  };

  expect(
    getModuleUrl('spmb', '', 'sso.poltekindonusa.ac.id', config),
  ).toBe('https://spmb-new.poltekindonusa.ac.id');
});

test('notification module links use the mapped custom hostname', () => {
  const config: TenantConfig = {
    baseDomains: ['poltekindonusa.ac.id'],
    reservedSubdomains: ['sso'],
    domainMap: {
      'spmb-new.poltekindonusa.ac.id': 'spmb',
    },
    enabledModules: ['spmb'],
  };

  expect(getNotificationTarget('/spmb/pendaftaran/12', config)).toBe(
    'https://spmb-new.poltekindonusa.ac.id/pendaftaran/12',
  );
});

test('legacy /siakad/lms and /lms/kelas paths resolve to standalone LMS hostname', () => {
  const config: TenantConfig = {
    baseDomains: ['poltekindonusa.ac.id'],
    reservedSubdomains: ['sso'],
    domainMap: {
      'lms-new.poltekindonusa.ac.id': 'lms',
      'siakad-new.poltekindonusa.ac.id': 'siakad',
    },
    enabledModules: ['lms', 'siakad'],
  };

  expect(getNotificationTarget('/siakad/lms/16', config)).toBe(
    'https://lms-new.poltekindonusa.ac.id/16',
  );
  expect(getNotificationTarget('/lms/kelas/16', config)).toBe(
    'https://lms-new.poltekindonusa.ac.id/16',
  );
  expect(getNotificationTarget('lms/16/pertemuan/5', config)).toBe(
    'https://lms-new.poltekindonusa.ac.id/16/pertemuan/5',
  );
  expect(getNotificationTarget('/siakad/obe/rps/12?from=/lms/16', config)).toBe(
    'https://siakad-new.poltekindonusa.ac.id/obe/rps/12?from=/lms/16',
  );
  expect(getNotificationTarget('https://evil.example/phish', config)).toBeNull();
  expect(getNotificationTarget('//evil.example/phish', config)).toBeNull();
});
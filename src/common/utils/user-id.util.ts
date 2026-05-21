import { Role, ROLE_PREFIXES } from '../enums/role.enum.js';

/**
 * Generate a user ID in the format: FM-{ROLE_PREFIX}-{SEQUENCE}
 * Example: FM-INW-001, FM-FAC-001
 *
 * With facility code: FM-{ROLE_PREFIX}-{FACILITY_CODE}-{SEQUENCE}
 * Example: FM-INW-F001-001
 */
export function generateUserId(
  role: Role,
  sequence: number,
  facilityCode?: string,
): string {
  const prefix = ROLE_PREFIXES[role];
  const seqStr = String(sequence).padStart(3, '0');

  if (facilityCode) {
    return `FM-${prefix}-${facilityCode}-${seqStr}`;
  }

  return `FM-${prefix}-${seqStr}`;
}

export enum Role {
  SUPER_ADMIN = 'super_admin',
  FACILITY = 'facility',
  FARM = 'farm',
  CUSTOMER = 'customer',
  INWARD = 'inward',
  GRADE_IN = 'grade_in',
  GRADE_OUT = 'grade_out',
  PACKING = 'packing',
}

export const ROLE_PREFIXES: Record<Role, string> = {
  [Role.SUPER_ADMIN]: 'SA',
  [Role.FACILITY]: 'FAC',
  [Role.FARM]: 'FARM',
  [Role.CUSTOMER]: 'CUST',
  [Role.INWARD]: 'INW',
  [Role.GRADE_IN]: 'GIN',
  [Role.GRADE_OUT]: 'GOUT',
  [Role.PACKING]: 'PACK',
};

export enum FlockStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export const FLOCK_STATUS_LABELS: Record<FlockStatus, string> = {
  [FlockStatus.ACTIVE]: 'Active',
  [FlockStatus.INACTIVE]: 'Inactive',
};

export enum ShipmentStatus {
  DISPATCHED = 'dispatched',
  DELIVERED = 'delivered',
}

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  [ShipmentStatus.DISPATCHED]: 'Dispatched',
  [ShipmentStatus.DELIVERED]: 'Delivered',
};

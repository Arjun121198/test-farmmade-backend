import * as QRCode from 'qrcode';

export function buildShipmentQrData(id: string): string {
  return `${process.env.FRONTEND_URL}/shipment/${id}`;
}

export async function buildShipmentQrBuffer(qrData: string): Promise<Buffer> {
  return QRCode.toBuffer(qrData, {
    errorCorrectionLevel: 'H',
    type: 'image/png',
    width: 300,
    margin: 2,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}
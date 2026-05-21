import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { FarmShipmentService } from './farm-shipment.service.js';

@ApiTags('Shipment Details')
@Controller('shipment-details')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ShipmentDetailsController {
  constructor(private readonly farmShipmentService: FarmShipmentService) {}

  @Get(':id')
  @ApiOperation({
    summary: 'Get shipment traceability details (role-filtered)',
    description:
      'Returns shipment traceability data filtered by the caller\'s role. ' +
      'Farm users receive shipment + inward only. All other roles receive the full pipeline.',
  })
  @ApiResponse({ status: 200, description: 'Shipment details retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized — valid JWT required' })
  @ApiResponse({ status: 403, description: 'Forbidden — shipment belongs to a different farm/facility' })
  async getShipmentDetails(@Param('id') id: string, @Req() req: Request) {
    const user = (req as any).user ?? {};
    return this.farmShipmentService.getShipmentDetailsForRole(
      id,
      user.role ?? '',
      user.facilityId,
      user.entityId,
    );
  }

 @Get(':id/qr')
  async getQRCode(
    @Param('id') id: string,
    @Res() res: Response
  ) {
    const qrBuffer = await this.farmShipmentService.generateQRCode(id);

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', qrBuffer.length);
    res.setHeader('Content-Disposition', 'inline; filename="shipment-qr.png"');

    return res.end(qrBuffer);
  }
}

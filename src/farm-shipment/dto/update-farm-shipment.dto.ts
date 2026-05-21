import { PartialType } from '@nestjs/swagger';
import { CreateFarmShipmentDto } from './create-farm-shipment.dto.js';

export class UpdateFarmShipmentDto extends PartialType(CreateFarmShipmentDto) {}

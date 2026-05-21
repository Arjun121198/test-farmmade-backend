import { PartialType } from '@nestjs/swagger';
import { CreateFlockDto } from './create-flock.dto.js';

export class UpdateFlockDto extends PartialType(CreateFlockDto) {}

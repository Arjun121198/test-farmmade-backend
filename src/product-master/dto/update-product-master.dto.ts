import { PartialType } from '@nestjs/swagger';
import { CreateProductMasterDto } from './create-product-master.dto.js';

export class UpdateProductMasterDto extends PartialType(CreateProductMasterDto) {}

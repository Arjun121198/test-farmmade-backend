import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ProductMasterRepository } from './product-master.repository.js';
import { CreateProductMasterDto } from './dto/create-product-master.dto.js';
import { UpdateProductMasterDto } from './dto/update-product-master.dto.js';
import { FilterProductMasterDto } from './dto/filter-product-master.dto.js';
import { ProductMasterDocument } from './schemas/product-master.schema.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class ProductMasterService {
  private readonly logger = new Logger(ProductMasterService.name);

  constructor(private readonly repository: ProductMasterRepository) {}

  async create(dto: CreateProductMasterDto): Promise<ProductMasterDocument> {
    const existing = await this.repository.findByName(dto.productName);
    if (existing) {
      throw new ConflictException(`Product '${dto.productName}' already exists`);
    }
    const product = await this.repository.create(dto);
    this.logger.log(`Product created: ${dto.productName}`);
    return product;
  }

  async findAll(
    query: FilterProductMasterDto,
  ): Promise<PaginatedResponse<ProductMasterDocument>> {
    return this.repository.findAll(query);
  }

  async findById(id: string): Promise<ProductMasterDocument> {
    const product = await this.repository.findById(id);
    if (!product) {
      throw new NotFoundException(`Product with ID '${id}' not found`);
    }
    return product;
  }

  async update(
    id: string,
    dto: UpdateProductMasterDto,
  ): Promise<ProductMasterDocument> {
    // Check name uniqueness if productName is being changed
    if (dto.productName) {
      const existing = await this.repository.findByName(dto.productName);
      if (existing && (existing._id as any).toString() !== id) {
        throw new ConflictException(`Product name '${dto.productName}' is already taken`);
      }
    }

    const updated = await this.repository.update(id, dto);
    if (!updated) {
      throw new NotFoundException(`Product with ID '${id}' not found`);
    }

    this.logger.log(`Product updated: ${id}`);
    return updated;
  }

  async delete(id: string): Promise<{ message: string }> {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Product with ID '${id}' not found`);
    }
    this.logger.log(`Product deleted: ${id} (${deleted.productName})`);
    return { message: `Product '${deleted.productName}' deleted successfully` };
  }

  async getDistinctCategories(): Promise<string[]> {
    // Used for filter dropdowns in frontend
    const products = await this.repository.findAllActive();
    return [...new Set(products.map((p) => p.category))].sort();
  }

  async getDistinctSubCategories(): Promise<string[]> {
    const products = await this.repository.findAllActive();
    return [...new Set(products.map((p) => p.subCategory))].sort();
  }
}

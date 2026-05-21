import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProductMaster, ProductMasterDocument } from './schemas/product-master.schema.js';
import { CreateProductMasterDto } from './dto/create-product-master.dto.js';
import { UpdateProductMasterDto } from './dto/update-product-master.dto.js';
import { FilterProductMasterDto } from './dto/filter-product-master.dto.js';
import { paginate } from '../common/utils/paginate.js';
import { PaginatedResponse } from '../common/dto/paginated-response.js';

@Injectable()
export class ProductMasterRepository {
  constructor(
    @InjectModel(ProductMaster.name)
    private readonly productModel: Model<ProductMasterDocument>,
  ) {}

  async create(dto: CreateProductMasterDto): Promise<ProductMasterDocument> {
    const product = new this.productModel(dto);
    return product.save();
  }

  async findAll(query: FilterProductMasterDto): Promise<PaginatedResponse<ProductMasterDocument>> {
    const filter: Record<string, any> = {};
    if (query.category) filter.category = query.category;
    if (query.subCategory) filter.subCategory = query.subCategory;

    return paginate<ProductMasterDocument>({
      model: this.productModel,
      filter,
      query,
      defaultSortBy: 'productName',
      allowedSortFields: ['productName', 'eggCount', 'case', 'category', 'subCategory', 'createdAt'],
      searchFields: ['productName', 'category', 'subCategory'],
      collation: { locale: 'en', strength: 2 },
    });
  }

  async findById(id: string): Promise<ProductMasterDocument | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.productModel.findById(id).lean().exec() as Promise<ProductMasterDocument | null>;
  }

  async findByName(productName: string): Promise<ProductMasterDocument | null> {
    return this.productModel.findOne({ productName }).lean().exec() as Promise<ProductMasterDocument | null>;
  }

  async update(id: string, dto: UpdateProductMasterDto): Promise<ProductMasterDocument | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.productModel
      .findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true })
      .lean()
      .exec() as Promise<ProductMasterDocument | null>;
  }

  async delete(id: string): Promise<ProductMasterDocument | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.productModel.findByIdAndDelete(id).lean().exec() as Promise<ProductMasterDocument | null>;
  }

  async findAllActive(): Promise<ProductMasterDocument[]> {
    return this.productModel.find({}).sort({ productName: 1 }).lean().exec() as Promise<ProductMasterDocument[]>;
  }

  async countByCategory(category: string): Promise<number> {
    return this.productModel.countDocuments({ category });
  }
}

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UsersService } from '../users/users.service.js';
import { Role } from '../common/enums/role.enum.js';
import {
  DEFAULT_SUPER_ADMIN_EMAIL,
  DEFAULT_SUPER_ADMIN_PASSWORD,
} from '../common/constants/index.js';
import { ProductMaster, ProductMasterDocument } from '../product-master/schemas/product-master.schema.js';

type ProductMasterSeedItem = {
  productName: string;
  eggCount: number;
  category: string;
  case: number;
  subCategory: string;
};

const PRODUCT_MASTER_SEED_DATA: ProductMasterSeedItem[] = [
  { productName: 'Farm Made Free Range Eggs 6 Pcs Pack', eggCount: 6, category: 'U&V', case: 40, subCategory: 'Farm Made' },
  { productName: 'Farm Made Free Range Eggs 12 Pcs pack', eggCount: 12, category: 'U&V', case: 20, subCategory: 'Farm Made' },
  { productName: 'Farm Made Free Range Eggs 24 pcs Pack', eggCount: 24, category: 'U&V', case: 10, subCategory: 'Farm Made' },
  { productName: 'Farm Made Free Range Eggs 24 pcs Pack ( Double Deck )', eggCount: 24, category: 'U&V', case: 8, subCategory: 'Farm Made' },
  { productName: 'Farm Made Free Range Eggs 30 pcs Tray Pack', eggCount: 30, category: 'U&V', case: 8, subCategory: 'Farm Made' },
  { productName: 'UPF Healthy White Eggs 6 pcs Pack_PVC', eggCount: 6, category: 'White', case: 40, subCategory: 'Healthy White' },
  { productName: 'UPF Healthy White Eggs 12 pcs Pack_Pvc', eggCount: 12, category: 'White', case: 20, subCategory: 'Healthy White' },
  { productName: 'UPF Healthy Brown Eggs 6 pcs Pack_PVC', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Healthy Brown' },
  { productName: 'UPF Healthy Brown Eggs 12 pcs Pack_Pvc', eggCount: 12, category: 'UPF', case: 20, subCategory: 'Healthy Brown' },
  { productName: 'UPF Healthy White Eggs 6 pcs Pack_Pulp', eggCount: 6, category: 'White', case: 40, subCategory: 'Healthy White' },
  { productName: 'UPF Healthy White Eggs 12 pcs Pack_Pulp', eggCount: 12, category: 'White', case: 20, subCategory: 'Healthy White' },
  { productName: 'UPF Healthy Brown Eggs 6 pcs Pack_Pulp', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Healthy Brown' },
  { productName: 'UPF Healthy Brown Eggs 12 pcs Pack_Pulp', eggCount: 12, category: 'UPF', case: 20, subCategory: 'Healthy Brown' },
  { productName: 'UPF Energy White Eggs 6 pcs Pack_Pulp', eggCount: 6, category: 'White', case: 40, subCategory: 'Others' },
  { productName: 'UPF Energy Brown Eggs 6 pcs Pack_Pulp', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Others' },
  { productName: 'UPF Cage Free Eggs 6 pcs Pack', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Good Egg Co' },
  { productName: 'UPF Cage Free Eggs 12 pcs Pack', eggCount: 12, category: 'UPF', case: 20, subCategory: 'Good Egg Co' },
  { productName: 'UPF Cage Free Eggs 24 pcs Pack', eggCount: 24, category: 'UPF', case: 10, subCategory: 'Good Egg Co' },
  { productName: 'Cage Free Eggs 30 pcs Tray Pack', eggCount: 30, category: 'CF30', case: 8, subCategory: 'CF30' },
  { productName: 'Cage Free Eggs 30 pcs Tray Pack (HORECA)', eggCount: 30, category: 'CF30', case: 8, subCategory: 'CF30' },
  { productName: 'UPF Healthy White Eggs 30 pcs Tray Pack', eggCount: 30, category: 'White', case: 8, subCategory: 'Healthy White' },
  { productName: 'UPF Healthy Brown Eggs 30 pcs Tray Pack', eggCount: 30, category: 'UPF', case: 8, subCategory: 'Healthy Brown' },
  { productName: 'UPF Quail Eggs 12 pcs Pack', eggCount: 12, category: 'UPF', case: 40, subCategory: 'Others' },
  { productName: 'The Ethical Free Range Eggs 6 pcs Pack', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Ethical' },
  { productName: 'The Ethical Free Range Eggs 12 pcs Pack', eggCount: 12, category: 'UPF', case: 18, subCategory: 'Ethical' },
  { productName: 'UPF Fresho Cage Free Eggs 6 pcs Pack', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Good Egg Co' },
  { productName: 'NB Farm Fresh Eggs 6 pcs Pack', eggCount: 6, category: 'White', case: 40, subCategory: 'Others' },
  { productName: 'NB Farm Fresh Eggs 12 pcs Pack', eggCount: 12, category: 'White', case: 20, subCategory: 'Others' },
  { productName: 'Fresho Eggs 6 pcs Tray(white)', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Others' },
  { productName: 'UPF Kadaknath Free Range Eggs 6pcs Pack', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Others' },
  { productName: 'UPF Healthy Double Yoke Eggs 6 pcs Pack', eggCount: 6, category: 'UPF', case: 40, subCategory: 'Others' },
  { productName: 'Export-Brown 30 Pcs', eggCount: 30, category: 'Export', case: 12, subCategory: 'Export' },
  { productName: 'Export-Free Range 30 Pcs', eggCount: 30, category: 'Export', case: 12, subCategory: 'Export' },
  { productName: 'Export-Cage Free 30 Pcs', eggCount: 30, category: 'Export', case: 12, subCategory: 'Export' },
  { productName: 'Farm Made Free Range Eggs 2 Pcs Pack', eggCount: 2, category: 'U&V', case: 80, subCategory: 'Farm Made' },
];

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly usersService: UsersService,
    @InjectModel(ProductMaster.name)
    private readonly productMasterModel: Model<ProductMasterDocument>,
  ) {}

  async onModuleInit() {
    await this.seedSuperAdmin();
    await this.seedProductMaster();
  }

  private async seedSuperAdmin() {
    const existing = await this.usersService.findByUserId('FM-SA-001');

    if (existing) {
      this.logger.log('Super Admin already exists, skipping seed');
      return;
    }

    await this.usersService.createWithPassword(
      DEFAULT_SUPER_ADMIN_PASSWORD,
      Role.SUPER_ADMIN,
      'FM-SA-001',
      DEFAULT_SUPER_ADMIN_EMAIL,
    );

    this.logger.log(`Super Admin seeded: FM-SA-001 (${DEFAULT_SUPER_ADMIN_EMAIL})`);
  }

  private async seedProductMaster() {
    const operations = PRODUCT_MASTER_SEED_DATA.map((item) => ({
      updateOne: {
        filter: { productName: item.productName },
        // Ensure legacy records don't keep a "type" field.
        update: { $set: item, $unset: { type: 1 as const } },
        upsert: true,
      },
    }));

    if (operations.length === 0) {
      this.logger.log('No Product Master seed data configured, skipping seed');
      return;
    }

    await this.productMasterModel.bulkWrite(operations, { ordered: false });

    const seededCount = await this.productMasterModel.countDocuments({
      productName: { $in: PRODUCT_MASTER_SEED_DATA.map((item) => item.productName) },
    });

    this.logger.log(`Product Master seeded in product_master collection: ${seededCount} products`);
  }
}

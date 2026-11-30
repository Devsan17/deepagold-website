import './config';
import { AdminAuthService } from './admin/admin-auth.service';
import { AdminService } from './admin/admin.service';
import { DatabaseService } from './database/database.service';
import { InquiriesService } from './inquiries/inquiries.service';
import { ProductsService } from './products/products.service';
import { PublicService } from './public/public.service';
import { RatesService } from './rates/rates.service';

const createServices = async () => {
  const database = new DatabaseService();
  await database.initialize();
  return {
    admin: new AdminService(database),
    auth: new AdminAuthService(database),
    database,
    inquiries: new InquiriesService(database),
    products: new ProductsService(database),
    public: new PublicService(database),
    rates: new RatesService(database),
  };
};

type Services = Awaited<ReturnType<typeof createServices>>;
let servicesPromise: Promise<Services> | undefined;

export function getServices() {
  if (!servicesPromise) {
    servicesPromise = createServices();
    servicesPromise.catch(() => {
      servicesPromise = undefined;
    });
  }
  return servicesPromise;
}

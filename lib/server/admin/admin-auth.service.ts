import { Document } from 'mongodb';
import { compare } from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { signAdminToken } from './admin-token';
import { UnauthorizedException } from '../errors';

interface AdminDocument extends Document {
  id: number;
  username: string;
  password: string;
  name: string;
  role: string;
}

export interface AdminIdentity {
  sub: number;
  username: string;
  name: string;
  role: string;
}

export class AdminAuthService {
  constructor(private readonly database: DatabaseService) {}

  async login(username: string, password: string) {
    const admin = await this.database
      .collection<AdminDocument>('admins')
      .findOne(
        { username: username.trim() },
        { projection: { _id: 0, id: 1, username: 1, password: 1, name: 1, role: 1 } },
      );

    const storedHash = admin?.password.replace(/^\$2y\$/, '$2b$');
    if (!admin || !storedHash || !(await compare(password, storedHash))) {
      throw new UnauthorizedException('Invalid administrative credentials.');
    }

    const identity: AdminIdentity = {
      sub: Number(admin.id),
      username: admin.username,
      name: admin.name,
      role: admin.role,
    };
    return { token: signAdminToken(identity), admin: identity };
  }
}

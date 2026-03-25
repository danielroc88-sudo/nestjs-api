import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

import { User } from './users/entities/user.entity';
import { Task } from './tasks/entities/task.entity';

dotenv.config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'tasks_db',
  entities: [User, Task],
  migrations: ['src/migrations/*.ts'],
  synchronize: false,
  logging: true,
});

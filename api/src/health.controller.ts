import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { isS3Configured } from './storage-factory';

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  check() {
    return {
      status: 'ok',
      storage: isS3Configured() ? 's3' : 'local',
      db: this.connection.readyState === 1 ? 'connected' : 'disconnected',
    };
  }
}

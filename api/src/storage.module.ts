import { Body, Controller, Get, Headers, HttpCode, Module, Param, Put, Query, Res, UnsupportedMediaTypeException } from '@nestjs/common';
import type { Response } from 'express';
import { LocalThumbnailStorage } from './local-storage';
import { THUMBNAIL_STORAGE } from './storage';
import { createThumbnailStorage } from './storage-factory';

interface Ticket { expires: string; format: string; signature: string }

@Controller('local-thumbnails')
class LocalThumbnailController {
  constructor(private readonly store: LocalThumbnailStorage) {}

  @Put(':id')
  @HttpCode(204)
  async put(@Param('id') id: string, @Query() ticket: Ticket, @Headers('content-type') type: string, @Body() bytes: Buffer) {
    this.store.verify('PUT', id, ticket.expires, ticket.format, ticket.signature);
    if (type !== ticket.format) throw new UnsupportedMediaTypeException();
    await this.store.put(id, type, bytes);
  }
  @Get(':id')
  async get(@Param('id') id: string, @Query() ticket: Ticket, @Res() response: Response) {
    this.store.verify('GET', id, ticket.expires, ticket.format, ticket.signature);
    const file = await this.store.get(id);
    response.set('X-Content-Type-Options', 'nosniff').set('Cache-Control', 'private, no-store').type(file.contentType).send(file.bytes);
  }
}

@Module({
  controllers: [LocalThumbnailController],
  providers: [
    LocalThumbnailStorage,
    { provide: THUMBNAIL_STORAGE, useFactory: () => createThumbnailStorage() },
  ],
  exports: [THUMBNAIL_STORAGE],
})
export class StorageModule {}

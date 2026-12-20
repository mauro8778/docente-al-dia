import { Global, Module } from '@nestjs/common';
import { DatabaseService, SQLITE_PATH_TOKEN } from './database.service';

@Global()
@Module({
  providers: [
    {
      provide: SQLITE_PATH_TOKEN,
      useFactory: (): string | undefined => process.env.SQLITE_PATH,
    },
    DatabaseService,
  ],
  exports: [DatabaseService],
})
export class DatabaseModule {}

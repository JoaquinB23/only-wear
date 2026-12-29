import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ArrepentimientosModule } from './arrepentimientos/arrepentimientos.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { CheckoutModule } from './checkout/checkout.module';
import { DiseniosModule } from './disenios/disenios.module';
import { PersonalizadorModule } from './personalizador/personalizador.module';
import { UploadsModule } from './uploads/uploads.module';

@Module({
  imports: [
    AuthModule,
    ArrepentimientosModule,
    CatalogModule,
    OrdersModule,
    PaymentsModule,
    CheckoutModule,
    PersonalizadorModule,
    DiseniosModule,
    UploadsModule,
    PrismaModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

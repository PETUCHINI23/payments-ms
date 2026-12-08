import { Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import express from 'express';
import { PaymentSesionDto } from './dto/payment-session.dto';
import { MessagePattern, Payload } from '@nestjs/microservices';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @MessagePattern('create.payment.session')
  createPaymentSession(@Payload() paymentSessionDto: PaymentSesionDto) {
    return this.paymentsService.createPaymentSession(paymentSessionDto);
  }

  // Se conservan por si STRIPE_SUCCESS_URL / CANCEL_URL apuntan aquí
  // (en el flujo con front-end apuntan a http://localhost:5173/checkout/...)
  @Get('success')
  success(@Query('orderId') orderId?: string) {
    return {
      ok: true,
      message: 'Payment successful',
      orderId,
    };
  }

  @Get('cancel')
  cancel(@Query('orderId') orderId?: string) {
    return {
      ok: true,
      message: 'Payment cancelled',
      orderId,
    };
  }

  @Post('webhook')
  stripeWebhook(@Res() res: express.Response, @Req() req: express.Request) {
    return this.paymentsService.stripeWebhook(req, res);
  }
}

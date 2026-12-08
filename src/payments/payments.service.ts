import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  RawBodyRequest,
} from '@nestjs/common';
import { envs, NATS_SERVICE } from 'src/config';
import Stripe from 'stripe';
import { Request, Response } from 'express';
import { PaymentSesionDto } from './dto/payment-session.dto';
import { ClientProxy, RpcException } from '@nestjs/microservices';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');
  private readonly stripe = new Stripe(envs.stripeSecret);

  constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) {}

  /** Agrega ?orderId=... a la URL de éxito/cancelación para que el front sepa qué orden fue */
  private withOrderId(url: string, orderId: string) {
    const target = new URL(url);
    target.searchParams.set('orderId', orderId);
    return target.toString();
  }

  async createPaymentSession(paymentSessionDto: PaymentSesionDto) {
    const { currency, items, orderId, customerEmail } = paymentSessionDto;
    const lineItems = items.map((item) => ({
      price_data: {
        currency: currency,
        product_data: {
          name: item.name,
        },
        unit_amount: Math.round(item.price * 100), //20 dolares 2000/100=20.00
      },
      quantity: item.quantity,
    }));

    let session: Stripe.Checkout.Session;
    try {
      session = await this.stripe.checkout.sessions.create({
        payment_intent_data: {
          // El cargo hereda esta metadata -> la leemos en el webhook
          metadata: { orderId: orderId },
        },
        metadata: { orderId: orderId },
        customer_email: customerEmail,
        line_items: lineItems,
        mode: 'payment',
        success_url: this.withOrderId(envs.stripeSuccessUrl, orderId),
        cancel_url: this.withOrderId(envs.stripeCancelUrl, orderId),
      });
    } catch (error) {
      this.logger.error(error);
      throw new RpcException({
        status: HttpStatus.BAD_REQUEST,
        message:
          error instanceof Error
            ? `Stripe error: ${error.message}`
            : 'Could not create the payment session',
      });
    }

    if (!session.url) {
      throw new RpcException({
        status: HttpStatus.BAD_REQUEST,
        message: `Could not create the payment session`,
      });
    }
    return {
      success_url: session.success_url,
      cancel_url: session.cancel_url,
      url: session.url,
    };
  }

  stripeWebhook(req: RawBodyRequest<Request>, res: Response) {
    const sig = req.headers['stripe-signature'];

    if (!sig || !req.rawBody) {
      return res
        .status(400)
        .send('Webhook Error: missing signature or raw body');
    }

    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        req.rawBody,
        sig,
        envs.stripeEndpointSecret,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(message);
      return res.status(400).send(`Webhook Error: ${message}`);
    }

    switch (event.type) {
      case 'charge.succeeded': {
        const chargeSucceeded = event.data.object;
        const payload = {
          stripePaymentId: chargeSucceeded.id,
          orderId: chargeSucceeded.metadata.orderId,
          // Antes decía `receipUrl` (typo) y orders-ms rechazaba el mensaje
          receiptUrl: chargeSucceeded.receipt_url,
        };
        this.logger.log(`charge.succeeded for order ${payload.orderId}`);
        this.client.emit('payment.succeeded', payload);
        break;
      }
      default:
        this.logger.debug(`Event ${event.type} not handled`);
    }

    return res.status(200).json({ received: true });
  }
}

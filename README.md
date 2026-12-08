# Payments MicroService

Sesiones de Stripe Checkout y webhook de pagos. HTTP (:3005) + NATS.

## Cambios

- Corregido el payload de `payment.succeeded`: decía `receipUrl` y orders-ms lo rechazaba,
  así que las órdenes nunca quedaban pagadas.
- `success_url` y `cancel_url` apuntan al front-end y se les agrega `?orderId=`.
- Se precarga el correo del cliente en el checkout (`customer_email`).
- `NATS_SERVERS` acepta varias URLs separadas por coma; el cliente NATS usa `servers`.

## Development pasos

1. Clonar el proyecto y `npm install`
2. Crear un archivo `.env` basado en el archivo `.env.template`
3. Agregar la API Key (`sk_test_...`) y el endpoint secret de Stripe
4. Reenviar los webhooks en local:
```
stripe listen --forward-to localhost:3005/payments/webhook
```
5. Levantar el servidor de NATS
```
docker run -d --name nats-server -p 4222:4222 -p 8222:8222 nats
```
6. Levantar el proyecto con `npm run start:dev`

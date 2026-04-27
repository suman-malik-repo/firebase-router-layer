# Ecommerce API Example

This example API consumes `firestore-native-router` from a local `file:` dependency and exposes a few small CRUD endpoints.

## Collections

- `users` -> dedicated users database with direct document fallback to the default database
- `orders` -> dedicated orders database
- `inventory` -> dedicated inventory database
- `products` -> default database only

## Run

Run this from the repository root:

```bash
npm install
npm run dev:example:emulator
```

## Routes

- `GET /health`
- `POST /users`
- `GET /users/:id`
- `POST /orders`
- `GET /orders`
- `PUT /inventory/:id`
- `GET /inventory/:id`
- `POST /products`
- `GET /products`

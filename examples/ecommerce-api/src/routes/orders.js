import express from "express";

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function createOrdersRouter(router) {
  const ordersRouter = express.Router();

  ordersRouter.post(
    "/",
    asyncHandler(async (request, response) => {
      const { id, ...payload } = request.body ?? {};
      const orderData = {
        status: payload.status ?? "created",
        ...payload,
      };

      if (id) {
        await router.collection("orders").doc(id).set(orderData, { merge: true });
        const snapshot = await router.collection("orders").doc(id).get();
        response.status(201).json({ id, ...snapshot.data() });
        return;
      }

      const docRef = await router.collection("orders").add(orderData);
      const snapshot = await docRef.get();
      response.status(201).json({ id: docRef.id, ...snapshot.data() });
    }),
  );

  ordersRouter.get(
    "/",
    asyncHandler(async (_request, response) => {
      const snapshot = await router.collection("orders").get();
      response.json(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    }),
  );

  return ordersRouter;
}


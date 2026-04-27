import express from "express";

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function createProductsRouter(router) {
  const productsRouter = express.Router();

  productsRouter.post(
    "/",
    asyncHandler(async (request, response) => {
      const { id, ...payload } = request.body ?? {};
      const productData = {
        ...payload,
        createdAt: payload.createdAt ?? new Date().toISOString(),
      };

      if (id) {
        await router.collection("products").doc(id).set(productData, { merge: true });
        const snapshot = await router.collection("products").doc(id).get();
        response.status(201).json({ id, ...snapshot.data() });
        return;
      }

      const docRef = await router.collection("products").add(productData);
      const snapshot = await docRef.get();
      response.status(201).json({ id: docRef.id, ...snapshot.data() });
    }),
  );

  productsRouter.get(
    "/",
    asyncHandler(async (_request, response) => {
      const snapshot = await router.collection("products").get();
      response.json(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    }),
  );

  return productsRouter;
}


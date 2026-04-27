import express from "express";

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function createInventoryRouter(router) {
  const inventoryRouter = express.Router();

  inventoryRouter.put(
    "/:id",
    asyncHandler(async (request, response) => {
      const ref = router.collection("inventory").doc(request.params.id);
      await ref.set(
        {
          sku: request.params.id,
          quantity: request.body?.quantity ?? 0,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

      const snapshot = await ref.get();
      response.json({ id: snapshot.id, ...snapshot.data() });
    }),
  );

  inventoryRouter.get(
    "/:id",
    asyncHandler(async (request, response) => {
      const snapshot = await router.collection("inventory").doc(request.params.id).get();

      if (!snapshot.exists) {
        response.status(404).json({ error: "Inventory item not found" });
        return;
      }

      response.json({ id: snapshot.id, ...snapshot.data() });
    }),
  );

  return inventoryRouter;
}


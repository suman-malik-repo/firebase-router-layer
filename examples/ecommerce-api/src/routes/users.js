import express from "express";

function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function createUsersRouter(router) {
  const usersRouter = express.Router();

  usersRouter.post(
    "/",
    asyncHandler(async (request, response) => {
      const { id, ...payload } = request.body ?? {};
      const userData = {
        ...payload,
        createdAt: payload.createdAt ?? new Date().toISOString(),
      };

      if (id) {
        await router.collection("users").doc(id).set(userData, { merge: true });
        const snapshot = await router.collection("users").doc(id).get();
        response.status(201).json({ id, ...snapshot.data() });
        return;
      }

      const docRef = await router.collection("users").add(userData);
      const snapshot = await docRef.get();
      response.status(201).json({ id: docRef.id, ...snapshot.data() });
    }),
  );

  usersRouter.get(
    "/:id",
    asyncHandler(async (request, response) => {
      const snapshot = await router.collection("users").doc(request.params.id).get();

      if (!snapshot.exists) {
        response.status(404).json({ error: "User not found" });
        return;
      }

      response.json({ id: snapshot.id, ...snapshot.data() });
    }),
  );

  return usersRouter;
}


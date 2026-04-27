import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";

const port = Number(process.env.PORT || 3000);
const app = createApp();

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(port, () => {
    console.log(`Ecommerce API listening on http://localhost:${port}`);
  });
}


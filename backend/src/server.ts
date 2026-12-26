import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 3333);
createApp().listen(port, () => {
  console.log(`Year Awards API on http://localhost:${port}`);
});

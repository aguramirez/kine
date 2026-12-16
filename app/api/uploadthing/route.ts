import { createRouteHandler } from "uploadthing/next";
import { getCleanUploadThingToken, ourFileRouter } from "@/lib/uploadthing-server";

export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
  config: {
    token: getCleanUploadThingToken(),
  },
});

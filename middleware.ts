import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  // "/" is a redirect, not a page: it sends signed-in users to /dashboard and
  // everyone else to /login. It has to be reachable for that to run at all.
  // While it was protected, auth.protect() answered 404 before the redirect
  // ever happened, so every visitor to the bare domain hit a dead page.
  "/",
  "/login(.*)",
  "/signup(.*)",
  "/api/webhooks/(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)", "/(api|trpc)(.*)"],
};

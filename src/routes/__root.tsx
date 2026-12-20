import type { ReactNode } from "react";
import {
  createRootRoute,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Calcolatrice metacognitiva per equazioni" },
      { name: "description", content: "Calcolatrice metacognitiva per equazioni" },
    ],
    links: [
      // L'URL Vite del CSS non cambia tra revisioni: la query fa uscire
      // chi aveva già aperto la preview dalla vecchia cache. In produzione
      // Vite usa invece il nome con hash dell'asset compilato.
      { rel: "stylesheet", href: import.meta.env.DEV ? `${appCss}?v=equazioni-leggibilita-guida-20261115` : appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="it">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster />
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <main className="container py-24">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 text-muted-foreground">This page doesn't exist.</p>
      <Link to="/" className="mt-6 inline-block underline">
        Back to the home page
      </Link>
    </main>
  );
}

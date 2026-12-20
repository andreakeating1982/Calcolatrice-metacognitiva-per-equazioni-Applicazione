/* Entry point soltanto per la build Node/Nitro del pacchetto esportabile. */
import handler, { createServerEntry } from '@tanstack/react-start/server-entry';
import { sanitizeRenderRequest } from './src/lib/renderRequest.server';

export default createServerEntry({
  fetch(request) {
    // Render non garantisce che l'header Cloudflare arrivi da un proxy
    // affidabile: usa il limite condiviso invece di fidarti del client.
    return handler.fetch(sanitizeRenderRequest(request));
  },
});


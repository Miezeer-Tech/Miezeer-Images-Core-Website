
import { Request, Response } from 'express';
import { Buffer } from 'buffer';

export const ProxyController = {
  /**
   * Proxies a file download from an external URL.
   * This bypasses CORS issues by fetching the file server-side and streaming it to the client.
   */
  downloadAsset: async (req: Request, res: Response) => {
    let url = req.query.url as string;
    let filename = req.query.filename as string;

    if (!url) {
      return res.status(400).send('Missing url parameter');
    }

    try {
      console.log(`[Proxy] Start fetch: ${url}`);
      console.log(`[Proxy] Filename: ${filename}`);

      // Abort controller for 15s timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.log('[Proxy] Timeout triggered');
        controller.abort();
      }, 15000);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
          'Accept': '*/*',
        }
      });

      clearTimeout(timeoutId);
      console.log(`[Proxy] Fetch completed. Status: ${response.status}`);

      if (!response.ok) {
        console.error(`[Proxy] Remote server error: ${response.status} ${response.statusText}`);
        const errorBody = await response.text();
        console.error(`[Proxy] Error body snippet: ${errorBody.substring(0, 100)}`);
        return res.status(response.status).send(`Remote server returned ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const contentLength = response.headers.get('content-length');
      console.log(`[Proxy] Content-Type: ${contentType}`);

      // Sanitize filename
      const safeFilename = (filename || 'download').replace(/[^a-zA-Z0-9.\-_]/g, '_');

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Access-Control-Allow-Origin', '*');

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Set valid content-length from buffer
      res.setHeader('Content-Length', buffer.length);

      console.log(`[Proxy] Sending ${buffer.length} bytes for ${safeFilename}`);
      res.send(buffer);

    } catch (error: any) {
      console.error('[Proxy] Critical Error:', error.name === 'AbortError' ? 'Timeout' : error.message);

      if (!res.headersSent) {
        const statusCode = error.name === 'AbortError' ? 504 : 500;
        res.status(statusCode).send(`Proxy download failed: ${error.message}`);
      }
    }
  }
};

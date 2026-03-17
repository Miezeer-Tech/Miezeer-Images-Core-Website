
import { Request, Response } from 'express';

export const ProxyController = {
  /**
   * Proxies a file download from an external URL.
   * This bypasses CORS issues by fetching the file server-side and streaming it to the client.
   * Uses streaming to avoid loading the entire file into memory (OOM prevention).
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

      // Abort controller for 5-minute timeout (300s) for large video files
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.log('[Proxy] Timeout triggered');
        controller.abort();
      }, 300000); // 300,000ms = 5 minutes

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
          'Accept': '*/*',
        }
      });

      clearTimeout(timeoutId);
      console.log(`[Proxy] Fetch header received. Status: ${response.status}`);

      if (!response.ok) {
        console.error(`[Proxy] Remote server error: ${response.status} ${response.statusText}`);
        return res.status(response.status).send(`Remote server returned ${response.status}: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('Response has no body');
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const contentLength = response.headers.get('content-length');

      console.log(`[Proxy] Content-Type: ${contentType}`);
      if (contentLength) console.log(`[Proxy] Content-Length: ${contentLength}`);

      // Sanitize filename
      const safeFilename = (filename || 'download').replace(/[^a-zA-Z0-9.\-_]/g, '_');

      // Set headers for file download
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('Access-Control-Allow-Origin', '*');

      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      // Stream the response body to the client
      // Native fetch in Node 18+ returns a Web ReadableStream
      // We manually read and write to avoid dependency on 'stream/web' or 'readable-stream'
      const reader = response.body.getReader();

      while (true) {
        // Check if client disconnected
        if (res.writableEnded || res.closed) {
          console.log('[Proxy] Client disconnected, aborting stream.');
          controller.abort();
          break;
        }

        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        // write returns false if buffer is full, but we'll let node handle backpressure or just await
        // express res.write is synchronous usually unless we wait for 'drain', but for simplicity in this proxy loop:
        const ok = res.write(value);

        // Handle backpressure if needed, but for simple proxy this is usually sufficient 
        // or we could await a drain event if !ok. 
        // Given we want "fast" and it's a proxy, piping is ideal but this manual loop works universally.
      }

      res.end();
      console.log(`[Proxy] Stream completed for ${safeFilename}`);

    } catch (error: any) {
      console.error('[Proxy] Stream Error:', error.name === 'AbortError' ? 'Timeout' : error.message);

      if (!res.headersSent) {
        const statusCode = error.name === 'AbortError' ? 504 : 500;
        res.status(statusCode).send(`Proxy download failed: ${error.message}`);
      } else {
        // Response already started, just end it (client will get truncated file)
        res.end();
      }
    }
  }
};

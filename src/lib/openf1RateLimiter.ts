// Rate-limited fetch for OpenF1 API (max 2 requests/second)
const queue: Array<{ resolve: (v: Response) => void; reject: (e: any) => void; url: string; init?: RequestInit }> = [];
let processing = false;

async function processQueue() {
  if (processing) return;
  processing = true;
  while (queue.length > 0) {
    const item = queue.shift()!;
    try {
      const res = await fetch(item.url, item.init);
      item.resolve(res);
    } catch (e) {
      item.reject(e);
    }
    // Wait 500ms between requests (= max 2/s, safely under 3/s limit)
    if (queue.length > 0) {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  processing = false;
}

export function f1Fetch(url: string, init?: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    queue.push({ resolve, reject, url, init });
    processQueue();
  });
}

// Sequential version of Promise.all that respects rate limiting
// Items are already queued individually, so just use f1Fetch for each call
export async function f1FetchAll(urls: string[]): Promise<Response[]> {
  return Promise.all(urls.map(url => f1Fetch(url)));
}

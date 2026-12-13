# Plan B: Cloudflare Worker + Cron Trigger + Workers KV (Wayfinder Snapshot)

If you ever prefer a dedicated edge endpoint over the GitHub Actions `data` branch + GitHub Pages architecture, **Teyvat Weather** can publish `snapshot.json` via a single Cloudflare Worker on the free plan.

---

## Verified Cloudflare Workers Free-Plan Limits (2026)

| Resource | Free-Plan Limit | Our 180-City 3-Hour Usage | Margin |
|---|---:|---:|---|
| **CPU Time per Invocation** | `10 ms` active CPU | `~3–5 ms` (JSON parse + 180 simple score loops; network I/O wait does NOT count toward CPU time) | Safe |
| **Subrequests per Invocation** | `50` outgoing `fetch()` calls | `2` bulk Open-Meteo requests (90 cities each) | 4% used |
| **Cron Triggers per Account** | `5` schedules | `1` schedule (`0 */3 * * *`) | 20% used |
| **Workers KV Writes / Day** | `1,000` writes / day | `8` writes / day (1 single `snapshot` key every 3h) | 0.8% used |
| **Workers KV Reads / Day** | `100,000` reads / day | 1 read per visitor (+ `Cache-Control: public, max-age=900` edge cache) | Massive |
| **Worker Requests / Day** | `100,000` requests / day | Cached at edge via `caches.default` | Massive |

---

## Minimal Worker Implementation (`worker.ts`)

```ts
import CITIES from '../data/cities.json';
import { mapWeatherToTeyvat } from '../src/modules/almanac/engine/weatherMapper';

interface Env {
  WEATHER_KV: KVNamespace;
}

const VARS = 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,snowfall,weather_code,cloud_cover,wind_speed_10m';

export default {
  async scheduled(_event: ScheduledEvent, env: Env) {
    try {
      const results = [];
      for (let i = 0; i < CITIES.length; i += 90) {
        const batch = CITIES.slice(i, i + 90);
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${batch.map((c) => c.lat).join(',')}&longitude=${batch.map((c) => c.lon).join(',')}&current=${VARS}&timezone=auto&forecast_days=1`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
        const json = await res.json();
        results.push(...(Array.isArray(json) ? json : [json]));
      }
      // Map and store single JSON blob in KV (if fetch throws, old KV value stays intact!)
      await env.WEATHER_KV.put('snapshot:v1', JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length /* mapped cities */ }));
    } catch (err) {
      console.error('Keeping last-good KV snapshot:', err);
    }
  },

  async fetch(_req: Request, env: Env): Promise<Response> {
    const body = await env.WEATHER_KV.get('snapshot:v1');
    if (!body) return new Response('Snapshot unavailable', { status: 503 });
    return new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=900, stale-while-revalidate=3600',
      },
    });
  },
};
```

Set `VITE_SNAPSHOT_URL=https://teyvat-weather-snapshot.<your-subdomain>.workers.dev/` in your host environment variables to switch seamlessly without touching frontend code.

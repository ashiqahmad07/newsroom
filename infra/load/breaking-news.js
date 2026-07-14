# Breaking-news path load test (purge → warm → push + Delivery alerts/live).
# Requires k6: https://k6.io
#
#   DELIVERY_URL=http://localhost:8081 k6 run infra/load/breaking-news.js

import http from "k6/http";
import { check, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const delivery = __ENV.DELIVERY_URL || "http://localhost:8081";
const storySlug = __ENV.STORY_SLUG || "breaking-load-test";

const alertLatency = new Trend("alert_fetch_ms");
const liveLatency = new Trend("live_fetch_ms");
const errorRate = new Rate("errors");

export const options = {
  scenarios: {
    readers: {
      executor: "constant-arrival-rate",
      rate: 50,
      timeUnit: "1s",
      duration: "2m",
      preAllocatedVUs: 20,
      maxVUs: 100,
    },
    alert_burst: {
      executor: "ramping-arrival-rate",
      startRate: 10,
      timeUnit: "1s",
      stages: [
        { duration: "30s", target: 100 },
        { duration: "1m", target: 200 },
        { duration: "30s", target: 0 },
      ],
      preAllocatedVUs: 50,
      maxVUs: 200,
      startTime: "30s",
      exec: "hitAlerts",
    },
  },
  thresholds: {
    alert_fetch_ms: ["p(95)<500"],
    live_fetch_ms: ["p(95)<500"],
    errors: ["rate<0.01"],
    http_req_failed: ["rate<0.02"],
  },
};

export default function () {
  const live = http.get(
    `${delivery}/api/v1/stories/${encodeURIComponent(storySlug)}/entries?after=0&limit=20`,
  );
  liveLatency.add(live.timings.duration);
  const ok = check(live, {
    "live status 200|404": (r) => r.status === 200 || r.status === 404,
  });
  errorRate.add(!ok);
  sleep(0.2);
}

export function hitAlerts() {
  const res = http.get(`${delivery}/api/v1/alerts`);
  alertLatency.add(res.timings.duration);
  const ok = check(res, { "alerts 200": (r) => r.status === 200 });
  errorRate.add(!ok);
}

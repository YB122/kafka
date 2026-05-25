// src/middlewares/trace.middleware.js
import { httpRequestCounter } from '../../services/metrics.service.js';

export const traceMiddleware = (req, res, next) => {
  if (req.url === '/metrics') return next();

  const incomingTraceId = req.headers['x-trace-id'];
  req.traceId = incomingTraceId ?? generateTraceId();

  const startTime = process.hrtime.bigint();

  console.log(`\n${'='.repeat(54)}`);
  console.log(`📡 [STAGE 1] ${req.method} ${req.url}`);
  console.log(incomingTraceId
    ? `📥 Trace ID propagated: ${req.traceId}`
    : `🆔 Trace ID generated:  ${req.traceId}`
  );
  console.log('='.repeat(54));

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    console.log(`✨ [STAGE 4] Finished in ${durationMs.toFixed(2)}ms`);

    httpRequestCounter.inc({
      method: req.method,
      route: req.route?.path ?? req.url,
      status_code: res.statusCode,
    });
  });

  next();
};

const generateTraceId = () =>
  Math.random().toString(16).slice(2, 18) +
  Math.random().toString(16).slice(2, 18);
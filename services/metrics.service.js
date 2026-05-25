// src/services/metrics.service.js
import client from 'prom-client';

client.collectDefaultMetrics({ register: client.register });

export const httpRequestCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests received',
  labelNames: ['method', 'route', 'status_code'],
});

export const kafkaProducedCounter = new client.Counter({
  name: 'kafka_messages_produced_total',
  help: 'Total number of Kafka messages produced',
  labelNames: ['topic'],
});

export const getMetrics = () => client.register.metrics();
export const metricsContentType = client.register.contentType;
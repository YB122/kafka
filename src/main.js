// src/main.js
import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';

import { traceMiddleware } from './middlewares/trace.middleware.js';
import { connectKafka, producer } from './config/kafka.config.js';
import { getMetrics, metricsContentType, kafkaProducedCounter } from '../services/metrics.service.js';
import { setupLiveMetrics } from '../services/live-metrics.service.js';

dotenv.config();

const app = express();

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use(traceMiddleware);

// ─── Helpers ──────────────────────────────────────────────────────────────────
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/order
 * Simulates order placement with artificial latency,
 * then produces an event to Kafka with trace propagation.
 */
app.get('/api/order', async (req, res) => {
  const { traceId } = req;
  const topicName = 'order-events';

  try {
    console.log(`\n${'─'.repeat(54)}`);
    console.log(`🛒 Order request | Trace: ${traceId}`);
    console.log(`⏳ Simulating 3s processing delay…`);
    console.log('─'.repeat(54));

    await delay(3000);

    const orderData = {
      orderId: Math.floor(Math.random() * 10_000),
      product: 'Kafka Course',
      price: 150,
    };

    await producer.send({
      topic: topicName,
      messages: [
        {
          value: JSON.stringify(orderData),
          headers: { 'x-trace-id': traceId },
        },
      ],
    });

    kafkaProducedCounter.inc({ topic: topicName });
    console.log(`📨 Event produced to '${topicName}' | Trace: ${traceId}`);

    res.status(200).json({
      success: true,
      message: 'Order placed and forwarded to Kafka.',
      traceId,
      order: orderData,
    });
  } catch (error) {
    console.error('❌ Order controller error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /metrics
 * Prometheus scrape endpoint — consumed by the Prometheus server, not the frontend.
 */
app.get('/metrics', async (req, res) => {
  res.setHeader('Content-Type', metricsContentType);
  res.send(await getMetrics());
});

// ─── Server Bootstrap ─────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3003;
const server = http.createServer(app);

setupLiveMetrics(server);

server.listen(PORT, async () => {
  console.log(`\n🚀 Server listening on http://localhost:${PORT}`);
  console.log(`📡 WebSocket live on ws://localhost:${PORT}`);
  await connectKafka();
});
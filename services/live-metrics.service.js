// src/services/live-metrics.service.js
import { Server } from 'socket.io';
import os from 'os';
import fs from 'fs';

// ─── CPU Tracking ────────────────────────────────────────────────────────────

// Track per-core snapshots instead of a single aggregate
let previousCoreSnapshots = os.cpus().map(cpu => ({ ...cpu.times }));

function takeCoreSnapshots() {
  return os.cpus().map(cpu => ({ ...cpu.times }));
}

function getCpuPercent() {
  const currentSnapshots = takeCoreSnapshots();

  let totalIdleDelta = 0;
  let totalActiveDelta = 0;

  for (let i = 0; i < currentSnapshots.length; i++) {
    const current = currentSnapshots[i];
    const previous = previousCoreSnapshots[i];

    const idleDelta = current.idle - previous.idle;

    // Active = user + nice + sys + irq + (everything except idle)
    const totalDelta = Object.keys(current).reduce(
      (sum, key) => sum + (current[key] - previous[key]),
      0
    );

    totalIdleDelta += idleDelta;
    totalActiveDelta += totalDelta - idleDelta;
  }

  previousCoreSnapshots = currentSnapshots;

  const total = totalIdleDelta + totalActiveDelta;
  if (total === 0) return 0;

  return Math.min(100, Math.max(0, Math.round((totalActiveDelta / total) * 100)));
}

// ─── RAM ─────────────────────────────────────────────────────────────────────

function getRamMetrics() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;

  return {
    total,
    used,
    free,
    percent: Math.round((used / total) * 100),
  };
}

// ─── Disk ─────────────────────────────────────────────────────────────────────
// Uses /proc/mounts + statfs via the `fs` module on Linux.
// Falls back to a null-safe object on unsupported platforms.

function getDiskMetrics() {
  try {
    // Node's fs.statfsSync is available from Node 18.15+ (linux/macOS only)
    if (typeof fs.statfsSync === 'function') {
      const stats = fs.statfsSync('/');
      const blockSize = stats.bsize;
      const total = stats.blocks * blockSize;
      const free = stats.bfree * blockSize;
      const used = total - free;

      return {
        total,
        used,
        free,
        percent: total > 0 ? Math.round((used / total) * 100) : 0,
        mountpoint: '/',
      };
    }

    // Fallback: Windows or older Node — return zeroed metrics
    return { total: 0, used: 0, free: 0, percent: 0, mountpoint: 'N/A' };
  } catch {
    return { total: 0, used: 0, free: 0, percent: 0, mountpoint: 'error' };
  }
}

// ─── Payload Builder ──────────────────────────────────────────────────────────

function buildHealthPayload() {
  return {
    timestamp: Date.now(),
    cpu: {
      percent: getCpuPercent(),
      cores: os.cpus().length,
      model: os.cpus()[0]?.model ?? 'unknown',
    },
    ram: getRamMetrics(),
    disk: getDiskMetrics(),
  };
}

// ─── WebSocket Setup ──────────────────────────────────────────────────────────

export function setupLiveMetrics(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: '*' },
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Live metrics client connected  [id=${socket.id}]`);

    // Send an immediate snapshot on connect so the client doesn't wait 1s
    socket.emit('system:health', buildHealthPayload());

    socket.on('disconnect', (reason) => {
      console.log(`🔌 Client disconnected [id=${socket.id}] reason=${reason}`);
    });
  });

  // Broadcast to ALL connected clients every second
  const interval = setInterval(() => {
    if (io.engine.clientsCount === 0) return; // skip work when nobody's listening

    io.emit('system:health', buildHealthPayload());
  }, 1000); // <-- change this value (milliseconds)

  // Graceful shutdown support
  httpServer.on('close', () => clearInterval(interval));

  console.log('📊 Live metrics WebSocket ready — emitting system:health every 1s');
}
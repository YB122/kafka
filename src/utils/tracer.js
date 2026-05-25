// src/utils/tracer.js
import crypto from 'crypto';

export const tracer = {
  generateTraceId: () => crypto.randomBytes(16).toString('hex'),
};
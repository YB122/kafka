import { io } from 'socket.io-client';

const socket = io('http://localhost:3003');

socket.on('connect', () => {
  console.log('Connected to live metrics stream');
});

socket.on('system:health', (data) => {
  console.log(`timestamp:${data.timestamp}`);
  console.log(`CPU: ${data.cpu.percent}%, cors :${data.cpu.cores}, model:${data.cpu.model}`);
  console.log(`RAM: ${data.ram.percent}% (${(data.ram.used / 1e9).toFixed(2)} GB used)`);
  console.log(`total: ${(data.ram.total / 1e9).toFixed(2)} GB`);
  console.log(`used: ${(data.ram.used / 1e9).toFixed(2)} GB`);
  console.log(`free: ${(data.ram.free / 1e9).toFixed(2)} GB`);
  console.log(`percent: ${data.ram.percent}%`);
  console.log(`Disk: ${data.disk.percent}% (${(data.disk.used / 1e9).toFixed(2)} GB used)`);
  console.log(`total: ${(data.disk.total / 1e9).toFixed(2)} GB`);
  console.log(`used: ${(data.disk.used / 1e9).toFixed(2)} GB`);
  console.log(`free: ${(data.disk.free / 1e9).toFixed(2)} GB`);
  console.log(`percent: ${data.disk.total > 0 ? Math.round((data.disk.used / data.disk.total) * 100) : 0}%`);
});

socket.on('disconnect', () => {
  console.log('Disconnected from live metrics stream');
});
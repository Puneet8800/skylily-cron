#!/usr/bin/env node
/**
 * skylily-cron v1.0.0
 * Cron job management CLI for Clawdbot
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const c = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

// Try multiple cron file locations
const CRON_PATHS = [
  process.env.CLAWDBOT_CRON,
  '/Volumes/Illegg/clawdbot/cron/jobs.json',
  join(homedir(), '.clawdbot', 'cron', 'jobs.json'),
].filter(Boolean) as string[];

function findCronFile(): string | null {
  for (const p of CRON_PATHS) {
    if (existsSync(p)) return p;
  }
  return null;
}

interface CronJob {
  id: string;
  name: string;
  enabled: boolean;
  schedule: { kind: string; expr: string; tz?: string };
  payload: { message?: string; text?: string; model?: string };
  state?: { lastStatus?: string; nextRunAtMs?: number };
}

interface CronConfig {
  jobs: CronJob[];
}

function loadCrons(): { config: CronConfig; path: string } | null {
  const path = findCronFile();
  if (!path) return null;
  return { config: JSON.parse(readFileSync(path, 'utf8')), path };
}

function saveCrons(path: string, config: CronConfig): void {
  writeFileSync(path, JSON.stringify(config, null, 2));
}

function formatTime(ms: number): string {
  const date = new Date(ms);
  return date.toLocaleString('en-IN', { timeZone: 'Asia/Calcutta' });
}

function listJobs(): void {
  const result = loadCrons();
  
  console.log(`\n${c.bright}${c.magenta}⏰ Cron Jobs${c.reset}`);
  
  if (!result) {
    console.log(`${c.red}No cron file found${c.reset}\n`);
    return;
  }
  
  console.log(`${c.dim}File: ${result.path}${c.reset}\n`);
  
  if (result.config.jobs.length === 0) {
    console.log(`  ${c.dim}No jobs configured${c.reset}\n`);
    return;
  }
  
  for (const job of result.config.jobs) {
    const status = job.enabled ? `${c.green}✓${c.reset}` : `${c.red}✗${c.reset}`;
    const schedule = job.schedule?.expr || 'no schedule';
    const lastStatus = job.state?.lastStatus || 'never';
    const statusColor = lastStatus === 'ok' ? c.green : lastStatus === 'error' ? c.red : c.dim;
    
    console.log(`  ${status} ${job.name.padEnd(35)} ${c.dim}${schedule}${c.reset}`);
    
    const text = job.payload?.message || job.payload?.text || '';
    if (text) {
      const preview = text.split('\n')[0].substring(0, 50);
      console.log(`    ${c.dim}${preview}...${c.reset}`);
    }
    
    console.log(`    ${c.dim}Last: ${statusColor}${lastStatus}${c.reset}`);
    if (job.state?.nextRunAtMs) {
      console.log(`    ${c.dim}Next: ${formatTime(job.state.nextRunAtMs)}${c.reset}`);
    }
    console.log('');
  }
}

function enableJob(name: string, enable: boolean): void {
  const result = loadCrons();
  if (!result) {
    console.log(`${c.red}No cron file found${c.reset}`);
    return;
  }
  
  const job = result.config.jobs.find(j => 
    j.name.toLowerCase().includes(name.toLowerCase()) || j.id === name
  );
  
  if (!job) {
    console.log(`${c.red}Job not found: ${name}${c.reset}`);
    return;
  }
  
  job.enabled = enable;
  saveCrons(result.path, result.config);
  console.log(`${c.green}✓${c.reset} ${job.name} ${enable ? 'enabled' : 'disabled'}`);
}

function runJob(name: string): void {
  const result = loadCrons();
  if (!result) {
    console.log(`${c.red}No cron file found${c.reset}`);
    return;
  }
  
  const job = result.config.jobs.find(j => 
    j.name.toLowerCase().includes(name.toLowerCase()) || j.id === name
  );
  
  if (!job) {
    console.log(`${c.red}Job not found: ${name}${c.reset}`);
    return;
  }
  
  console.log(`${c.cyan}Running: ${job.name}${c.reset}`);
  console.log(`${c.dim}clawdbot cron run --id ${job.id}${c.reset}`);
}

function showSchedules(): void {
  console.log(`\n${c.bright}${c.magenta}⏰ Common Cron Schedules${c.reset}\n`);
  const schedules = [
    ['Every minute', '* * * * *'],
    ['Every 5 minutes', '*/5 * * * *'],
    ['Every hour', '0 * * * *'],
    ['Every day 9am', '0 9 * * *'],
    ['Every day 9am & 6pm', '0 9,18 * * *'],
    ['Weekdays 9am', '0 9 * * 1-5'],
    ['Every Sunday 10am', '0 10 * * 0'],
    ['First of month', '0 0 1 * *'],
  ];
  
  for (const [desc, cron] of schedules) {
    console.log(`  ${desc.padEnd(25)} ${c.dim}${cron}${c.reset}`);
  }
  console.log('');
}

function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--version') || args.includes('-V')) {
    console.log('sky-cron v1.0.0');
    process.exit(0);
  }
  
  if (args.includes('--help') || args.includes('-h') || args.length === 0) {
    console.log(`
${c.bright}${c.magenta}⏰ sky-cron${c.reset}
${c.dim}Cron job management for Clawdbot${c.reset}

${c.cyan}Usage:${c.reset}
  sky-cron list                 List all cron jobs
  sky-cron enable <name>        Enable a job
  sky-cron disable <name>       Disable a job
  sky-cron run <name>           Run a job now
  sky-cron schedules            Show common cron schedules

${c.cyan}Options:${c.reset}
  --version    Show version
`);
    process.exit(0);
  }
  
  const cmd = args[0];
  const arg = args[1];
  
  switch (cmd) {
    case 'list':
    case 'ls':
      listJobs();
      break;
    case 'enable':
      enableJob(arg, true);
      break;
    case 'disable':
      enableJob(arg, false);
      break;
    case 'run':
      runJob(arg);
      break;
    case 'schedules':
    case 'help-cron':
      showSchedules();
      break;
    default:
      console.log(`${c.red}Unknown command: ${cmd}${c.reset}`);
      process.exit(1);
  }
}

main();

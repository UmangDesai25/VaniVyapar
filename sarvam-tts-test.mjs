import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { SarvamAIClient } from 'sarvamai';

// Minimal .env loader (avoids extra dependencies; never prints the key)
if (!process.env.SARVAM_API_KEY && existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (k && !process.env[k]) process.env[k] = v;
    }
  }
}

const apiKey = process.env.SARVAM_API_KEY?.trim();
if (!apiKey) {
  console.error('Missing SARVAM_API_KEY in .env');
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });

const response = await client.textToSpeech.convert({
  text: 'નમસ્તે! VaniVyapar પર આજનું કુલ વેચાણ 2,450 રૂપિયા છે.',
  language_code: 'gu-IN',
  model: 'bulbul:v4-flash',
  speaker: 'shubh_enhi_ads',
});

const audioBase64 = response.audios?.[0];
if (!audioBase64) {
  console.error('No audio returned in response:', response);
  process.exit(1);
}

const buffer = Buffer.from(audioBase64, 'base64');
writeFileSync('sarvam-test-output.wav', buffer);
console.log(`Sarvam Bulbul TTS OK — request_id: ${response.request_id ?? 'n/a'}, saved sarvam-test-output.wav (${buffer.length} bytes)`);

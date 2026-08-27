import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

async function fetchWithCurl(url, referer) {
  const args = [
    '-s',
    url,
    '-H', 'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    '-H', `Referer: ${referer || 'https://tv12.lk21official.cc/'}`,
  ];
  const { stdout } = await execFileAsync('curl.exe', args, { maxBuffer: 10 * 1024 * 1024 });
  return stdout;
}

async function run() {
  const html = await fetchWithCurl('https://videonode.de/iframe3/p2p/InC1K9bdlXZ4TGbgyfRijw', 'https://tv12.lk21official.cc/');
  console.log('Fetched length:', html.length);
  console.log('Has iframe to playcdn:', html.includes('playcdn.de'));
}

run().catch(console.error);

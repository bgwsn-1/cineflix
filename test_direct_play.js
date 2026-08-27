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

async function getStreamHtml(playerUrl) {
  let html = await fetchWithCurl(playerUrl, 'https://tv12.lk21official.cc/');

  // If it's a videonode outer wrapper, extract the real inner player (playcdn.de)
  const match = html.match(/iframe\s+src=["'](https:\/\/playcdn\.de\/[^"']+)["']/i);
  if (match) {
    const innerUrl = match[1].replace(/&amp;/g, '&');
    console.log('Resolving inner player URL:', innerUrl);
    html = await fetchWithCurl(innerUrl, 'https://videonode.de/');
    
    // Inject base href
    html = html.replace('<head>', '<head>\n    <base href="https://playcdn.de/">');
  } else {
    html = html.replace('<head>', `<head>\n    <base href="${new URL(playerUrl).origin}/">`);
  }

  // Disable frame-busting
  html = html.replace(/window\.location\.replace\([^)]*\)/gi, 'console.log("blocked redirect")');
  html = html.replace(/if\s*\(\s*window\.self\s*===\s*window\.top\s*\)/gi, 'if (false)');
  html = html.replace(/devtoolIsOpening\(\)/gi, '');

  return html;
}

async function run() {
  const finalHtml = await getStreamHtml('https://videonode.de/iframe3/p2p/InC1K9bdlXZ4TGbgyfRijw');
  console.log('Final HTML length:', finalHtml.length);
  console.log('Has base href:', finalHtml.includes('<base href="https://playcdn.de/">'));
  console.log('Frame busting disabled:', finalHtml.includes('if (false)'));
  console.log('Has JWPlayer container:', finalHtml.includes('id="vstr"'));
}

run().catch(console.error);

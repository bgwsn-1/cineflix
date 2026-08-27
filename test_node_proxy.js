async function test() {
  const targetUrl = 'https://videonode.de/iframe3/p2p/InC1K9bdlXZ4TGbgyfRijw';
  const customReferer = 'https://tv12.lk21official.cc/';

  const response = await fetch(targetUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Referer': customReferer,
      'Origin': 'https://tv12.lk21official.cc',
    }
  });

  console.log('Status:', response.status);
  let html = await response.text();

  html = html.replace(/if\s*\(\s*window\.self\s*===\s*window\.top\s*\)\s*\{[^}]*\}/gi, '/* frame-busting disabled */');
  html = html.replace(/<iframe\s+([^>]*?)src=["'](https?:\/\/[^"']+)["']([^>]*?)>/gi, (match, p1, iframeSrc, p2) => {
    const proxied = `/api/player-proxy?url=${encodeURIComponent(iframeSrc)}&referer=${encodeURIComponent(targetUrl)}`;
    return `<iframe ${p1}src="${proxied}"${p2}>`;
  });

  console.log('Modified HTML preview:');
  console.log(html.substring(0, 500));
  console.log('Contains proxied iframe:', html.includes('/api/player-proxy?url=https%3A%2F%2Fplaycdn.de'));
}

test().catch(console.error);

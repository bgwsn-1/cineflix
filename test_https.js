import https from 'https';

function testHttps() {
  const options = {
    hostname: 'videonode.de',
    port: 443,
    path: '/iframe3/p2p/InC1K9bdlXZ4TGbgyfRijw',
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': 'https://tv12.lk21official.cc/',
      'Connection': 'keep-alive'
    }
  };

  const req = https.request(options, (res) => {
    console.log('HTTPS status:', res.statusCode);
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('Body length:', data.length);
      console.log('Title in html:', data.includes('<title>LK21 - Popup Player Video</title>'));
    });
  });

  req.on('error', console.error);
  req.end();
}

testHttps();

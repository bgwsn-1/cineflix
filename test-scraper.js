import { LK21Scraper } from './scraper.js';

async function test() {
  const scraper = new LK21Scraper();
  console.log('1. Testing getLatest()...');
  const latest = await scraper.getLatest(1);
  console.log(`Found ${latest.count} movies. First: ${latest.results[0]?.title}`);

  console.log('\n2. Testing search("batman")...');
  const searchRes = await scraper.search('batman', 1);
  console.log(`Found ${searchRes.count} results. First: ${searchRes.results[0]?.title}`);

  if (searchRes.results.length > 0) {
    const slug = searchRes.results[0].slug;
    console.log(`\n3. Testing getDetails("${slug}")...`);
    const details = await scraper.getDetails(slug);
    console.log(`Title: ${details.title}`);
    console.log(`Streams available: ${details.streams.map(s => s.server).join(', ')}`);
    console.log(`First Stream URL: ${details.streams[0]?.url}`);
  }
}

test().catch(console.error);

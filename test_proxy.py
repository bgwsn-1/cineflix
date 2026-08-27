import requests
import re

url = "https://videonode.de/iframe3/p2p/InC1K9bdlXZ4TGbgyfRijw"
headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Referer': 'https://tv12.lk21official.cc/'
}

r1 = requests.get(url, headers=headers)
print("Videonode status:", r1.status_code)

match = re.search(r'iframe\s+src="([^"]+)"', r1.text)
if match:
    play_url = match.group(1).replace('&amp;', '&')
    print("Found playcdn URL:", play_url)
    
    r2 = requests.get(play_url, headers={
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://videonode.de/'
    })
    print("Playcdn status:", r2.status_code)
    print("Found data token:", 'token' in r2.text)
    print("Found jwplayer:", 'jwplayer' in r2.text)

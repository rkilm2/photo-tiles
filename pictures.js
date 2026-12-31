// Finds puzzle pictures among Wikimedia Commons "featured pictures".
// No account or key needed. To change the subjects, edit the words below.
const Pictures = (() => {
  const topics = {
    Animals: ['bird', 'butterfly', 'owl', 'fox', 'elephant', 'horse', 'frog', 'deer', 'lion', 'duck', 'monkey', 'turtle'],
    Landscapes: ['mountain', 'lake', 'waterfall', 'valley', 'coast', 'forest', 'river', 'autumn', 'canyon'],
    Buildings: ['castle', 'bridge', 'palace', 'library', 'lighthouse', 'windmill', 'cathedral', 'temple'],
    Flowers: ['flower', 'rose', 'tulip', 'orchid', 'garden', 'sunflower', 'dahlia'],
    Towns: ['street', 'harbour', 'market', 'skyline', 'village', 'square'],
    Travel: ['locomotive', 'tram', 'aircraft', 'sailboat', 'train', 'ship']
  };
  const avoid = '-nude -nudity -war -corpse -dead -skull -painting -engraving -map -diagram -poster';
  const any = a => a[Math.floor(Math.random() * a.length)];
  const seen = new Set(), ready = {};

  async function get(url, kind) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await fetch(url, { signal: stop.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r[kind]();
    } finally { clearTimeout(t); }
  }

  async function search(word, strict) {
    const q = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*',
      generator: 'search', gsrnamespace: '6', gsrlimit: '30', gsrsort: 'random',
      gsrsearch: `${word} incategory:"Featured pictures on Wikimedia Commons" filetype:bitmap${strict ? ' ' + avoid : ''}`,
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', // 1280 is one of Wikimedia's standard sizes
      iiextmetadatafilter: 'Artist|LicenseShortName'
    });
    const data = await get('https://commons.wikimedia.org/w/api.php?' + q, 'json');
    return (data.query?.pages || []).map(p => ({ title: p.title, ...p.imageinfo?.[0] })).filter(i => {
      const shape = i.width / i.height;
      return i.thumburl && i.mime === 'image/jpeg' && i.width >= 1000 && shape > .5 && shape < 2; // no long panoramas
    });
  }

  const plain = html => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

  // Returns { blob, credit: { by, license, page } }
  async function next(topic) {
    if (!topics[topic]) topic = any(Object.keys(topics));
    for (let tries = 0; tries < 4; tries++) {
      ready[topic] = (ready[topic] || []).filter(i => !seen.has(i.title));
      if (!ready[topic].length) ready[topic] = (await search(any(topics[topic]), tries < 2)).filter(i => !seen.has(i.title)).slice(0, 5);
      const i = ready[topic].shift();
      if (!i) continue;
      seen.add(i.title);
      const by = plain(i.extmetadata?.Artist?.value) || 'Unknown';
      return {
        blob: await get(i.thumburl, 'blob'),
        credit: { by: by.length > 45 ? by.slice(0, 44) + '…' : by, license: plain(i.extmetadata?.LicenseShortName?.value), page: /^https:\/\//.test(i.descriptionurl) ? i.descriptionurl : 'https://commons.wikimedia.org/' }
      };
    }
    throw new Error('No picture found');
  }

  return { topics, next };
})();

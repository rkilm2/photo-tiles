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
  const seen = new Set();

  async function get(url, kind) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await fetch(url, { signal: stop.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r[kind]();
    } finally { clearTimeout(t); }
  }

  async function search(word, strict, wide) {
    const q = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*',
      generator: 'search', gsrnamespace: '6', gsrlimit: '50', gsrsort: 'random',
      gsrsearch: `${word} incategory:"Featured pictures on Wikimedia Commons" filetype:bitmap${strict ? ' ' + avoid : ''}`,
      prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', // 1280 is one of Wikimedia's standard sizes
      iiextmetadatafilter: 'Artist|LicenseShortName'
    });
    const data = await get('https://commons.wikimedia.org/w/api.php?' + q, 'json');
    return (data.query?.pages || []).map(p => ({ title: p.title, ...p.imageinfo?.[0] })).filter(i => {
      const shape = i.width / i.height;
      return i.thumburl && i.mime === 'image/jpeg' && i.width >= 1000 && (wide === null ? shape > .5 && shape < 2 : wide ? shape > 1.15 && shape < 2 : shape > .5 && shape < .87); // no long panoramas
    });
  }

  const plain = html => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

  // wide: true for landscape pictures, false for portrait. After 6 misses, takes any shape.
  // Returns { blob, credit: { by, license, page } }
  async function next(wide) {
    for (let tries = 0; tries < 8; tries++) {
      const topic = any(Object.keys(topics)), fits = tries < 6 ? wide : null;
      const list = (await search(any(topics[topic]), tries % 2 === 0, fits)).filter(i => !seen.has(i.title));
      if (!list.length) continue;
      const i = any(list);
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

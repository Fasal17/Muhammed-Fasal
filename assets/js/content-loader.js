(() => {
  const files = ['site', 'profile', 'about', 'experience', 'projects', 'research', 'skills', 'certifications', 'education', 'resume', 'contact', 'seo'];
  const fallback = {
    site: { language: 'en', brandInitials: 'MF', navigation: [] }, profile: {}, about: {}, experience: { items: [] }, projects: { items: [], categories: [] }, research: {}, skills: { categories: [] }, certifications: { items: [] }, education: { items: [] }, resume: {}, contact: {}, seo: {}
  };

  async function load(name) {
    const url = window.PortfolioAssets.assetUrl(`content/${name}.json`);
    try {
      const response = await fetch(`${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(document.documentElement.dataset.contentVersion || '1')}`, { cache: 'no-cache', signal: AbortSignal.timeout(3000) });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return await response.json();
    } catch (error) {
      console.error(`Portfolio content could not load: ${name}.json`, error);
      return null;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const snapshot = document.getElementById("published");
    const entries = snapshot ? Object.entries(JSON.parse(snapshot.textContent)) : await Promise.all(files.map(async (name) => [name, await load(name)]));
    const content = Object.fromEntries(entries);
    if (entries.some(([,value]) => !value)) {
      try {
        const backup = await fetch('fallback.json', {signal: AbortSignal.timeout(2500)}).then(r => r.json());
        for (const key of files) content[key] ??= backup[key];
      } catch {
        for (const key of files) content[key] ??= fallback[key];
        const retry = document.createElement('button'); retry.dataset.new = ''; retry.textContent = 'Some content unavailable · Retry'; retry.onclick = () => location.reload(); document.querySelector('main').prepend(retry);
      }
    }
    window.PortfolioContent = content;
    window.PortfolioRenderer.render(content);
    document.documentElement.classList.add('content-ready');
    document.dispatchEvent(new CustomEvent('portfolio:content-ready', { detail: content }));
  });
})();

// KISS require(): handles .json, .css, .js
function require(file) {
  const url = new URL(file, document.baseURI).href;
  const ext = url.split('?')[0].split('#')[0].toLowerCase().slice(url.lastIndexOf('.'));

  if (ext === '.json') {
    return fetch(url, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(`require JSON failed: ${r.status} ${url}`);
      return r.json();
    });
  }

  if (ext === '.css') {
    return new Promise((resolve, reject) => {
      // (optional) avoid duplicate <link>
      if (document.querySelector(`link[rel="stylesheet"][href="${url}"]`)) return resolve(true);
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.onload = () => resolve(true);
      link.onerror = () => reject(new Error(`require CSS failed: ${url}`));
      document.head.appendChild(link);
    });
  }

  if (ext === '.js') {
    return new Promise((resolve, reject) => {
      // (optional) avoid duplicate <script>
      if (document.querySelector(`script[src="${url}"]`)) return resolve(true);
      const s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error(`require JS failed: ${url}`));
      document.head.appendChild(s);
    });
  }

  return Promise.reject(new Error(`require: unsupported extension for ${url}`));
}

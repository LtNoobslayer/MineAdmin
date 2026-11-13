/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-25613826'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "22a6d65dc52fae2c22fcada0e5486534"
  }, {
    "url": "pwa-512x512.png",
    "revision": "c05218aa1c8f83cdab69a0e7f1ec3d92"
  }, {
    "url": "pwa-192x192.png",
    "revision": "3ea6c4143dbd2a7a488fba897d1b4f13"
  }, {
    "url": "index.html",
    "revision": "0da1766988fda9fea7ff7fa04017cfc4"
  }, {
    "url": "icon.svg",
    "revision": "cfc5318fe887656b17ea9c513b1de9f7"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "f49122f1514f1fe790c660e193065176"
  }, {
    "url": "assets/index-k6Cr4SOP.js",
    "revision": null
  }, {
    "url": "assets/index-Ce741E9y.css",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261111-232318_283a9f97.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "f49122f1514f1fe790c660e193065176"
  }, {
    "url": "icon.svg",
    "revision": "cfc5318fe887656b17ea9c513b1de9f7"
  }, {
    "url": "pwa-192x192.png",
    "revision": "3ea6c4143dbd2a7a488fba897d1b4f13"
  }, {
    "url": "pwa-512x512.png",
    "revision": "c05218aa1c8f83cdab69a0e7f1ec3d92"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "22a6d65dc52fae2c22fcada0e5486534"
  }, {
    "url": "manifest.webmanifest",
    "revision": "27cad288c71dc5971c074f53816355a7"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-stylesheets",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-webfonts",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 30,
      maxAgeSeconds: 31536000
    })]
  }), 'GET');

}));

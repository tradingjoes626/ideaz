import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // Must match the app name registered in the Apps in Toss console.
  appName: 'santa-rally',
  permissions: [],
  webView: {
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
    allowsBackForwardNavigationGestures: false,
    allowsInlineMediaPlayback: true,
    mediaPlaybackRequiresUserAction: false,
  },
  webBundleDir: 'dist',
});

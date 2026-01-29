import createApp from './app.js';

const isProd = process.env.NODE_ENV === 'production';
const HTTP_PORT = process.env.HTTP_PORT || (isProd ? 80 : 8080);
const HTTPS_PORT = process.env.HTTPS_PORT || (isProd ? 443 : 8443);

createApp().then(app => {
  // Primary listener
  app.listen(HTTP_PORT, () => {
    console.log(`🚀 OmniFlow Server (Primary) ready at http://localhost:${HTTP_PORT}`);
  });

  // Secondary listener (for traffic from Caddy's HTTPS)
  app.listen(HTTPS_PORT, () => {
    console.log(`🚀 OmniFlow Server (Secondary) ready at http://localhost:${HTTPS_PORT}`);
  });
});
// dummy change

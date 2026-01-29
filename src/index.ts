import createApp from './app.js';

const PORT = process.env.PORT || 5000;

createApp().then(app => {
  app.listen(PORT, () => {
    console.log(`🚀 OmniFlow Server ready at http://localhost:${PORT}`);
  });
});

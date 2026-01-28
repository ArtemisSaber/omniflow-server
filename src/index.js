import express from 'express';
const app = express();
const PORT = process.env.PORT || 5000;
app.use(express.json());
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'OmniFlow API is running' });
});
app.listen(PORT, () => {
    console.log(`🚀 OmniFlow Server ready at http://localhost:${PORT}`);
});
//# sourceMappingURL=index.js.map
export default {
  server: {
    port: 5187,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:5190" },
  },
};

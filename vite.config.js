const { defineConfig } = require("vite");
const { resolve } = require("node:path");

module.exports = defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: resolve(__dirname, "index.html"),
        about: resolve(__dirname, "about.html"),
        admin: resolve(__dirname, "admin.html"),
        portal: resolve(__dirname, "portal.html")
      }
    }
  }
});

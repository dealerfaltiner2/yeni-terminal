import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
// Yeni Pusula (v16 önizleme). Kaynak burada, derlenmiş hali ../yeni/ klasörüne yazılır ve
// GitHub Pages'ten https://dealerfaltiner2.github.io/yeni-terminal/yeni/ adresinde açılır. Eski index.html'e dokunmaz.
export default defineConfig({
  base: './',
  plugins: [svelte()],
  build: { outDir: '../yeni', emptyOutDir: true, target: 'es2020', assetsDir: 'assets' }
});

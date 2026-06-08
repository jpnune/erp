// vite.config.ts
import { defineConfig } from "file:///C:/Users/jpnun/Desktop/erp_lollipop/node_modules/vite/dist/node/index.js";
import react from "file:///C:/Users/jpnun/Desktop/erp_lollipop/node_modules/@vitejs/plugin-react/dist/index.js";
import path from "path";
import obfuscator from "file:///C:/Users/jpnun/Desktop/erp_lollipop/node_modules/vite-plugin-javascript-obfuscator/dist/index.cjs.js";
var __vite_injected_original_dirname = "C:\\Users\\jpnun\\Desktop\\erp_lollipop";
function removerTestIds() {
  return {
    name: "remover-test-ids",
    transform(src, id) {
      if (id.includes("/src/") && (id.endsWith(".tsx") || id.endsWith(".ts") || id.endsWith(".jsx") || id.endsWith(".js"))) {
        return {
          code: src.replace(/data-testid\s*=\s*(?:{[^}]+}|"[^"]*"|'[^']*')/g, ""),
          map: null
        };
      }
      return null;
    }
  };
}
var vite_config_default = defineConfig(({ command, mode }) => {
  const isProd = mode === "production" || command === "build";
  return {
    plugins: [
      react(),
      isProd && removerTestIds(),
      isProd && obfuscator({
        options: {
          compact: true,
          controlFlowFlattening: true,
          controlFlowFlatteningThreshold: 0.75,
          numbersToExpressions: true,
          simplify: true,
          stringArray: true,
          stringArrayThreshold: 0.75,
          stringArrayEncoding: ["base64"],
          splitStrings: true,
          splitStringsChunkLength: 10
        }
      })
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__vite_injected_original_dirname, "./src")
      }
    },
    base: "./",
    build: {
      outDir: "dist",
      emptyOutDir: true,
      assetsDir: ".",
      // Coloca tudo na mesma pasta para evitar erros de caminho
      rollupOptions: {
        output: {
          manualChunks: void 0,
          entryFileNames: `assets/[name].js`,
          chunkFileNames: `assets/[name].js`,
          assetFileNames: `assets/[name].[ext]`
        }
      }
    },
    server: {
      port: 5173
    }
  };
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxqcG51blxcXFxEZXNrdG9wXFxcXGVycF9sb2xsaXBvcFwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcanBudW5cXFxcRGVza3RvcFxcXFxlcnBfbG9sbGlwb3BcXFxcdml0ZS5jb25maWcudHNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL2pwbnVuL0Rlc2t0b3AvZXJwX2xvbGxpcG9wL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSAndml0ZSdcbmltcG9ydCByZWFjdCBmcm9tICdAdml0ZWpzL3BsdWdpbi1yZWFjdCdcbmltcG9ydCBwYXRoIGZyb20gJ3BhdGgnXG5pbXBvcnQgb2JmdXNjYXRvciBmcm9tICd2aXRlLXBsdWdpbi1qYXZhc2NyaXB0LW9iZnVzY2F0b3InXG5cbi8vIFBsdWdpbiBjdXN0b21pemFkbyBlIGxldmUgZG8gVml0ZSBwYXJhIHJlbW92ZXIgYXRyaWJ1dG9zIGRhdGEtdGVzdGlkIGVtIGJ1aWxkcyBkZSBwcm9kdVx1MDBFN1x1MDBFM29cbmZ1bmN0aW9uIHJlbW92ZXJUZXN0SWRzKCkge1xuICByZXR1cm4ge1xuICAgIG5hbWU6ICdyZW1vdmVyLXRlc3QtaWRzJyxcbiAgICB0cmFuc2Zvcm0oc3JjOiBzdHJpbmcsIGlkOiBzdHJpbmcpIHtcbiAgICAgIGlmIChpZC5pbmNsdWRlcygnL3NyYy8nKSAmJiAoaWQuZW5kc1dpdGgoJy50c3gnKSB8fCBpZC5lbmRzV2l0aCgnLnRzJykgfHwgaWQuZW5kc1dpdGgoJy5qc3gnKSB8fCBpZC5lbmRzV2l0aCgnLmpzJykpKSB7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgY29kZTogc3JjLnJlcGxhY2UoL2RhdGEtdGVzdGlkXFxzKj1cXHMqKD86e1tefV0rfXxcIlteXCJdKlwifCdbXiddKicpL2csICcnKSxcbiAgICAgICAgICBtYXA6IG51bGxcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgcmV0dXJuIG51bGxcbiAgICB9XG4gIH1cbn1cblxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKCh7IGNvbW1hbmQsIG1vZGUgfSkgPT4ge1xuICBjb25zdCBpc1Byb2QgPSBtb2RlID09PSAncHJvZHVjdGlvbicgfHwgY29tbWFuZCA9PT0gJ2J1aWxkJ1xuXG4gIHJldHVybiB7XG4gICAgcGx1Z2luczogW1xuICAgICAgcmVhY3QoKSxcbiAgICAgIGlzUHJvZCAmJiByZW1vdmVyVGVzdElkcygpLFxuICAgICAgaXNQcm9kICYmIG9iZnVzY2F0b3Ioe1xuICAgICAgICBvcHRpb25zOiB7XG4gICAgICAgICAgY29tcGFjdDogdHJ1ZSxcbiAgICAgICAgICBjb250cm9sRmxvd0ZsYXR0ZW5pbmc6IHRydWUsXG4gICAgICAgICAgY29udHJvbEZsb3dGbGF0dGVuaW5nVGhyZXNob2xkOiAwLjc1LFxuICAgICAgICAgIG51bWJlcnNUb0V4cHJlc3Npb25zOiB0cnVlLFxuICAgICAgICAgIHNpbXBsaWZ5OiB0cnVlLFxuICAgICAgICAgIHN0cmluZ0FycmF5OiB0cnVlLFxuICAgICAgICAgIHN0cmluZ0FycmF5VGhyZXNob2xkOiAwLjc1LFxuICAgICAgICAgIHN0cmluZ0FycmF5RW5jb2Rpbmc6IFsnYmFzZTY0J10sXG4gICAgICAgICAgc3BsaXRTdHJpbmdzOiB0cnVlLFxuICAgICAgICAgIHNwbGl0U3RyaW5nc0NodW5rTGVuZ3RoOiAxMFxuICAgICAgICB9XG4gICAgICB9KVxuICAgIF0uZmlsdGVyKEJvb2xlYW4pLFxuICAgIHJlc29sdmU6IHtcbiAgICAgIGFsaWFzOiB7XG4gICAgICAgICdAJzogcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4vc3JjJyksXG4gICAgICB9LFxuICAgIH0sXG4gICAgYmFzZTogJy4vJyxcbiAgICBidWlsZDoge1xuICAgICAgb3V0RGlyOiAnZGlzdCcsXG4gICAgICBlbXB0eU91dERpcjogdHJ1ZSxcbiAgICAgIGFzc2V0c0RpcjogJy4nLCAvLyBDb2xvY2EgdHVkbyBuYSBtZXNtYSBwYXN0YSBwYXJhIGV2aXRhciBlcnJvcyBkZSBjYW1pbmhvXG4gICAgICByb2xsdXBPcHRpb25zOiB7XG4gICAgICAgIG91dHB1dDoge1xuICAgICAgICAgIG1hbnVhbENodW5rczogdW5kZWZpbmVkLFxuICAgICAgICAgIGVudHJ5RmlsZU5hbWVzOiBgYXNzZXRzL1tuYW1lXS5qc2AsXG4gICAgICAgICAgY2h1bmtGaWxlTmFtZXM6IGBhc3NldHMvW25hbWVdLmpzYCxcbiAgICAgICAgICBhc3NldEZpbGVOYW1lczogYGFzc2V0cy9bbmFtZV0uW2V4dF1gXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgIH0sXG4gICAgc2VydmVyOiB7XG4gICAgICBwb3J0OiA1MTczLFxuICAgIH0sXG4gIH1cbn0pXG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQXFTLFNBQVMsb0JBQW9CO0FBQ2xVLE9BQU8sV0FBVztBQUNsQixPQUFPLFVBQVU7QUFDakIsT0FBTyxnQkFBZ0I7QUFIdkIsSUFBTSxtQ0FBbUM7QUFNekMsU0FBUyxpQkFBaUI7QUFDeEIsU0FBTztBQUFBLElBQ0wsTUFBTTtBQUFBLElBQ04sVUFBVSxLQUFhLElBQVk7QUFDakMsVUFBSSxHQUFHLFNBQVMsT0FBTyxNQUFNLEdBQUcsU0FBUyxNQUFNLEtBQUssR0FBRyxTQUFTLEtBQUssS0FBSyxHQUFHLFNBQVMsTUFBTSxLQUFLLEdBQUcsU0FBUyxLQUFLLElBQUk7QUFDcEgsZUFBTztBQUFBLFVBQ0wsTUFBTSxJQUFJLFFBQVEsa0RBQWtELEVBQUU7QUFBQSxVQUN0RSxLQUFLO0FBQUEsUUFDUDtBQUFBLE1BQ0Y7QUFDQSxhQUFPO0FBQUEsSUFDVDtBQUFBLEVBQ0Y7QUFDRjtBQUVBLElBQU8sc0JBQVEsYUFBYSxDQUFDLEVBQUUsU0FBUyxLQUFLLE1BQU07QUFDakQsUUFBTSxTQUFTLFNBQVMsZ0JBQWdCLFlBQVk7QUFFcEQsU0FBTztBQUFBLElBQ0wsU0FBUztBQUFBLE1BQ1AsTUFBTTtBQUFBLE1BQ04sVUFBVSxlQUFlO0FBQUEsTUFDekIsVUFBVSxXQUFXO0FBQUEsUUFDbkIsU0FBUztBQUFBLFVBQ1AsU0FBUztBQUFBLFVBQ1QsdUJBQXVCO0FBQUEsVUFDdkIsZ0NBQWdDO0FBQUEsVUFDaEMsc0JBQXNCO0FBQUEsVUFDdEIsVUFBVTtBQUFBLFVBQ1YsYUFBYTtBQUFBLFVBQ2Isc0JBQXNCO0FBQUEsVUFDdEIscUJBQXFCLENBQUMsUUFBUTtBQUFBLFVBQzlCLGNBQWM7QUFBQSxVQUNkLHlCQUF5QjtBQUFBLFFBQzNCO0FBQUEsTUFDRixDQUFDO0FBQUEsSUFDSCxFQUFFLE9BQU8sT0FBTztBQUFBLElBQ2hCLFNBQVM7QUFBQSxNQUNQLE9BQU87QUFBQSxRQUNMLEtBQUssS0FBSyxRQUFRLGtDQUFXLE9BQU87QUFBQSxNQUN0QztBQUFBLElBQ0Y7QUFBQSxJQUNBLE1BQU07QUFBQSxJQUNOLE9BQU87QUFBQSxNQUNMLFFBQVE7QUFBQSxNQUNSLGFBQWE7QUFBQSxNQUNiLFdBQVc7QUFBQTtBQUFBLE1BQ1gsZUFBZTtBQUFBLFFBQ2IsUUFBUTtBQUFBLFVBQ04sY0FBYztBQUFBLFVBQ2QsZ0JBQWdCO0FBQUEsVUFDaEIsZ0JBQWdCO0FBQUEsVUFDaEIsZ0JBQWdCO0FBQUEsUUFDbEI7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBQ0EsUUFBUTtBQUFBLE1BQ04sTUFBTTtBQUFBLElBQ1I7QUFBQSxFQUNGO0FBQ0YsQ0FBQzsiLAogICJuYW1lcyI6IFtdCn0K

import { HaloUIPluginBundlerKit } from "@halo-dev/ui-plugin-bundler-kit";
import Vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    Vue(),
    HaloUIPluginBundlerKit({
      // 開發與正式建置都輸出到 resources/console，Gradle 打包時會一併放入 jar
      outDir: "../src/main/resources/console",
    }),
  ],
});

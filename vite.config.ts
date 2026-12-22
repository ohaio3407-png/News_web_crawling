import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite 설정입니다.
// 화면에서 /api 로 보내는 요청을 백엔드 서버(4000번)로 넘겨줍니다. (프록시)
// 덕분에 화면 코드에서는 서버 주소를 몰라도 /api/news 만 부르면 됩니다.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
});

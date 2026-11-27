import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EDEN Learning",
    short_name: "EDEN",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#5b3fd6",
    icons: [
      {src:"/icon.svg",sizes:"any",type:"image/svg+xml"},
      ...[192,512].map(n=>({src:"/brand/icon-"+n+".png",sizes:n+"x"+n,type:"image/png"})),
      {src:"/brand/maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"},
    ],
  };
}
